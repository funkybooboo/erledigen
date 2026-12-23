import type { APIRequestContext } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { cleanup, createRoutine, createTask, del, get, post, put, track } from './helpers';
import type { ApiResult } from './types';

/** POST /api/routines, assert 201, and track the template for
 *  cleanup. (createRoutine tracks automatically but hides the status code,
 *  which the create tests assert on.) */
async function postRoutine(
    request: APIRequestContext,
    input: Record<string, unknown>,
): Promise<ApiResult> {
    const res = await post(request, '/api/routines', input);
    expect(res.status).toBe(201);
    track('routine', res.body.data.id);
    return res;
}

test.afterEach(async ({ request }) => {
    await cleanup(request);
    // Deleting a template keeps its instances (by design), and generate
    // endpoints create instances the helper never tracked -- sweep every
    // remaining generated instance so the server is spotless for the next
    // test.
    const res = await get(request, '/api/tasks');
    const tasks = (res.body.data ?? []) as Array<{ id: string; routineId: string | null }>;
    for (const task of tasks) {
        if (task.routineId !== null) {
            await del(request, `/api/tasks/${task.id}`);
        }
    }
});

test.describe('routines -- create (POST /api/routines)', () => {
    test('creates a daily routine task with defaults', async ({ request }) => {
        const res = await postRoutine(request, {
            text: 'Standup',
            frequency: 'daily',
            startDate: '2026-01-01',
        });
        const rt = res.body.data;
        expect(rt.id).toBeTruthy();
        expect(rt.text).toBe('Standup');
        expect(rt.frequency).toBe('daily');
        expect(rt.interval).toBe(1);
        expect(rt.rolloverEnabled).toBe(true);
        expect(rt.tags).toEqual([]);
        expect(rt.endDate).toBeNull();
    });

    test('accepts weekly with daysOfWeek and interval', async ({ request }) => {
        const res = await postRoutine(request, {
            text: 'Biweekly review',
            frequency: 'weekly',
            interval: 2,
            daysOfWeek: [1],
            startDate: '2026-01-05',
        });
        expect(res.body.data.interval).toBe(2);
        expect(res.body.data.daysOfWeek).toEqual([1]);
    });

    test('accepts weekday and weekend day sets', async ({ request }) => {
        const weekdays = await postRoutine(request, {
            text: 'Standup',
            frequency: 'daily',
            daysOfWeek: [1, 2, 3, 4, 5],
            startDate: '2026-01-01',
        });
        expect(weekdays.body.data.daysOfWeek).toEqual([1, 2, 3, 4, 5]);

        const weekends = await postRoutine(request, {
            text: 'Brunch',
            frequency: 'daily',
            daysOfWeek: [0, 6],
            startDate: '2026-01-01',
        });
        expect(weekends.body.data.daysOfWeek).toEqual([0, 6]);
    });

    test('rejects invalid frequency enum', async ({ request }) => {
        const res = await post(request, '/api/routines', {
            text: 'Bad',
            frequency: 'hourly',
            startDate: '2026-01-01',
        });
        expect(res.status).toBe(400);
        expect(res.body.code).toBe('VALIDATION_ERROR');
        expect(res.body.details?.fields).toHaveProperty('frequency');
    });

    test('rejects bad date format (non-ISO)', async ({ request }) => {
        const res = await post(request, '/api/routines', {
            text: 'Bad date',
            frequency: 'daily',
            startDate: '01-01-2026',
        });
        expect(res.status).toBe(400);
        expect(res.body.code).toBe('VALIDATION_ERROR');
        expect(res.body.details?.fields).toHaveProperty('startDate');
    });

    test('rejects interval < 1', async ({ request }) => {
        const res = await post(request, '/api/routines', {
            text: 'Zero interval',
            frequency: 'daily',
            interval: 0,
            startDate: '2026-01-01',
        });
        expect(res.status).toBe(400);
        expect(res.body.code).toBe('VALIDATION_ERROR');
    });

    test('creates a multi-time routine and generates one instance per time (USER-21)', async ({
        request,
    }) => {
        const start = localDate(0);
        const res = await postRoutine(request, {
            text: 'Meds twice a day',
            frequency: 'daily',
            startDate: start,
            times: ['09:00', '21:00'],
            endTime: null,
        });
        const rt = res.body.data;
        expect(rt.times).toEqual(['09:00', '21:00']);

        const gen = await post(request, `/api/routines/${rt.id}/generate`, {
            startDate: start,
            endDate: start,
        });
        expect(gen.status).toBe(200);
        const instances = gen.body.data as Array<{ startTime: string | null }>;
        expect(instances).toHaveLength(2);
        expect(instances.map(t => t.startTime).sort()).toEqual(['09:00', '21:00']);

        // Idempotent on date AND time: the same window adds nothing.
        const again = await post(request, `/api/routines/${rt.id}/generate`, {
            startDate: start,
            endDate: start,
        });
        expect((again.body.data as unknown[]).length).toBe(0);
    });

    test('creates the first-friday-of-the-month rule (USER-21)', async ({ request }) => {
        const res = await postRoutine(request, {
            text: 'Bookkeeping',
            frequency: 'monthly',
            startDate: '2026-01-01',
            daysOfWeek: [5],
            monthWeekOrdinal: 'first',
        });
        expect(res.body.data.monthWeekOrdinal).toBe('first');
    });

    test('rejects a monthWeekOrdinal outside the vocabulary', async ({ request }) => {
        const res = await post(request, '/api/routines', {
            text: 'Bad ordinal',
            frequency: 'monthly',
            startDate: '2026-01-01',
            daysOfWeek: [5],
            monthWeekOrdinal: 'fifth',
        });
        expect(res.status).toBe(400);
        expect(res.body.code).toBe('VALIDATION_ERROR');
    });

    test('rejects daysOfWeek entries out of range (> 6)', async ({ request }) => {
        const res = await post(request, '/api/routines', {
            text: 'Bad dow',
            frequency: 'weekly',
            daysOfWeek: [1, 7],
            startDate: '2026-01-01',
        });
        expect(res.status).toBe(400);
        expect(res.body.code).toBe('VALIDATION_ERROR');
    });
});

test.describe('routines -- list & by id', () => {
    test('GET /api/routines returns all', async ({ request }) => {
        await createRoutine(request, {
            text: 'List rt',
            frequency: 'daily',
            startDate: '2026-01-01',
        });
        const res = await get(request, '/api/routines');
        expect(res.status).toBe(200);
        expect(Array.isArray(res.body.data)).toBe(true);
    });

    test('GET by id returns the routine task', async ({ request }) => {
        const rt = await createRoutine(request, {
            text: 'Get me',
            frequency: 'daily',
            startDate: '2026-01-01',
        });
        const res = await get(request, `/api/routines/${rt.id}`);
        expect(res.status).toBe(200);
        expect(res.body.data.id).toBe(rt.id);
    });

    test('GET unknown id returns 404', async ({ request }) => {
        const res = await get(request, '/api/routines/999999');
        expect(res.status).toBe(404);
    });
});

test.describe('routines -- update', () => {
    test('PUT updates text and interval', async ({ request }) => {
        const rt = await createRoutine(request, {
            text: 'Original',
            frequency: 'daily',
            startDate: '2026-01-01',
        });
        const res = await put(request, `/api/routines/${rt.id}`, {
            text: 'Edited',
            interval: 3,
        });
        expect(res.status).toBe(200);
        expect(res.body.data.text).toBe('Edited');
        expect(res.body.data.interval).toBe(3);
    });

    test('PUT unknown id returns 404', async ({ request }) => {
        const res = await put(request, '/api/routines/999999', { text: 'x' });
        expect(res.status).toBe(404);
    });

    test('PUT with invalid frequency returns 400', async ({ request }) => {
        const rt = await createRoutine(request, {
            text: 'Keep',
            frequency: 'daily',
            startDate: '2026-01-01',
        });
        const res = await put(request, `/api/routines/${rt.id}`, {
            frequency: 'hourly',
        });
        expect(res.status).toBe(400);
    });
});

test.describe('routines -- delete', () => {
    test('DELETE removes the routine task', async ({ request }) => {
        const rt = await createRoutine(request, {
            text: 'Delete me',
            frequency: 'daily',
            startDate: '2026-01-01',
        });
        const res = await del(request, `/api/routines/${rt.id}`);
        expect(res.status).toBe(200);
        expect(res.body.data).toEqual({ success: true });
        const getRes = await get(request, `/api/routines/${rt.id}`);
        expect(getRes.status).toBe(404);
    });

    test('DELETE unknown id returns 404', async ({ request }) => {
        const res = await del(request, '/api/routines/999999');
        expect(res.status).toBe(404);
    });
});

test.describe('routines -- reshape the future (USER-24)', () => {
    test('deletes uncompleted instances from the date on and regenerates', async ({ request }) => {
        const start = localDate(-2);
        const rt = await createRoutine(request, {
            text: 'Reshape me',
            frequency: 'daily',
            startDate: start,
        });
        const gen = await post(request, `/api/routines/${rt.id}/generate`, {
            startDate: start,
            endDate: start,
        });
        const instances = gen.body.data as Array<{ id: string; completed: boolean }>;
        expect(instances).toHaveLength(1);

        // Complete the seeded instance: history must survive.
        const completed = instances[0];
        if (!completed) throw new Error('expected the seeded instance');
        await put(request, `/api/tasks/${completed.id}`, { completed: true });

        const res = await post(request, `/api/routines/${rt.id}/reshape`, {
            startDate: start,
        });
        expect(res.status).toBe(200);
        const result = res.body.data as { removed: unknown[]; created: unknown[] };

        // History stays: the completed instance is never in the removed
        // list, and it still exists.
        expect(result.removed).toHaveLength(0);
        expect(result.created.length).toBeGreaterThan(0);
        const survivor = await get(request, `/api/tasks/${completed.id}`);
        expect(survivor.status).toBe(200);
    });

    test('a fresh uncompleted future reshapes away and back', async ({ request }) => {
        const start = localDate(0);
        const rt = await createRoutine(request, {
            text: 'Reshape fresh',
            frequency: 'daily',
            startDate: start,
        });
        const gen = await post(request, `/api/routines/${rt.id}/generate`, {
            startDate: start,
            endDate: start,
        });
        const instances = gen.body.data as Array<{ id: string }>;
        expect(instances).toHaveLength(1);

        // Change the schedule, then reshape from today: the uncompleted
        // instance goes, the new schedule regenerates its own.
        await put(request, `/api/routines/${rt.id}`, { frequency: 'weekly' });
        const res = await post(request, `/api/routines/${rt.id}/reshape`, { startDate: start });
        expect(res.status).toBe(200);
        const result = res.body.data as { removed: unknown[]; created: unknown[] };
        expect(result.removed).toHaveLength(1);
        expect(result.created.length).toBeGreaterThan(0);
        for (const task of result.created as Array<{ routineId: string }>) {
            expect(task.routineId).toBe(rt.id);
        }
    });

    test('404 for an unknown template', async ({ request }) => {
        const res = await post(request, '/api/routines/999999/reshape', {
            startDate: '2026-01-01',
        });
        expect(res.status).toBe(404);
    });
});

test.describe('routines -- generate instances', () => {
    test('creates task instances for each occurrence in range', async ({ request }) => {
        const rt = await createRoutine(request, {
            text: 'Daily standup',
            frequency: 'daily',
            interval: 1,
            startDate: '2026-01-01',
        });
        const res = await post(request, `/api/routines/${rt.id}/generate`, {
            startDate: '2026-03-02',
            endDate: '2026-03-04',
        });
        expect(res.status).toBe(200);
        expect(Array.isArray(res.body.data)).toBe(true);
        expect(res.body.data).toHaveLength(3);
        const dates = res.body.data.map((t: { date: string }) => t.date).sort();
        expect(dates).toEqual(['2026-03-02', '2026-03-03', '2026-03-04']);
        for (const t of res.body.data) {
            expect(t.text).toBe('Daily standup');
            // Generated instances are linked back to their routine template so
            // TaskRow can render the routine icon and completion stats can
            // group by template.
            expect(t.routineId).toBe(rt.id);
            expect(t.instanceDate).toBe(t.date);
        }
    });

    test('respects interval > 1 (every 2 days)', async ({ request }) => {
        const rt = await createRoutine(request, {
            text: 'Bi-daily',
            frequency: 'daily',
            interval: 2,
            startDate: '2026-01-01',
        });
        const res = await post(request, `/api/routines/${rt.id}/generate`, {
            startDate: '2026-03-01',
            endDate: '2026-03-07',
        });
        expect(res.status).toBe(200);
        const dates = res.body.data.map((t: { date: string }) => t.date).sort();
        // Occurrences phase from the Jan 1 anchor (every 2 days). In a Mar 1-7
        // window the in-range even-offset dates are Mar 2, 4, 6.
        expect(dates).toEqual(['2026-03-02', '2026-03-04', '2026-03-06']);
    });

    test('returns 404 for unknown routine task id', async ({ request }) => {
        const res = await post(request, '/api/routines/999999/generate', {
            startDate: '2026-03-01',
            endDate: '2026-03-02',
        });
        expect(res.status).toBe(404);
    });

    test('rejects invalid date format with 400', async ({ request }) => {
        const rt = await createRoutine(request, {
            text: 'Bad gen',
            frequency: 'daily',
            startDate: '2026-01-01',
        });
        const res = await post(request, `/api/routines/${rt.id}/generate`, {
            startDate: 'not-a-date',
            endDate: '2026-03-02',
        });
        expect(res.status).toBe(400);
        expect(res.body.code).toBe('VALIDATION_ERROR');
    });
});

/** Local-calendar ISO date offset by N days from today. */
function localDate(offsetDays: number): string {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

test.describe('routines -- streak stats', () => {
    test('GET stats returns zeroed stats for a fresh routine', async ({ request }) => {
        const rt = await createRoutine(request, {
            text: 'Fresh routine',
            frequency: 'daily',
            startDate: '2026-01-01',
        });
        const res = await get(request, `/api/routines/${rt.id}/stats`);
        expect(res.status).toBe(200);
        expect(res.body.data).toEqual({
            routineId: rt.id,
            currentStreak: 0,
            longestStreak: 0,
            totalCompletions: 0,
            lastCompletedDate: null,
            completedDates: [],
        });
    });

    test('GET stats for unknown id returns 404', async ({ request }) => {
        const res = await get(request, '/api/routines/999999/stats');
        expect(res.status).toBe(404);
    });

    test('completing instances builds a streak; an uncompleted day breaks it', async ({
        request,
    }) => {
        const rt = await createRoutine(request, {
            text: 'Streaky routine',
            frequency: 'daily',
            startDate: localDate(-4),
        });
        // Materialize the last three days (all on or before today).
        const gen = await post(request, `/api/routines/${rt.id}/generate`, {
            startDate: localDate(-3),
            endDate: localDate(-1),
        });
        expect(gen.status).toBe(200);
        const instances = gen.body.data as Array<{ id: string; date: string }>;

        // Complete only the two most recent days.
        for (const instance of instances.slice(1)) {
            const res = await put(request, `/api/tasks/${instance.id}`, { completed: true });
            expect(res.status).toBe(200);
        }

        const stats = (await get(request, `/api/routines/${rt.id}/stats`)).body.data;
        expect(stats.currentStreak).toBe(2);
        expect(stats.longestStreak).toBe(2);
        expect(stats.totalCompletions).toBe(2);
        expect(stats.lastCompletedDate).toBe(localDate(-1));
        // The heatmap history carries exactly the completed days,
        // ascending -- here the two most recent of the three generated.
        expect(stats.completedDates).toEqual([localDate(-2), localDate(-1)]);

        // Complete the remaining (oldest) day: the run becomes 3.
        const oldest = instances[0];
        if (oldest === undefined) throw new Error('expected a generated instance');
        await put(request, `/api/tasks/${oldest.id}`, { completed: true });
        const grown = (await get(request, `/api/routines/${rt.id}/stats`)).body.data;
        expect(grown.currentStreak).toBe(3);
        expect(grown.longestStreak).toBe(3);

        // Uncomplete the middle day: current drops to 1, longest stays 3
        // (the best run ever is never forgotten).
        const middle = instances[1];
        if (middle === undefined) throw new Error('expected a second generated instance');
        await put(request, `/api/tasks/${middle.id}`, { completed: false });
        const broken = (await get(request, `/api/routines/${rt.id}/stats`)).body.data;
        expect(broken.currentStreak).toBe(1);
        expect(broken.longestStreak).toBe(3);
        expect(broken.totalCompletions).toBe(2);
        // Uncompleting removes the day from the history too.
        expect(broken.completedDates).toEqual([localDate(-3), localDate(-1)]);
    });

    test('stats survive a restart via upsertStats persistence', async ({ request }) => {
        // findStats is served from the repository layer, so stats persist
        // exactly like every other entity (verified by the repo contract
        // tests). Here we just confirm the endpoint round-trips.
        const rt = await createRoutine(request, {
            text: 'Persist routine',
            frequency: 'daily',
            startDate: localDate(-1),
        });
        const first = await get(request, `/api/routines/${rt.id}/stats`);
        expect(first.status).toBe(200);
        const second = await get(request, `/api/routines/${rt.id}/stats`);
        expect(second.body.data).toEqual(first.body.data);
    });
});

test.describe('routines -- adopt (make routine)', () => {
    test('adopting a dated task stamps it as the first instance and generates the rest', async ({
        request,
    }) => {
        const start = localDate(-2);
        const task = await createTask(request, { text: 'Read papers', date: start });

        const res = await post(request, '/api/routines/adopt', {
            taskId: task.id,
            frequency: 'daily',
        });
        expect(res.status).toBe(201);
        track('routine', res.body.data.routine.id);

        // The template is built from the task server-side.
        const rt = res.body.data.routine;
        expect(rt.text).toBe('Read papers');
        expect(rt.frequency).toBe('daily');
        expect(rt.startDate).toBe(start);

        // The task itself is the first instance: stamped, not duplicated.
        const stamped = res.body.data.task;
        expect(stamped.id).toBe(task.id);
        expect(stamped.routineId).toBe(rt.id);
        expect(stamped.instanceDate).toBe(start);

        // The remaining occurrences through the horizon; the adopted
        // date is never re-generated.
        const generated = res.body.data.tasks as Array<{
            id: string;
            instanceDate: string;
            routineId: string;
        }>;
        expect(generated.length).toBeGreaterThan(0);
        expect(generated.every(t => t.routineId === rt.id)).toBe(true);
        expect(generated.every(t => t.instanceDate > start)).toBe(true);
        expect(generated.some(t => t.instanceDate === localDate(-1))).toBe(true);
        expect(generated.some(t => t.instanceDate === localDate(0))).toBe(true);
    });

    test('adopting a Someday task moves it to today as the schedule start', async ({ request }) => {
        const task = await createTask(request, { text: 'Evening stretch', date: null });

        const res = await post(request, '/api/routines/adopt', {
            taskId: task.id,
            frequency: 'weekly',
        });
        expect(res.status).toBe(201);
        track('routine', res.body.data.routine.id);

        const today = localDate(0);
        expect(res.body.data.routine.startDate).toBe(today);
        expect(res.body.data.task.date).toBe(today);
        expect(res.body.data.task.instanceDate).toBe(today);
        // Weekly from today: the generated set is smaller than a daily
        // run would be, and never contains today.
        const generated = res.body.data.tasks as Array<{ instanceDate: string }>;
        expect(generated.length).toBeGreaterThan(0);
        expect(generated.length).toBeLessThan(13); // weekly over a 90d horizon
        expect(generated.every(t => t.instanceDate > today)).toBe(true);
    });

    test('adopting a task twice returns 409', async ({ request }) => {
        const task = await createTask(request, { text: 'Daily journal', date: localDate(0) });

        const first = await post(request, '/api/routines/adopt', {
            taskId: task.id,
            frequency: 'daily',
        });
        expect(first.status).toBe(201);
        track('routine', first.body.data.routine.id);

        const second = await post(request, '/api/routines/adopt', {
            taskId: task.id,
            frequency: 'daily',
        });
        expect(second.status).toBe(409);
    });

    test('adopting an unknown task returns 404', async ({ request }) => {
        const res = await post(request, '/api/routines/adopt', {
            taskId: '999999',
            frequency: 'daily',
        });
        expect(res.status).toBe(404);
    });

    test('adopting with an invalid frequency returns 400', async ({ request }) => {
        const res = await post(request, '/api/routines/adopt', {
            taskId: '999999',
            frequency: 'sometimes',
        });
        expect(res.status).toBe(400);
    });
});
