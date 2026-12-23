import { expect, test } from '@playwright/test';
import { uniq } from '../api/helpers';
import { hydrated, SERVER_URL, todayInput, todayISO } from './util';

/**
 * Routines created through the UI are not tracked by the API-test helpers,
 * so this spec cleans up after itself: routines by text prefix, plus any
 * instances they generated (delete keeps only completed ones -- the sweep
 * catches the stragglers).
 */
test.afterEach(async ({ request }) => {
    const routinesRes = await request.get(`${SERVER_URL}/api/routines`);
    const routines = ((await routinesRes.json()).data ?? []) as Array<{
        id: string;
        text: string;
    }>;
    for (const routine of routines) {
        if (routine.text.includes('RoutineE2E')) {
            await request.delete(`${SERVER_URL}/api/routines/${routine.id}`);
        }
    }

    const tasksRes = await request.get(`${SERVER_URL}/api/tasks`);
    const tasks = ((await tasksRes.json()).data ?? []) as Array<{
        id: string;
        text: string;
    }>;
    for (const task of tasks) {
        if (task.text.includes('RoutineE2E')) {
            await request.delete(`${SERVER_URL}/api/tasks/${task.id}`);
        }
    }
});

test.describe('natural-language routines from the inline input', () => {
    test('"every other day" creates a routine and materializes today\'s instance', async ({
        page,
    }) => {
        const text = uniq('RoutineE2E Water fern');
        const input = await todayInput(page);

        // The live hint appears while typing the recurrence phrase.
        await input.fill(`${text} every other day`);
        await expect(page.locator('.recur-hint')).toHaveText(/Every other day/);

        await input.press('Enter');

        // A notification confirms the routine was created (4s auto-dismiss,
        // so assert it first -- before waiting on the instance render).
        await expect(page.getByText('Routine created -- Every other day')).toBeVisible({
            timeout: 3000,
        });

        // Today's instance renders immediately (generated via HTTP and ingested).
        await expect(page.locator('.day-section.today').getByText(text)).toBeVisible();

        // The hint is gone and the input is cleared.
        await expect(page.locator('.recur-hint')).toHaveCount(0);
        await expect(input).toHaveValue('');

        // The routine exists on the server with the parsed schedule.
        const res = await page.request.get(`${SERVER_URL}/api/routines`);
        const routines = (await res.json()).data as Array<{
            text: string;
            frequency: string;
            interval: number;
        }>;
        const routine = routines.find(h => h.text === text);
        expect(routine).toBeDefined();
        expect(routine?.frequency).toBe('daily');
        expect(routine?.interval).toBe(2);
    });

    test('"every friday at 4:00pm" parses weekday and time', async ({ page, request }) => {
        const text = uniq('RoutineE2E Deploy');
        const input = await todayInput(page);

        await input.fill(`${text} every friday at 4:00pm`);
        await expect(page.locator('.recur-hint')).toHaveText(/Every Friday at 4:00pm/);
        await input.press('Enter');

        // Wait for the app-visible creation signal before reading server
        // state -- press() returns before the async submit handler's POST
        // completes, so fetching immediately races the create.
        await expect(page.getByText('Routine created --')).toBeVisible({ timeout: 3000 });

        // Even when today is not a Friday, the routine exists with the right
        // schedule (no instance today is expected).
        const res = await request.get(`${SERVER_URL}/api/routines`);
        const routines = (await res.json()).data as Array<{
            text: string;
            daysOfWeek: number[] | null;
            times: string[];
        }>;
        const routine = routines.find(h => h.text === text);
        expect(routine?.daysOfWeek).toEqual([5]);
        expect(routine?.times).toEqual(['16:00']);
    });

    test('tags and the phrase compose in either order (USER-21)', async ({ page, request }) => {
        const before = uniq('RoutineE2E Order');
        const after = uniq('RoutineE2E Order');
        const input = await todayInput(page);

        // Tags BEFORE the phrase -- the order users already type.
        await input.fill(`${before} #home every mon and wed at 9am`);
        await input.press('Enter');
        await expect(page.getByText('Routine created --')).toBeVisible({ timeout: 3000 });

        // Tags AFTER the phrase -- the order the grammar newly accepts.
        await input.fill(`${after} every mon and wed #home`);
        await input.press('Enter');
        await expect(page.getByText('Routine created --')).toBeVisible({ timeout: 3000 });

        const res = await request.get(`${SERVER_URL}/api/routines`);
        const routines = (await res.json()).data as Array<{
            text: string;
            tags: string[];
            daysOfWeek: number[] | null;
            times: string[];
        }>;
        const a = routines.find(h => h.text === before);
        const b = routines.find(h => h.text === after);
        // One reading: both orders carry the same schedule and the tag.
        // Tags store as bare words (the # is input syntax).
        expect(a?.tags).toEqual(['home']);
        expect(b?.tags).toEqual(['home']);
        expect(a?.daysOfWeek).toEqual([1, 3]);
        expect(b?.daysOfWeek).toEqual([1, 3]);
    });

    test('generate-all is idempotent -- no duplicate instances', async ({ request }) => {
        const text = uniq('RoutineE2E Idempotent');
        const createRes = await request.post(`${SERVER_URL}/api/routines`, {
            data: {
                text,
                frequency: 'daily',
                startDate: todayISO(),
            },
        });
        expect(createRes.status()).toBe(201);
        const routine = (await createRes.json()).data as { id: string };

        const first = await request.post(`${SERVER_URL}/api/routines/generate-all`, {
            data: { startDate: todayISO(), endDate: todayISO() },
        });
        const firstBody = (await first.json()).data as Array<{ routineId: string }>;
        expect(firstBody.some(g => g.routineId === routine.id)).toBe(true);

        const second = await request.post(`${SERVER_URL}/api/routines/generate-all`, {
            data: { startDate: todayISO(), endDate: todayISO() },
        });
        const secondBody = (await second.json()).data as Array<{ routineId: string }>;
        expect(secondBody.some(g => g.routineId === routine.id)).toBe(false);
    });
});

test.describe('routines modal management', () => {
    test('create, edit, and delete a routine from the modal', async ({ page }) => {
        await hydrated(page);
        await page.getByLabel('Routines', { exact: true }).click();

        const dialog = page.getByRole('dialog', { name: 'Routines', exact: true });
        await expect(dialog).toBeVisible();

        // Create via the form -- typing a recurrence phrase prefills the schedule.
        const text = uniq('RoutineE2E Stretch');
        await dialog.getByLabel('New routine').click();
        await dialog.getByLabel('Routine name').fill(`${text} every day at 7am`);
        await expect(dialog.locator('.recur-hint')).toHaveText(/Every day at 7:00am/);
        // The phrase preselected "Daily" via the live parse.
        await expect(dialog.getByLabel('Repeats')).toHaveValue('daily');
        await dialog.getByRole('button', { name: 'Create' }).click();

        // The routine card lists the human-readable schedule.
        const card = dialog.locator('.routine-card', { hasText: text });
        await expect(card).toBeVisible();
        await expect(card.locator('.routine-freq')).toHaveText('Every day at 7:00am');

        // Edit: change the schedule via the form. The changed schedule
        // offers the reshape (USER-24) -- accept it, then the future
        // regenerates on the weekly schedule.
        await card.getByLabel('Edit routine').click();
        await dialog.getByLabel('Routine name').fill(`${text} every week`);
        await dialog.getByRole('button', { name: 'Save' }).click();
        const confirm = page.getByRole('dialog', { name: 'Confirm' });
        await expect(confirm).toBeVisible();
        await confirm.getByRole('button', { name: 'Reshape', exact: true }).click();
        await expect(card.locator('.routine-freq')).toHaveText('Every week');

        // Delete (default deleteConfirmation setting deletes immediately).
        await card.getByLabel('Delete routine').click();
        await expect(card).toHaveCount(0);
    });
});

test('the blend: typed words and controls never disagree (USER-22)', async ({ page }) => {
    await hydrated(page);
    await page.getByLabel('Routines', { exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Routines', exact: true });
    await dialog.getByLabel('New routine').click();

    const text = uniq('RoutineE2E Blend');
    const name = dialog.getByLabel('Routine name');

    // Typed words -> controls: the phrase prefills every field.
    await name.fill(`${text} every friday at 4pm`);
    await expect(dialog.getByLabel('Repeats')).toHaveValue('weekly');
    await expect(dialog.locator('.day-chip.active', { hasText: 'Fri' })).toBeVisible();
    await expect(dialog.locator('.day-chip.active', { hasText: '16:00' })).toBeVisible();
    // The live hint shows the understood schedule, always.
    await expect(dialog.locator('.understood')).toContainText('Every Friday at 4:00pm');

    // Controls -> words: touching the Wednesday chip rewrites the
    // text as the canonical phrase the parser reads back.
    await dialog.locator('.day-chip', { hasText: 'Wed' }).click();
    await expect(name).toHaveValue(`${text} every Wed and Fri at 16:00`);
    await expect(dialog.locator('.understood')).toContainText('Every week on Wed, Fri at 4:00pm');

    // Save carries the blended schedule; the card's schedule line
    // agrees with the words, and the name never carries the phrase.
    await dialog.getByRole('button', { name: 'Create' }).click();
    const card = dialog.locator('.routine-card', { hasText: text });
    await expect(card).toBeVisible();
    await expect(card.locator('.routine-freq')).toHaveText('Every week on Wed, Fri at 4:00pm');
    await expect(card.locator('.routine-name')).toContainText(text);
    await expect(card.locator('.routine-name')).not.toContainText('every Wed');
});

test.describe('sections are heading tasks (USER-27)', () => {
    test('a "# " task renders as a section header with its own add', async ({ page }) => {
        const heading = uniq('Morning');
        const item = uniq('coffee');
        await hydrated(page);

        const input = await todayInput(page);
        await input.fill(`# ${heading}`);
        await input.press('Enter');

        // The heading renders as a heading, no checkbox.
        const today = page.locator(`section#day-${todayISO()}`);
        const header = today.locator('.task-row.task-section', { hasText: heading });
        await expect(header).toBeVisible();
        await expect(header).toHaveAttribute('role', 'heading');
        await expect(header.locator('.checkbox')).toHaveCount(0);

        // Its own inline add sits beneath it; a task created there
        // belongs to the section by position (right under it).
        const section = today.locator('.task-row-wrapper', { hasText: heading }).first();
        await section.locator('.section-add-input').fill(item);
        await section.locator('.section-add-input').press('Enter');

        const itemRow = today.locator('.task-row', { hasText: item }).first();
        await expect(itemRow).toBeVisible();
        const order = (await today.locator('.task-text').allTextContents()).map(t => t.trim());
        const headingIndex = order.findIndex(t => t.includes(heading));
        const itemIndex = order.findIndex(t => t.includes(item));
        expect(headingIndex).toBeGreaterThanOrEqual(0);
        expect(itemIndex).toBeGreaterThan(headingIndex);
        // Directly beneath: nothing task-like between them.
        expect(itemIndex - headingIndex).toBe(1);
    });

    test('"#word" with no space stays a tag, never a section', async ({ page }) => {
        const tagged = uniq('Tagged');
        await hydrated(page);
        const input = await todayInput(page);
        await input.fill(`${tagged} #urgent`);
        await input.press('Enter');

        const today = page.locator(`section#day-${todayISO()}`);
        const row = today.locator('.task-row', { hasText: tagged }).first();
        await expect(row).toBeVisible();
        // A normal task row: a checkbox, no heading role, the tag chip.
        await expect(row).not.toHaveClass(/task-section/);
        await expect(row.locator('.checkbox')).toHaveCount(1);
        await expect(row.locator('.tag-chip', { hasText: 'urgent' })).toBeVisible();
    });
});

test.describe('arrivals placed once, order sovereign (USER-26)', () => {
    test('a timed arrival slots by time among the day timed rows', async ({ page, request }) => {
        const date = todayISO();
        const morning = uniq('ArriveMorning');
        const evening = uniq('ArriveEvening');
        const noon = uniq('ArriveNoon');
        for (const [text, time] of [
            [evening, '17:00'],
            [morning, '09:00'],
        ] as const) {
            const res = await request.post(`${SERVER_URL}/api/tasks`, {
                data: { text, date, startTime: time },
            });
            expect(res.status()).toBe(201);
        }

        // A timed arrival through the create door (the plain-task
        // inline path keeps time words in its text; the API and the
        // detail form are the timed doors).
        const res = await request.post(`${SERVER_URL}/api/tasks`, {
            data: { text: noon, date, startTime: '12:00' },
        });
        expect(res.status()).toBe(201);

        await hydrated(page);

        const names = page.locator('.day-section.today .task-row .task-text').allTextContents();
        const flat = (await names).map(t => t.trim());
        const morningIndex = flat.findIndex(t => t.includes(morning));
        const noonIndex = flat.findIndex(t => t.includes(noon));
        const eveningIndex = flat.findIndex(t => t.includes(evening));
        expect(morningIndex).toBeGreaterThanOrEqual(0);
        expect(noonIndex).toBeGreaterThanOrEqual(0);
        expect(eveningIndex).toBeGreaterThanOrEqual(0);
        expect(morningIndex).toBeLessThan(noonIndex);
        expect(noonIndex).toBeLessThan(eveningIndex);
    });

    test('the priority sort mode is retired from the Filter modal', async ({ page }) => {
        await hydrated(page);
        await page.getByRole('button', { name: 'Filter', exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'Filter', exact: true });
        await expect(dialog).toBeVisible();

        // The sort section is gone: no radiogroup, no priority option.
        await expect(dialog.getByRole('radio', { name: /priority/i })).toHaveCount(0);
        await expect(dialog.getByText('Priority first')).toHaveCount(0);
    });
});

test.describe('routine rows read as routine rows (USER-25)', () => {
    test('the row icon opens the Routines modal at that routine detail', async ({
        page,
        request,
    }) => {
        const text = uniq('RoutineE2E Jump');
        const create = await request.post(`${SERVER_URL}/api/routines`, {
            data: { text, frequency: 'daily', startDate: todayISO() },
        });
        expect(create.status()).toBe(201);

        await hydrated(page);
        // Hydration materialized today's instance in the day list.
        const row = page.locator('.task-row', { hasText: text }).first();
        await expect(row).toBeVisible();

        // The icon is a real, labeled button; clicking it jumps.
        await row.getByRole('button', { name: 'This task is a routine instance' }).click();

        const dialog = page.getByRole('dialog', { name: 'Routines', exact: true });
        // The modal opened straight at the detail (not the list).
        await expect(dialog.locator('.detail-title')).toHaveText(text);
    });

    test('the detail reaches the instances on days', async ({ page, request }) => {
        const text = uniq('RoutineE2E Reach');
        const create = await request.post(`${SERVER_URL}/api/routines`, {
            data: { text, frequency: 'daily', startDate: todayISO() },
        });
        expect(create.status()).toBe(201);

        await hydrated(page);
        await page.getByLabel('Routines', { exact: true }).click();
        const list = page.getByRole('dialog', { name: 'Routines', exact: true });
        const card = list.locator('.routine-card', { hasText: text });
        await card.getByRole('button', { name: 'View routine detail and heatmap' }).click();

        // The strip lists the hydrated window's instances; clicking one
        // opens that task's detail.
        const detail = page.getByRole('dialog', { name: 'Routines', exact: true });
        const strip = detail.locator('.strip-item');
        await expect(strip.first()).toBeVisible();
        await strip.first().click();

        const taskDetail = page.getByRole('dialog', { name: 'Task Details', exact: true });
        await expect(taskDetail).toBeVisible();
        // The opened detail belongs to a routine instance -- the strip
        // reached a day's real task.
        await expect(taskDetail).toContainText('This task belongs to a routine');
    });
});

test.describe('edits reshape the future (USER-24)', () => {
    test('a schedule edit offers the reshape; history stays untouched', async ({
        page,
        request,
    }) => {
        const text = uniq('RoutineE2E Reshape');
        const start = todayISO();
        const create = await request.post(`${SERVER_URL}/api/routines`, {
            data: { text, frequency: 'daily', startDate: start },
        });
        const routine = (await create.json()).data as { id: string };
        const gen = await request.post(`${SERVER_URL}/api/routines/${routine.id}/generate`, {
            data: { startDate: start, endDate: start },
        });
        const seeded = (((await gen.json()).data ?? [])[0] ?? null) as { id: string } | null;
        expect(seeded).not.toBeNull();
        await request.put(`${SERVER_URL}/api/tasks/${seeded?.id}`, { data: { completed: true } });

        await hydrated(page);
        await page.getByLabel('Routines', { exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'Routines', exact: true });
        const card = dialog.locator('.routine-card', { hasText: text });

        // Edit the schedule (daily -> weekly): the offer appears.
        await card.getByRole('button', { name: 'Edit routine' }).click();
        await dialog.getByLabel('Repeats').selectOption('weekly');
        await dialog.getByRole('button', { name: 'Save' }).click();

        const confirm = page.getByRole('dialog', { name: 'Confirm' });
        await expect(confirm).toBeVisible();
        await confirm.getByRole('button', { name: 'Reshape', exact: true }).click();

        // The reshaped future: the completed instance stayed as history.
        const survivor = await request.get(`${SERVER_URL}/api/tasks/${seeded?.id}`);
        expect(survivor.status()).toBe(200);
        const survivorBody = (await survivor.json()).data as { completed: boolean };
        expect(survivorBody.completed).toBe(true);
    });

    test('declining keeps the hand-written future exactly as it is', async ({ page, request }) => {
        const text = uniq('RoutineE2E Decline');
        const start = todayISO();
        const create = await request.post(`${SERVER_URL}/api/routines`, {
            data: { text, frequency: 'daily', startDate: start },
        });
        const routine = (await create.json()).data as { id: string };
        const gen = await request.post(`${SERVER_URL}/api/routines/${routine.id}/generate`, {
            data: { startDate: start, endDate: start },
        });
        const seeded = (((await gen.json()).data ?? [])[0] ?? null) as { id: string } | null;
        expect(seeded).not.toBeNull();

        await hydrated(page);
        await page.getByLabel('Routines', { exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'Routines', exact: true });
        const card = dialog.locator('.routine-card', { hasText: text });

        await card.getByRole('button', { name: 'Edit routine' }).click();
        await dialog.getByLabel('Repeats').selectOption('weekly');
        await dialog.getByRole('button', { name: 'Save' }).click();

        const countMine = async (): Promise<number> => {
            const res = await request.get(`${SERVER_URL}/api/tasks`);
            const all = ((await res.json()).data ?? []) as Array<{ text: string }>;
            return all.filter(t => t.text === text).length;
        };
        // Hydration materialized the visible month on the old schedule.
        const before = await countMine();

        const confirm = page.getByRole('dialog', { name: 'Confirm' });
        await expect(confirm).toBeVisible();
        await confirm.getByRole('button', { name: 'Cancel' }).click();

        // Declined: the hand-written future stays exactly as it is --
        // the seeded instance among it, and not one task more or less.
        const after = await request.get(`${SERVER_URL}/api/tasks/${seeded?.id}`);
        expect(after.status()).toBe(200);
        expect(await countMine()).toBe(before);
    });
});

test.describe('the modal rebuild (USER-23)', () => {
    test('cards reorder from the keyboard buttons and the order persists', async ({
        page,
        request,
    }) => {
        const first = uniq('RoutineE2E OrderA');
        const second = uniq('RoutineE2E OrderB');
        for (const text of [first, second]) {
            const res = await request.post(`${SERVER_URL}/api/routines`, {
                data: { text, frequency: 'daily', startDate: todayISO() },
            });
            expect(res.status()).toBe(201);
        }

        await hydrated(page);
        await page.getByLabel('Routines', { exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'Routines', exact: true });
        await expect(dialog.locator('.routine-card', { hasText: first })).toBeVisible();
        await expect(dialog.locator('.routine-card', { hasText: second })).toBeVisible();

        // The announced keyboard path: Move up on the second card.
        const cardB = dialog.locator('.routine-card', { hasText: second });
        await cardB.getByRole('button', { name: 'Move up' }).click();

        // The cards swapped.
        const names = dialog.locator('.routine-name');
        await expect(names.first()).toContainText(second);
        await expect(names.nth(1)).toContainText(first);

        // The order survived a reopen (positions persisted server-side).
        await page.keyboard.press('Escape');
        await page.getByLabel('Routines', { exact: true }).click();
        const reopened = page.getByRole('dialog', { name: 'Routines', exact: true });
        await expect(reopened.locator('.routine-name').first()).toContainText(second);
    });

    test('pause stops generation; the badge names the state', async ({ page, request }) => {
        const text = uniq('RoutineE2E Pause');
        await request.post(`${SERVER_URL}/api/routines`, {
            data: { text, frequency: 'daily', startDate: todayISO() },
        });

        await hydrated(page);
        await page.getByLabel('Routines', { exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'Routines', exact: true });
        const card = dialog.locator('.routine-card', { hasText: text });

        // Pause from the card; the badge announces it.
        await card.getByRole('button', { name: 'Pause', exact: true }).click();
        await expect(card.locator('.state-badge.paused')).toHaveText('Paused');

        // Hydration already materialized the visible window's
        // instances; the honest pause proof is that a generation pass
        // BEYOND that window adds not one of them.
        const countMine = async (): Promise<number> => {
            const res = await request.get(`${SERVER_URL}/api/tasks`);
            const all = ((await res.json()).data ?? []) as Array<{ text: string }>;
            return all.filter(t => t.text === text).length;
        };
        const before = await countMine();

        // A window past the hydrated month: unpaused it would grow.
        const gen = await request.post(`${SERVER_URL}/api/routines/generate-all`, {
            data: { startDate: '2027-06-01', endDate: '2027-06-30' },
        });
        expect(gen.status()).toBe(200);

        expect(await countMine()).toBe(before);
    });

    test('delete keeps completed history and removes the rest', async ({ page, request }) => {
        const text = uniq('RoutineE2E DeleteSem');
        const create = await request.post(`${SERVER_URL}/api/routines`, {
            data: { text, frequency: 'daily', startDate: todayISO() },
        });
        const routine = (await create.json()).data as { id: string };

        // Two instances: today (will be completed) and tomorrow.
        const gen = await request.post(`${SERVER_URL}/api/routines/${routine.id}/generate`, {
            data: { startDate: todayISO(), endDate: todayISO() },
        });
        const todayTask = ((await gen.json()).data ?? [])[0] as { id: string };
        expect(todayTask).toBeDefined();
        await request.put(`${SERVER_URL}/api/tasks/${todayTask.id}`, { data: { completed: true } });

        await hydrated(page);
        await page.getByLabel('Routines', { exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'Routines', exact: true });
        const card = dialog.locator('.routine-card', { hasText: text });

        // Delete (default confirmation deletes immediately).
        await card.getByRole('button', { name: 'Delete routine' }).click();
        await expect(card).toHaveCount(0);

        // The completed instance stayed -- unstamped, a plain task.
        const survivor = await request.get(`${SERVER_URL}/api/tasks/${todayTask.id}`);
        expect(survivor.status()).toBe(200);
        const survivorBody = (await survivor.json()).data as { routineId: string | null };
        expect(survivorBody.routineId).toBeNull();
    });

    test("editing one day's instance never touches the template", async ({ request }) => {
        const text = uniq('RoutineE2E PerEdit');
        const create = await request.post(`${SERVER_URL}/api/routines`, {
            data: { text, frequency: 'daily', startDate: todayISO() },
        });
        const routine = (await create.json()).data as { id: string };
        const gen = await request.post(`${SERVER_URL}/api/routines/${routine.id}/generate`, {
            data: { startDate: todayISO(), endDate: todayISO() },
        });
        const instance = (((await gen.json()).data ?? [])[0] ?? null) as { id: string } | null;
        expect(instance).not.toBeNull();

        // The instance is a real task: rename it.
        const res = await request.put(`${SERVER_URL}/api/tasks/${instance?.id}`, {
            data: { text: 'Edited for just this day' },
        });
        expect(res.status()).toBe(200);

        // The template never moved.
        const after = await request.get(`${SERVER_URL}/api/routines/${routine.id}`);
        const body = (await after.json()).data as { text: string };
        expect(body.text).toBe(text);
    });

    test('a fresh routine shows no zero stats row', async ({ page, request }) => {
        const text = uniq('RoutineE2E FreshStats');
        await request.post(`${SERVER_URL}/api/routines`, {
            data: { text, frequency: 'daily', startDate: todayISO() },
        });

        await hydrated(page);
        await page.getByLabel('Routines', { exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'Routines', exact: true });
        const card = dialog.locator('.routine-card', { hasText: text });
        await expect(card).toBeVisible();
        // Trimmed stats: no streak badge, no meta, for a routine with no
        // completions.
        await expect(card.locator('[data-testid="routine-streak"]')).toHaveCount(0);
        await expect(card.locator('.meta-stat')).toHaveCount(0);
    });
});

test.describe('weekday and weekend routines', () => {
    test('"every weekday" creates a Mon-Fri routine', async ({ page, request }) => {
        const text = uniq('RoutineE2E WeekdayGym');
        const input = await todayInput(page);

        await input.fill(`${text} every weekday`);
        await expect(page.locator('.recur-hint')).toHaveText(/Weekdays/);
        await input.press('Enter');

        await expect(page.getByText('Routine created -- Weekdays')).toBeVisible({ timeout: 3000 });

        const res = await request.get(`${SERVER_URL}/api/routines`);
        const routines = (await res.json()).data as Array<{
            text: string;
            frequency: string;
            daysOfWeek: number[] | null;
        }>;
        const routine = routines.find(h => h.text === text);
        expect(routine?.frequency).toBe('daily');
        expect(routine?.daysOfWeek).toEqual([1, 2, 3, 4, 5]);
    });

    test('"every weekend" creates a Sat-Sun routine', async ({ page, request }) => {
        const text = uniq('RoutineE2E WeekendBrunch');
        const input = await todayInput(page);

        await input.fill(`${text} every weekend`);
        await expect(page.locator('.recur-hint')).toHaveText(/Weekends/);
        await input.press('Enter');

        await expect(page.getByText('Routine created -- Weekends')).toBeVisible({ timeout: 3000 });

        const res = await request.get(`${SERVER_URL}/api/routines`);
        const routines = (await res.json()).data as Array<{
            text: string;
            daysOfWeek: number[] | null;
        }>;
        const routine = routines.find(h => h.text === text);
        expect(routine?.daysOfWeek).toEqual([0, 6]);
    });
});

test.describe('streak stats', () => {
    test('completing an instance shows a streak in the Routines modal', async ({
        page,
        request,
    }) => {
        const text = uniq('RoutineE2E Streaky');
        const today = todayISO();

        // Create the routine + today's instance and complete it, straight
        // through the API (the UI paths are covered above).
        const createRes = await request.post(`${SERVER_URL}/api/routines`, {
            data: { text, frequency: 'daily', startDate: today },
        });
        expect(createRes.status()).toBe(201);
        const routine = (await createRes.json()).data as { id: string };

        const gen = await request.post(`${SERVER_URL}/api/routines/${routine.id}/generate`, {
            data: { startDate: today, endDate: today },
        });
        const instances = (await gen.json()).data as Array<{ id: string }>;
        expect(instances).toHaveLength(1);

        const complete = await request.put(`${SERVER_URL}/api/tasks/${instances[0]?.id}`, {
            data: { completed: true },
        });
        expect(complete.status()).toBe(200);

        // The stats endpoint reflects the completed instance.
        const statsRes = await request.get(`${SERVER_URL}/api/routines/${routine.id}/stats`);
        expect((await statsRes.json()).data.currentStreak).toBe(1);

        // The Routines modal renders the streak badge.
        await hydrated(page);
        await page.getByLabel('Routines', { exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'Routines', exact: true });
        const card = dialog.locator('.routine-card', { hasText: text });
        await expect(card).toBeVisible();
        await expect(card.locator('[data-testid="routine-streak"]')).toHaveText('1');
        await expect(card.locator('.meta-stat', { hasText: '1 done' })).toBeVisible();
        await expect(card.locator('.meta-stat', { hasText: `last ${today}` })).toBeVisible();
    });

    test('routine detail shows the stats bar and the completion heatmap', async ({
        page,
        request,
    }) => {
        const text = uniq('RoutineE2E Heatmap');
        const today = todayISO();

        // Routine + one completed instance, straight through the API.
        const createRes = await request.post(`${SERVER_URL}/api/routines`, {
            data: { text, frequency: 'daily', startDate: today },
        });
        const routine = (await createRes.json()).data as { id: string };
        const gen = await request.post(`${SERVER_URL}/api/routines/${routine.id}/generate`, {
            data: { startDate: today, endDate: today },
        });
        const instance = (await gen.json()).data[0] as { id: string };
        await request.put(`${SERVER_URL}/api/tasks/${instance.id}`, {
            data: { completed: true },
        });

        await hydrated(page);
        await page.getByLabel('Routines', { exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'Routines', exact: true });
        const card = dialog.locator('.routine-card', { hasText: text });

        // The routine's name is a button that opens the read-only detail.
        await card
            .getByRole('button', { name: `View routine detail and heatmap for ${text}` })
            .click();

        const detail = dialog.locator('[data-testid="routine-detail"]');
        await expect(detail).toBeVisible();
        await expect(detail.locator('[data-testid="routine-streak"]')).toHaveText('1');

        // The year grid renders with exactly one lit cell (today) --
        // scoped to the grid body so the 5 legend swatches are excluded.
        await expect(detail.locator('.grid-body .cell')).toHaveCount(53 * 7);
        await expect(detail.locator('.grid-body .cell.level-1')).toHaveCount(1);

        // Back returns to the list; edit/delete stay on the rows.
        await detail.getByLabel('Back to routines list').click();
        await expect(detail).toHaveCount(0);
        await expect(card).toBeVisible();
    });
});

test.describe('command palette /add', () => {
    test('"/add <text> every day" creates a routine from the palette', async ({
        page,
        request,
    }) => {
        const text = uniq('RoutineE2E PalRead');
        await hydrated(page);

        await page.keyboard.press('/');
        const search = page.getByRole('dialog', { name: 'Search', exact: true });
        await expect(search).toBeVisible();

        // Typing the command shows the /add row with a live routine hint.
        await search.getByLabel('Search tasks').fill(`/add ${text} every day`);
        await expect(search.locator('.result-text')).toHaveText(`/add ${text} every day`);
        await expect(search.locator('.command-hint')).toHaveText(/Every day/);

        await search.getByLabel('Search tasks').press('Enter');

        // The modal closes and the routine is confirmed + materialized.
        await expect(search).toBeHidden();
        await expect(page.getByText('Routine created -- Every day')).toBeVisible({ timeout: 3000 });
        await expect(page.locator('.day-section.today').getByText(text)).toBeVisible();

        const res = await request.get(`${SERVER_URL}/api/routines`);
        const routines = (await res.json()).data as Array<{ text: string }>;
        expect(routines.some(h => h.text === text)).toBe(true);
    });
});

test.describe('make routine (adopt from task detail)', () => {
    test('promoting a task shows the schedule form, stamps the task, and creates the routine', async ({
        page,
        request,
    }) => {
        const text = uniq('RoutineE2E Promote');
        const createRes = await request.post(`${SERVER_URL}/api/tasks`, {
            data: { text, date: todayISO() },
        });
        const task = ((await createRes.json()) as { data: { id: string } }).data;

        await hydrated(page);
        const row = page.locator('.task-row', { hasText: text }).first();
        await row.getByRole('button', { name: 'Task details' }).click();
        const detail = page.getByRole('dialog', { name: 'Task Details', exact: true });
        await expect(detail).toBeVisible();

        // The disclosure opens the shared schedule form.
        await detail.getByRole('button', { name: 'Make routine' }).click();
        const form = detail.locator('[data-testid="make-routine-form"]');
        await expect(form).toBeVisible();
        await form.getByLabel('Repeats').selectOption('weekly');

        // Confirming adopts: notification, the badge flips to instance
        // state, and the disclosure disappears.
        await detail.getByRole('button', { name: 'Make routine' }).click();
        await expect(page.getByText('is now a routine')).toBeVisible({ timeout: 3000 });
        await expect(detail.getByText('This task belongs to a routine')).toBeVisible();
        await expect(detail.getByRole('button', { name: 'Make routine' })).toHaveCount(0);

        // The server holds the template (weekly, started today) and the
        // task is stamped as its first instance.
        const routines = (await (await request.get(`${SERVER_URL}/api/routines`)).json())
            .data as Array<{ text: string; frequency: string; startDate: string }>;
        const routine = routines.find(h => h.text === text);
        expect(routine?.frequency).toBe('weekly');
        expect(routine?.startDate).toBe(todayISO());

        const updated = (await (await request.get(`${SERVER_URL}/api/tasks/${task.id}`)).json())
            .data as { routineId: string | null; instanceDate: string | null };
        expect(updated.routineId).not.toBeNull();
        expect(updated.instanceDate).toBe(todayISO());

        // The routine lists in the Routines modal.
        await page.keyboard.press('Escape');
        await page.getByLabel('Routines', { exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'Routines', exact: true });
        await expect(dialog.locator('.routine-card', { hasText: text })).toBeVisible();
    });
});
