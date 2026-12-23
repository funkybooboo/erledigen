import { describe, expect, it } from 'bun:test';
import type {
    CreateRoutineInput,
    CreateTaskInput,
    Routine,
    RoutineStats,
    Task,
    UpdateRoutineInput,
    UpdateTaskInput,
} from '@erledigen/shared';
import { ConflictError, NotFoundError } from '@erledigen/shared';
import { RoutineService } from './routine-service';

// Minimal fakes -- just the methods the service calls. The real
// InMemoryTaskRepository/RoutineRepository have their own test files.

class FakeTaskRepository {
    tasks: Task[] = [];
    counter = 0;
    create(input: CreateTaskInput): Promise<Task> {
        const now = '2026-01-01T00:00:00.000Z';
        const task: Task = {
            id: `t-${++this.counter}`,
            text: input.text,
            notes: input.notes ?? null,
            completed: false,
            date: input.date,
            createdAt: now,
            updatedAt: now,
            tags: input.tags ?? [],
            parentId: input.parentId ?? null,
            rolloverEnabled: input.rolloverEnabled ?? false,
            somedayListId: input.somedayListId ?? null,
            position: input.position ?? null,
            state: input.state ?? null,
            routineId: input.routineId ?? null,
            instanceDate: input.instanceDate ?? null,
            originalScheduledDate: null,
            daysLate: 0,
            dependsOn: null,
            startTime: input.startTime ?? null,
            endTime: input.endTime ?? null,
            reminder: input.reminder ?? null,
            deletedAt: null,
        };
        this.tasks.push(task);
        return Promise.resolve(task);
    }
    findByRoutineId(routineId: string): Promise<Task[]> {
        return Promise.resolve(this.tasks.filter(t => t.routineId === routineId));
    }
    /** Ledger of delete calls -- the delete-semantics assertions. */
    deleted: string[] = [];
    delete(id: string): Promise<boolean> {
        this.deleted.push(id);
        this.tasks = this.tasks.filter(t => t.id !== id);
        return Promise.resolve(true);
    }
    findById(id: string): Promise<Task | null> {
        return Promise.resolve(this.tasks.find(t => t.id === id) ?? null);
    }
    update(id: string, input: UpdateTaskInput): Promise<Task | null> {
        const existing = this.tasks.find(t => t.id === id);
        if (!existing) return Promise.resolve(null);
        const updated: Task = {
            ...existing,
            ...input,
            updatedAt: '2026-03-15T00:00:00.000Z',
        };
        this.tasks[this.tasks.indexOf(existing)] = updated;
        return Promise.resolve(updated);
    }
}

class FakeRoutineRepository {
    /** Minimal clock for update timestamps. */
    private clockNow(): string {
        return '2026-03-15T00:00:00.000Z';
    }

    store = new Map<string, Routine>();
    stats = new Map<string, RoutineStats>();
    upsertCount = 0;
    counter = 0;
    create(input: CreateRoutineInput): Promise<Routine> {
        const now = '2026-03-15T00:00:00.000Z';
        const rt: Routine = {
            id: `rt-${++this.counter}`,
            text: input.text,
            notes: input.notes ?? null,
            tags: input.tags ?? [],
            frequency: input.frequency,
            interval: input.interval ?? 1,
            daysOfWeek: input.daysOfWeek ?? null,
            dayOfMonth: input.dayOfMonth ?? null,
            startDate: input.startDate,
            endDate: input.endDate ?? null,
            rolloverEnabled: input.rolloverEnabled ?? false,
            times: input.times ?? [],
            endTime: input.endTime ?? null,
            monthWeekOrdinal: input.monthWeekOrdinal ?? null,
            position: this.store.size + 1,
            paused: false,
            createdAt: now,
            updatedAt: now,
        };
        this.store.set(rt.id, rt);
        return Promise.resolve(rt);
    }
    delete(id: string): Promise<boolean> {
        return Promise.resolve(this.store.delete(id));
    }
    update(id: string, input: UpdateRoutineInput): Promise<Routine | null> {
        const existing = this.store.get(id);
        if (!existing) return Promise.resolve(null);
        const updated: Routine = { ...existing, ...input, updatedAt: this.clockNow() };
        this.store.set(id, updated);
        return Promise.resolve(updated);
    }
    findById(id: string): Promise<Routine | null> {
        return Promise.resolve(this.store.get(id) ?? null);
    }
    findAll(): Promise<Routine[]> {
        return Promise.resolve(Array.from(this.store.values()));
    }
    findStats(routineId: string): Promise<RoutineStats | null> {
        return Promise.resolve(this.stats.get(routineId) ?? null);
    }
    upsertStats(stats: RoutineStats): Promise<void> {
        this.upsertCount++;
        this.stats.set(stats.routineId, stats);
        return Promise.resolve();
    }
}

/** Frozen clock so streak math is deterministic ("today" = 2026-03-15). */
class FakeDateProvider {
    today(): string {
        return '2026-03-15';
    }
    timestamp(): string {
        return '2026-03-15T00:00:00.000Z';
    }
}

function makeService(
    routineRepo: FakeRoutineRepository,
    taskRepo: FakeTaskRepository,
): RoutineService {
    return new RoutineService(
        routineRepo as never,
        taskRepo as never,
        new FakeDateProvider() as never,
    );
}

function makeRoutine(overrides: Partial<Routine> = {}): Routine {
    return {
        id: 'rt-1',
        text: 'Standup',
        notes: null,
        tags: ['#work'],
        frequency: 'daily',
        interval: 1,
        daysOfWeek: null,
        dayOfMonth: null,
        startDate: '2026-01-01',
        endDate: null,
        rolloverEnabled: true,
        times: [],
        endTime: null,
        monthWeekOrdinal: null,
        position: 0,
        paused: false,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        ...overrides,
    };
}

describe('./', () => {
    describe('generateInstances', () => {
        it('links each generated task back to the template via routineId', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-9' });
            routineRepo.store.set(rt.id, rt);

            const service = makeService(routineRepo, taskRepo);

            const created = await service.generateInstances(rt.id, '2026-03-02', '2026-03-04');
            expect(created).toHaveLength(3);
            for (const task of created) {
                expect(task.routineId).toBe(rt.id);
                expect(task.instanceDate).toBe(task.date);
            }
        });

        it('copies the template text, tags, notes, and rolloverEnabled', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({
                id: 'rt-1',
                text: 'Quiz',
                notes: 'bring pen',
                tags: ['#school'],
                rolloverEnabled: false,
            });
            routineRepo.store.set(rt.id, rt);

            const service = makeService(routineRepo, taskRepo);

            const created = await service.generateInstances(rt.id, '2026-04-01', '2026-04-01');
            expect(created).toHaveLength(1);
            for (const task of created) {
                expect(task.text).toBe('Quiz');
                expect(task.notes).toBe('bring pen');
                expect(task.tags).toEqual(['#school']);
                expect(task.rolloverEnabled).toBe(false);
            }
        });

        it('throws NotFoundError when the template does not exist', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const service = makeService(routineRepo, taskRepo);

            await expect(
                service.generateInstances('missing', '2026-03-02', '2026-03-04'),
            ).rejects.toThrow(NotFoundError);
        });

        it('stamps the template times onto every instance, one per time', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-t', times: ['16:00', '18:00'] });
            routineRepo.store.set(rt.id, rt);

            const service = makeService(routineRepo, taskRepo);

            const created = await service.generateInstances(rt.id, '2026-03-02', '2026-03-03');
            // Two days x two times: four instances, every pair once.
            expect(created).toHaveLength(4);
            const pairs = created.map(t => `${t.instanceDate}|${t.startTime}`);
            expect(new Set(pairs).size).toBe(4);
            for (const task of created) {
                const stamped = task.startTime;
                if (stamped === null) throw new Error('expected a stamped time');
                expect(['16:00', '18:00']).toContain(stamped);
            }
            // Re-running the window is a no-op: idempotency keys on the
            // date AND time pair (USER-21).
            const again = await service.generateInstances(rt.id, '2026-03-02', '2026-03-03');
            expect(again).toHaveLength(0);
        });

        it('is idempotent -- overlapping ranges never duplicate instances', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-i' });
            routineRepo.store.set(rt.id, rt);

            const service = makeService(routineRepo, taskRepo);

            await service.generateInstances(rt.id, '2026-03-02', '2026-03-04');
            const second = await service.generateInstances(rt.id, '2026-03-03', '2026-03-05');

            // Only the newly-covered date (03-05) creates an instance.
            expect(second.map(t => t.date)).toEqual(['2026-03-05']);
            expect(taskRepo.tasks).toHaveLength(4); // 02, 03, 04, 05 -- no dupes
        });

        it('skips completed instances too when regenerating', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-c' });
            routineRepo.store.set(rt.id, rt);

            const service = makeService(routineRepo, taskRepo);

            const first = await service.generateInstances(rt.id, '2026-03-02', '2026-03-02');
            const instance = first[0];
            if (instance) instance.completed = true;

            const second = await service.generateInstances(rt.id, '2026-03-02', '2026-03-02');
            expect(second).toHaveLength(0);
        });
    });

    describe('generateAllInstances', () => {
        it('generates for every template and only reports templates with new instances', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const daily = makeRoutine({ id: 'rt-daily' });
            const weekly = makeRoutine({
                id: 'rt-weekly',
                frequency: 'weekly',
                daysOfWeek: [2],
                startDate: '2026-03-01',
            });
            routineRepo.store.set(daily.id, daily);
            routineRepo.store.set(weekly.id, weekly);

            const service = makeService(routineRepo, taskRepo);

            const results = await service.generateAllInstances('2026-03-02', '2026-03-08');
            // 03-02..03-08: daily creates 7, weekly-on-Tuesday creates 1 (03-03).
            const byId = new Map(results.map(r => [r.routineId, r.tasks.length]));
            expect(byId.get('rt-daily')).toBe(7);
            expect(byId.get('rt-weekly')).toBe(1);
        });

        it('returns an empty array when there are no templates', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const service = makeService(routineRepo, taskRepo);

            const results = await service.generateAllInstances('2026-03-02', '2026-03-08');
            expect(results).toEqual([]);
        });
    });

    describe('adoptTaskAsRoutine', () => {
        /** A standalone task ready to be promoted. */
        function makeAdoptableTask(overrides: Partial<Task> = {}): Task {
            return {
                id: 't-adopt',
                text: 'Water the fern',
                notes: 'Bottom watering',
                completed: false,
                date: '2026-03-12',
                createdAt: '2026-01-01T00:00:00.000Z',
                updatedAt: '2026-01-01T00:00:00.000Z',
                tags: ['#home'],
                parentId: null,
                rolloverEnabled: true,
                somedayListId: null,
                position: null,
                state: null,
                routineId: null,
                instanceDate: null,
                originalScheduledDate: null,
                daysLate: 0,
                dependsOn: null,
                startTime: '09:00',
                endTime: null,
                reminder: null,
                deletedAt: null,
                ...overrides,
            };
        }

        it('creates a template from the task and stamps it as the first instance', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            taskRepo.tasks.push(makeAdoptableTask());

            const result = await makeService(routineRepo, taskRepo).adoptTaskAsRoutine('t-adopt', {
                taskId: 't-adopt',
                frequency: 'weekly',
            });

            // The template inherits text/notes/tags/rollover and the
            // task's own start time (the caller did not supply one).
            expect(result.routine.text).toBe('Water the fern');
            expect(result.routine.notes).toBe('Bottom watering');
            expect(result.routine.tags).toEqual(['#home']);
            expect(result.routine.rolloverEnabled).toBe(true);
            expect(result.routine.times).toEqual(['09:00']);
            expect(result.routine.frequency).toBe('weekly');
            expect(result.routine.startDate).toBe('2026-03-12');

            // The task itself is the first instance: stamped, not duplicated.
            expect(result.task.id).toBe('t-adopt');
            expect(result.task.routineId).toBe(result.routine.id);
            expect(result.task.instanceDate).toBe('2026-03-12');
            expect(taskRepo.tasks).toHaveLength(1 + result.tasks.length);

            // Generation skips the adopted date (the task owns it) and
            // starts at the next weekly occurrence, weekly through the
            // 90-day horizon.
            expect(result.tasks.map(t => t.instanceDate).slice(0, 3)).toEqual([
                '2026-03-19',
                '2026-03-26',
                '2026-04-02',
            ]);
            // The adopted date is never re-generated.
            expect(result.tasks.some(t => t.instanceDate === '2026-03-12')).toBe(false);
            // Every generated instance links back to the template.
            expect(result.tasks.every(t => t.routineId === result.routine.id)).toBe(true);
        });

        it('moves a Someday task to today as the schedule start', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            taskRepo.tasks.push(makeAdoptableTask({ id: 't-someday', date: null }));

            const result = await makeService(routineRepo, taskRepo).adoptTaskAsRoutine(
                't-someday',
                { taskId: 't-someday', frequency: 'daily' },
            );

            // "Today" is 2026-03-15 (FakeDateProvider): the schedule starts
            // today and the task becomes today's instance.
            expect(result.routine.startDate).toBe('2026-03-15');
            expect(result.task.date).toBe('2026-03-15');
            expect(result.task.instanceDate).toBe('2026-03-15');
            // Daily from tomorrow through the 90-day horizon.
            expect(result.tasks.map(t => t.instanceDate).slice(0, 3)).toEqual([
                '2026-03-16',
                '2026-03-17',
                '2026-03-18',
            ]);
            expect(result.tasks.some(t => t.instanceDate === '2026-03-15')).toBe(false);
        });

        it('throws NotFoundError for an unknown or deleted task', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            taskRepo.tasks.push(
                makeAdoptableTask({ id: 't-gone', deletedAt: '2026-03-14T00:00:00.000Z' }),
            );

            const service = makeService(routineRepo, taskRepo);
            expect(
                service.adoptTaskAsRoutine('nope', { taskId: 'nope', frequency: 'daily' }),
            ).rejects.toBeInstanceOf(NotFoundError);
            expect(
                service.adoptTaskAsRoutine('t-gone', { taskId: 't-gone', frequency: 'daily' }),
            ).rejects.toBeInstanceOf(NotFoundError);
        });

        it('throws ConflictError when the task already belongs to a template', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            taskRepo.tasks.push(makeAdoptableTask({ id: 't-taken', routineId: 'rt-existing' }));

            expect(
                makeService(routineRepo, taskRepo).adoptTaskAsRoutine('t-taken', {
                    taskId: 't-taken',
                    frequency: 'daily',
                }),
            ).rejects.toBeInstanceOf(ConflictError);
        });
    });

    describe('delete (USER-23 semantics)', () => {
        it('keeps completed instances as plain tasks and removes the rest', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-del' });
            routineRepo.store.set(rt.id, rt);

            const done = await taskRepo.create({
                text: 'Done instance',
                date: '2026-03-01',
                routineId: rt.id,
                instanceDate: '2026-03-01',
            });
            await taskRepo.update(done.id, { completed: true });
            const pending = await taskRepo.create({
                text: 'Pending instance',
                date: '2026-03-02',
                routineId: rt.id,
                instanceDate: '2026-03-02',
            });

            const service = makeService(routineRepo, taskRepo);
            const result = await service.delete(rt.id);
            expect(result).toBe(true);

            // History stays -- unstamped, a plain task again.
            expect(taskRepo.deleted).toEqual([pending.id]);
            const survivor = taskRepo.tasks.find(t => t.id === done.id);
            expect(survivor?.completed).toBe(true);
            expect(survivor?.routineId).toBeNull();
            expect(survivor?.instanceDate).toBeNull();
            expect(await routineRepo.findById(rt.id)).toBeNull();
        });

        it('returns false for an unknown id', async () => {
            const service = makeService(new FakeRoutineRepository(), new FakeTaskRepository());
            expect(await service.delete('missing')).toBe(false);
        });
    });

    describe('reshapeFutureInstances (USER-24)', () => {
        it('deletes uncompleted future instances, keeps history, regenerates', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-rs', startDate: '2026-03-02' });
            routineRepo.store.set(rt.id, rt);

            const service = makeService(routineRepo, taskRepo);
            await service.generateInstances(rt.id, '2026-03-02', '2026-03-04');
            // 3 instances (03-02..03-04). Complete the first, then reshape
            // from 03-03: the completed one stays, the rest regenerate.
            const first = taskRepo.tasks[0];
            if (!first) throw new Error('expected a first instance');
            await taskRepo.update(first.id, { completed: true });

            const result = await service.reshapeFutureInstances(rt.id, '2026-03-03');

            // Completed history never touches (rule 9).
            expect(result.removed.map(t => t.id)).not.toContain(first.id);
            expect(result.removed).toHaveLength(2);
            // The regenerate covers the generation horizon from the
            // reshape date on -- including the two removed dates, on the
            // saved schedule.
            const createdDates = result.created.map(t => t.instanceDate ?? t.date);
            expect(createdDates).toContain('2026-03-03');
            expect(createdDates).toContain('2026-03-04');
            for (const date of createdDates) {
                if (date === null) throw new Error('expected dated instances');
                expect(date >= '2026-03-03').toBe(true);
            }
            // The completed instance stayed, unstamped by nothing.
            const survivor = taskRepo.tasks.find(t => t.id === first.id);
            expect(survivor?.completed).toBe(true);
            expect(taskRepo.tasks.length).toBe(1 + result.created.length);
        });

        it('is idempotent: a second pass over the same window adds nothing', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-rs2', startDate: '2026-03-02' });
            routineRepo.store.set(rt.id, rt);

            const service = makeService(routineRepo, taskRepo);
            await service.reshapeFutureInstances(rt.id, '2026-03-02');
            const count = taskRepo.tasks.length;
            expect(count).toBeGreaterThan(0);

            const again = await service.reshapeFutureInstances(rt.id, '2026-03-02');
            expect(again.removed).toHaveLength(count);
            expect(again.created).toHaveLength(count);
            expect(taskRepo.tasks.length).toBe(count);
        });

        it('throws NotFoundError for an unknown template', async () => {
            const service = makeService(new FakeRoutineRepository(), new FakeTaskRepository());
            await expect(service.reshapeFutureInstances('missing', '2026-03-02')).rejects.toThrow(
                NotFoundError,
            );
        });
    });

    describe('paused (USER-23)', () => {
        it('generates nothing while paused, resumes on unpause', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-p', startDate: '2026-03-02' });
            routineRepo.store.set(rt.id, rt);

            const service = makeService(routineRepo, taskRepo);
            expect(await service.generateInstances(rt.id, '2026-03-02', '2026-03-04')).toHaveLength(
                3,
            );

            await routineRepo.update(rt.id, { paused: true });
            expect(await service.generateInstances(rt.id, '2026-03-05', '2026-03-06')).toHaveLength(
                0,
            );
            expect(taskRepo.tasks.filter(t => (t.date ?? '') >= '2026-03-05')).toHaveLength(0);

            await routineRepo.update(rt.id, { paused: false });
            expect(await service.generateInstances(rt.id, '2026-03-05', '2026-03-06')).toHaveLength(
                2,
            );
        });
    });

    describe('computeStats', () => {
        /** Seed a completed/uncompleted instance directly (skipping generation). */
        function seed(
            taskRepo: FakeTaskRepository,
            rtId: string,
            date: string,
            completed: boolean,
        ): void {
            taskRepo.tasks.push({
                id: `t-${taskRepo.tasks.length}-${date}`,
                text: 'instance',
                notes: null,
                completed,
                date,
                createdAt: '2026-01-01T00:00:00.000Z',
                updatedAt: '2026-01-01T00:00:00.000Z',
                tags: [],
                parentId: null,
                rolloverEnabled: false,
                somedayListId: null,
                position: null,
                state: null,
                routineId: rtId,
                instanceDate: date,
                originalScheduledDate: null,
                daysLate: 0,
                dependsOn: null,
                startTime: null,
                endTime: null,
                reminder: null,
                deletedAt: null,
            });
        }

        it('counts a consecutive completed run as the current streak', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-s', startDate: '2026-03-10' });
            routineRepo.store.set(rt.id, rt);
            // "Today" is 2026-03-15 (FakeDateProvider).
            seed(taskRepo, rt.id, '2026-03-12', true);
            seed(taskRepo, rt.id, '2026-03-13', true);
            seed(taskRepo, rt.id, '2026-03-14', true);

            const stats = await makeService(routineRepo, taskRepo).computeStats(rt.id);
            expect(stats.currentStreak).toBe(3);
            expect(stats.longestStreak).toBe(3);
            expect(stats.totalCompletions).toBe(3);
            expect(stats.lastCompletedDate).toBe('2026-03-14');
            expect(stats.completedDates).toEqual(['2026-03-12', '2026-03-13', '2026-03-14']);
            // The stored row keeps only the aggregates -- completedDates
            // is derived on read, never persisted.
            expect(routineRepo.stats.get(rt.id)).toEqual({
                routineId: rt.id,
                currentStreak: 3,
                longestStreak: 3,
                totalCompletions: 3,
                lastCompletedDate: '2026-03-14',
            });
        });

        it('returns empty completedDates for a fresh routine', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-h', startDate: '2026-03-15' });
            routineRepo.store.set(rt.id, rt);

            const stats = await makeService(routineRepo, taskRepo).computeStats(rt.id);
            expect(stats.completedDates).toEqual([]);
            expect(stats.totalCompletions).toBe(0);
        });

        it('bounds completedDates to the trailing heatmap window', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-w', startDate: '2025-01-01' });
            routineRepo.store.set(rt.id, rt);
            // "Today" is 2026-03-15; the window starts 371 days earlier
            // (2025-03-09). Everything before that is out of the grid.
            seed(taskRepo, rt.id, '2025-03-08', true); // outside the window
            seed(taskRepo, rt.id, '2025-03-09', true); // first day in
            seed(taskRepo, rt.id, '2026-03-15', true); // today, in
            seed(taskRepo, rt.id, '2026-03-16', true); // future, out

            const stats = await makeService(routineRepo, taskRepo).computeStats(rt.id);
            expect(stats.completedDates).toEqual(['2025-03-09', '2026-03-15']);
            // Aggregates still count every completion, windowed or not:
            // four seeds, including the future one.
            expect(stats.totalCompletions).toBe(4);
        });
        it('breaks the streak when the latest occurrence is uncompleted', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-s', startDate: '2026-03-10' });
            routineRepo.store.set(rt.id, rt);
            seed(taskRepo, rt.id, '2026-03-12', true);
            seed(taskRepo, rt.id, '2026-03-13', true);
            seed(taskRepo, rt.id, '2026-03-14', false);

            const stats = await makeService(routineRepo, taskRepo).computeStats(rt.id);
            expect(stats.currentStreak).toBe(0);
            expect(stats.longestStreak).toBe(2);
            expect(stats.totalCompletions).toBe(2);
        });

        it('breaks the streak across a missed day (gap between instances)', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-s', startDate: '2026-03-10' });
            routineRepo.store.set(rt.id, rt);
            // 03-11 and 03-12 completed, 03-13 missing, 03-14 completed.
            seed(taskRepo, rt.id, '2026-03-11', true);
            seed(taskRepo, rt.id, '2026-03-12', true);
            seed(taskRepo, rt.id, '2026-03-14', true);

            const stats = await makeService(routineRepo, taskRepo).computeStats(rt.id);
            expect(stats.currentStreak).toBe(1);
            expect(stats.longestStreak).toBe(2);
        });

        it('keeps weekly streaks across week gaps (adjacency, not calendar days)', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            // Every Friday, starting 2026-03-06 (a Friday).
            const rt = makeRoutine({
                id: 'rt-w',
                frequency: 'weekly',
                daysOfWeek: [5],
                startDate: '2026-03-06',
            });
            routineRepo.store.set(rt.id, rt);
            seed(taskRepo, rt.id, '2026-03-06', true);
            seed(taskRepo, rt.id, '2026-03-13', true);

            const stats = await makeService(routineRepo, taskRepo).computeStats(rt.id);
            // 7-day gap, but adjacent on the weekly schedule.
            expect(stats.currentStreak).toBe(2);
        });

        it('ignores future occurrences for streaks but counts their completions', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-f', startDate: '2026-03-10' });
            routineRepo.store.set(rt.id, rt);
            seed(taskRepo, rt.id, '2026-03-14', true);
            // Completed "early" -- after today (2026-03-15).
            seed(taskRepo, rt.id, '2026-03-16', true);

            const stats = await makeService(routineRepo, taskRepo).computeStats(rt.id);
            expect(stats.currentStreak).toBe(1);
            expect(stats.longestStreak).toBe(1);
            expect(stats.totalCompletions).toBe(2);
            expect(stats.lastCompletedDate).toBe('2026-03-16');
        });

        it('adjacency bridges pre-start instances after a forward startDate edit', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            // Every 3 days starting 2026-03-04, then the template's start
            // was edited forward to 2026-03-13, stranding the 03-07 instance
            // before the new start.
            const rt = makeRoutine({ id: 'rt-e', interval: 3, startDate: '2026-03-13' });
            routineRepo.store.set(rt.id, rt);
            seed(taskRepo, rt.id, '2026-03-07', true);
            seed(taskRepo, rt.id, '2026-03-13', true);

            const stats = await makeService(routineRepo, taskRepo).computeStats(rt.id);
            // 03-13 is the (new) start and on-grid; 03-07 counts as adjacent
            // only when the walk from a pre-start date lands on the start
            // itself. The old negative-modulo bug returned a phantom
            // pre-start occurrence (2026-03-10) and broke the streak.
            expect(stats.currentStreak).toBe(2);
            expect(stats.longestStreak).toBe(2);
        });

        it('returns zeroed stats for a template with no instances', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-empty' });
            routineRepo.store.set(rt.id, rt);

            const stats = await makeService(routineRepo, taskRepo).computeStats(rt.id);
            expect(stats).toEqual({
                routineId: 'rt-empty',
                currentStreak: 0,
                longestStreak: 0,
                totalCompletions: 0,
                lastCompletedDate: null,
                completedDates: [],
            });
        });

        it('coalesces concurrent computations into a single upsert', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-c', startDate: '2026-03-10' });
            routineRepo.store.set(rt.id, rt);
            seed(taskRepo, rt.id, '2026-03-14', true);
            const service = makeService(routineRepo, taskRepo);

            const [a, b] = await Promise.all([
                service.computeStats(rt.id),
                service.computeStats(rt.id),
            ]);
            // Both callers share one computation (and one DB write).
            expect(a).toBe(b);
            expect(routineRepo.upsertCount).toBe(1);
        });

        it('does not rewrite stored stats when nothing changed', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const rt = makeRoutine({ id: 'rt-c', startDate: '2026-03-10' });
            routineRepo.store.set(rt.id, rt);
            seed(taskRepo, rt.id, '2026-03-14', true);
            const service = makeService(routineRepo, taskRepo);

            await service.computeStats(rt.id); // first read persists
            expect(routineRepo.upsertCount).toBe(1);
            await service.computeStats(rt.id); // steady state: no rewrite
            expect(routineRepo.upsertCount).toBe(1);

            seed(taskRepo, rt.id, '2026-03-15', true); // "today" completion
            const stats = await service.computeStats(rt.id);
            expect(stats.currentStreak).toBe(2);
            expect(routineRepo.upsertCount).toBe(2);
        });

        it('throws NotFoundError for an unknown template', async () => {
            const taskRepo = new FakeTaskRepository();
            const routineRepo = new FakeRoutineRepository();
            const service = makeService(routineRepo, taskRepo);
            expect(service.computeStats('nope')).rejects.toBeInstanceOf(NotFoundError);
        });
    });
});
