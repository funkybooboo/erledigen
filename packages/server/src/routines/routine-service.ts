import type {
    AdoptTaskAsRoutineInput,
    AdoptTaskAsRoutineResult,
    Clock,
    CreateRoutineInput,
    CreateTaskInput,
    ReshapeFutureResult,
    Routine,
    RoutineStats,
    RoutineStatsWithHistory,
    Task,
    UpdateRoutineInput,
} from '@erledigen/shared';
import {
    addDays,
    ConflictError,
    GENERATE_HORIZON_DAYS,
    generateOccurrences,
    NotFoundError,
    nextOccurrenceIso,
    ROUTINE_HEATMAP_WINDOW_DAYS,
} from '@erledigen/shared';
import type { RoutineRepository } from '../routines/routine-repository';
import type { TaskRepository } from '../tasks/task-repository';

/** Instances generated for one template by generateAllInstances. */
export interface GeneratedForTemplate {
    routineId: string;
    tasks: Task[];
}

/** An occurrence with the fields streak math needs. */
interface Occurrence {
    /** Scheduled date (instanceDate, falling back to the task's date). */
    date: string;
    completed: boolean;
}

export class RoutineService {
    /** computeStats calls in flight, by template id. Concurrent callers
     *  (a burst of task mutations, parallel GETs) share one computation
     *  instead of racing read-modify-write cycles on the same stats row. */
    readonly #inFlight = new Map<string, Promise<RoutineStatsWithHistory>>();

    constructor(
        private routineRepo: RoutineRepository,
        private taskRepo: TaskRepository,
        private clock: Clock,
    ) {}

    // -- plain CRUD (the uniform layering rule, ADR-029) --------

    async listAll(): Promise<Routine[]> {
        return this.routineRepo.findAll();
    }

    async create(input: CreateRoutineInput): Promise<Routine> {
        return this.routineRepo.create(input);
    }

    async getById(id: string): Promise<Routine | null> {
        return this.routineRepo.findById(id);
    }

    async update(id: string, input: UpdateRoutineInput): Promise<Routine | null> {
        return this.routineRepo.update(id, input);
    }

    /**
     * Delete a template with honest semantics (USER-23): completed
     * instances are the user's history and STAY (unstamped, plain
     * tasks); every other instance goes with the template.
     */
    async delete(id: string): Promise<boolean> {
        const exists = (await this.routineRepo.findById(id)) !== null;
        if (!exists) return false;

        const instances = await this.taskRepo.findByRoutineId(id);
        for (const instance of instances) {
            if (instance.completed) {
                // History stays: the stamp goes, the task remains.
                await this.taskRepo.update(instance.id, {
                    routineId: null,
                    instanceDate: null,
                });
            } else {
                await this.taskRepo.delete(instance.id);
            }
        }
        return this.routineRepo.delete(id);
    }

    /**
     * Generate task instances for one template within a date range
     * (inclusive). Idempotent: occurrence dates that already have an
     * instance (active or completed) are skipped, so overlapping calls
     * never duplicate instances.
     */
    async generateInstances(id: string, startDate: string, endDate: string): Promise<Task[]> {
        const rt = await this.routineRepo.findById(id);
        if (!rt) throw new NotFoundError(`Routine with ID ${id} not found`);
        // A paused routine generates nothing; its instances stay real
        // tasks (USER-23).
        if (rt.paused) return [];

        const dates = generateOccurrences(rt, startDate, endDate);
        if (dates.length === 0) return [];

        const existing = await this.taskRepo.findByRoutineId(id);
        // The idempotency key is date AND time (USER-21: multiple times
        // land multiple instances on one day; re-running a window skips
        // exactly the pairs that exist).
        const existingKeys = new Set(
            existing.map(t => `${t.instanceDate ?? t.date}|${t.startTime ?? ''}`),
        );

        const created: Task[] = [];
        for (const date of dates) {
            // Untimed routines generate one instance; timed ones one per
            // listed time, in the typed order.
            const times: (string | null)[] = rt.times.length > 0 ? rt.times : [null];
            for (const startTime of times) {
                if (existingKeys.has(`${date}|${startTime ?? ''}`)) continue;
                const taskInput: CreateTaskInput = {
                    text: rt.text,
                    date,
                    notes: rt.notes,
                    tags: rt.tags,
                    rolloverEnabled: rt.rolloverEnabled,
                    startTime,
                    ...(rt.endTime !== null ? { endTime: rt.endTime } : {}),
                    // Link the instance back to its template and record the
                    // occurrence date so TaskRow can show the routine icon
                    // and completion stats can group by template.
                    routineId: rt.id,
                    instanceDate: date,
                };
                created.push(await this.taskRepo.create(taskInput));
            }
        }

        return created;
    }

    /**
     * Adopt an existing task as the first instance of a new routine
     * template (the "Make routine" toggle in the task detail modal).
     *
     * The task itself is never deleted or duplicated: a template is
     * created from its text/notes/tags/rollover, the task is stamped
     * (routineId + instanceDate) as the template's first instance,
     * and the remaining occurrences are generated from the schedule
     * start (the task's date, or today for a Someday task -- which also
     * gets its date set, since an instance must live on a day). A task
     * already linked to a template is rejected with 409: the public
     * task update API can never write these stamp fields, so this is
     * the only promote path.
     */
    async adoptTaskAsRoutine(
        taskId: string,
        input: AdoptTaskAsRoutineInput,
    ): Promise<AdoptTaskAsRoutineResult> {
        const task = await this.taskRepo.findById(taskId);
        if (!task || task.deletedAt !== null) {
            throw new NotFoundError(`Task with ID ${taskId} not found`);
        }
        if (task.routineId !== null) {
            throw new ConflictError(`Task ${taskId} already belongs to a routine`);
        }

        // The schedule starts where the task already lives; a Someday
        // task moves to today (it becomes today's instance).
        const startDate = task.date ?? this.clock.today();

        // Conditional spreads, not direct assignment: with
        // exactOptionalPropertyTypes, `interval: input.interval` would
        // write an explicit undefined into an optional field.
        // Conditional spreads, not direct assignment: with
        // exactOptionalPropertyTypes, an optional input read into a
        // required field must be narrowed through a const first.
        const inputTimes = input.times ?? [];
        const rt = await this.routineRepo.create({
            text: task.text,
            notes: task.notes,
            tags: task.tags,
            frequency: input.frequency,
            startDate,
            rolloverEnabled: task.rolloverEnabled,
            times:
                inputTimes.length > 0
                    ? inputTimes
                    : task.startTime !== null
                      ? [task.startTime]
                      : [],
            endTime: input.endTime ?? null,
            ...(input.monthWeekOrdinal !== undefined
                ? { monthWeekOrdinal: input.monthWeekOrdinal }
                : {}),
            ...(input.interval !== undefined ? { interval: input.interval } : {}),
            ...(input.daysOfWeek !== undefined ? { daysOfWeek: input.daysOfWeek } : {}),
            ...(input.dayOfMonth !== undefined ? { dayOfMonth: input.dayOfMonth } : {}),
            ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
        });

        // Stamp the task as the first instance BEFORE generating, so
        // generateInstances sees its date as taken and never duplicates
        // it. A Someday task gets its date set here as well.
        const stamped = await this.taskRepo.update(taskId, {
            date: startDate,
            routineId: rt.id,
            instanceDate: startDate,
        });
        if (stamped === null) {
            throw new NotFoundError(`Task with ID ${taskId} not found`);
        }

        // Materialize the remaining occurrences through the standard
        // horizon (same window the client's create-and-generate uses; the
        // day list extends further lazily on scroll).
        const tasks = await this.generateInstances(
            rt.id,
            addDays(startDate, 1),
            addDays(startDate, GENERATE_HORIZON_DAYS),
        );

        return { routine: rt, task: stamped, tasks };
    }

    /**
     * Reshape the future (USER-24): delete this template's UNCOMPLETED
     * instances from `fromDate` on and regenerate them on the (just
     * saved) schedule. Completed history is never touched (system rule
     * 9); past uncompleted instances stay -- they are what the user
     * left behind, not what the template now intends.
     *
     * Generation stays idempotent: the deleted date+time pairs no
     * longer exist in the instance set, so the regenerate recreates
     * exactly the new schedule's instances, never doubles.
     */
    async reshapeFutureInstances(id: string, fromDate: string): Promise<ReshapeFutureResult> {
        const rt = await this.routineRepo.findById(id);
        if (!rt) throw new NotFoundError(`Routine with ID ${id} not found`);

        const instances = await this.taskRepo.findByRoutineId(id);
        const removed: Task[] = [];
        for (const instance of instances) {
            if (!instance.completed && (instance.date ?? '') >= fromDate) {
                await this.taskRepo.delete(instance.id);
                removed.push(instance);
            }
        }

        const created = await this.generateInstances(
            id,
            fromDate,
            addDays(fromDate, GENERATE_HORIZON_DAYS),
        );
        return { removed, created };
    }

    /**
     * Generate missing instances for every template within a date range.
     * Used by the client whenever the visible day range extends, so routines
     * materialize in the daily list automatically. Returns only templates
     * that actually created new instances.
     */
    async generateAllInstances(
        startDate: string,
        endDate: string,
    ): Promise<GeneratedForTemplate[]> {
        const templates = await this.routineRepo.findAll();
        const results: GeneratedForTemplate[] = [];

        for (const template of templates) {
            const tasks = await this.generateInstances(template.id, startDate, endDate);
            if (tasks.length > 0) {
                results.push({ routineId: template.id, tasks });
            }
        }

        return results;
    }

    /**
     * Compute, persist, and return streak stats for one template,
     * including the completedDates history the routine heatmap renders.
     *
     * Streaks are measured over the template's materialized instances
     * (what the user has actually seen). Two instances are "adjacent" when
     * the later one is the template's next scheduled occurrence after the
     * earlier one -- a missing day in between breaks the streak. Occurrences
     * after today never affect current or longest streak (completing a
     * future instance early does not extend a streak yet).
     *
     * Recomputing from scratch on every call keeps stats self-healing: any
     * mutation path that forgets to trigger a refresh is corrected on the
     * next read. Concurrent calls for the same template coalesce into one
     * computation, and the result is only persisted when it differs from
     * what is stored -- repeated reads must not rewrite the same row.
     */
    computeStats(id: string): Promise<RoutineStatsWithHistory> {
        const inFlight = this.#inFlight.get(id);
        if (inFlight) return inFlight;
        const computation = this.#computeStats(id).finally(() => {
            this.#inFlight.delete(id);
        });
        this.#inFlight.set(id, computation);
        return computation;
    }

    async #computeStats(id: string): Promise<RoutineStatsWithHistory> {
        const rt = await this.routineRepo.findById(id);
        if (!rt) throw new NotFoundError(`Routine with ID ${id} not found`);

        const instances = await this.taskRepo.findByRoutineId(id);
        const occurrences: Occurrence[] = instances
            .map(t => ({ date: t.instanceDate ?? t.date, completed: t.completed }))
            .filter((o): o is Occurrence & { date: string } => o.date !== null)
            .sort((a, b) => a.date.localeCompare(b.date));

        const today = this.clock.today();
        const past = occurrences.filter(o => o.date <= today);

        // Current streak: walk backward from the most recent occurrence on
        // or before today. An uncompleted latest occurrence means 0.
        let currentStreak = 0;
        let i = past.length - 1;
        while (i >= 0) {
            const current = past[i];
            if (!current?.completed) break;
            currentStreak++;
            const prev = i > 0 ? past[i - 1] : undefined;
            if (!prev?.completed) break;
            if (nextOccurrenceIso(rt, prev.date) !== current.date) break;
            i--;
        }

        // Longest streak: forward scan; a completed run continues only
        // across adjacent occurrences.
        let computedLongest = 0;
        let run = 0;
        let prev: Occurrence | undefined;
        for (const current of past) {
            if (!current.completed) {
                run = 0;
                prev = current;
                continue;
            }
            const adjacent =
                prev?.completed === true && nextOccurrenceIso(rt, prev.date) === current.date;
            run = adjacent ? run + 1 : 1;
            if (run > computedLongest) computedLongest = run;
            prev = current;
        }

        // "Longest streak" is the best ever, not just the best run that
        // still exists -- uncompleting or deleting an instance must never
        // erase the record.
        const existing = await this.routineRepo.findStats(id);
        const longestStreak = Math.max(existing?.longestStreak ?? 0, computedLongest);

        const completed = occurrences.filter(o => o.completed);
        const lastCompleted = completed[completed.length - 1];

        // Heatmap history: completed occurrences inside the trailing
        // window (ROUTINE_HEATMAP_WINDOW_DAYS) -- future completions and
        // anything older than the grid are excluded. Derived on every
        // read, never persisted (upsertStats stores the aggregates only).
        const windowStart = addDays(today, -ROUTINE_HEATMAP_WINDOW_DAYS);
        const completedDates = completed
            .filter(o => o.date >= windowStart && o.date <= today)
            .map(o => o.date);

        const stats: RoutineStatsWithHistory = {
            routineId: id,
            currentStreak,
            longestStreak,
            totalCompletions: completed.length,
            lastCompletedDate: lastCompleted ? lastCompleted.date : null,
            completedDates,
        };

        // Persist the aggregates. The stats row carries no history
        // columns, so the derived completedDates are simply not stored.
        const aggregates: RoutineStats = {
            routineId: stats.routineId,
            currentStreak: stats.currentStreak,
            longestStreak: stats.longestStreak,
            totalCompletions: stats.totalCompletions,
            lastCompletedDate: stats.lastCompletedDate,
        };

        // Persist only when something changed. GET /stats recomputes on
        // every read; a steady state must not rewrite the same row.
        const unchanged =
            existing !== null &&
            existing.currentStreak === stats.currentStreak &&
            existing.longestStreak === stats.longestStreak &&
            existing.totalCompletions === stats.totalCompletions &&
            existing.lastCompletedDate === stats.lastCompletedDate;
        if (!unchanged) {
            await this.routineRepo.upsertStats(aggregates);
        }
        return stats;
    }
}
