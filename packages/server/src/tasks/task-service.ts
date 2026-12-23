import type {
    CreateTaskInput,
    Logger,
    Task,
    TaskFilter,
    UpdateTaskInput,
    WsServerEventMap,
} from '@erledigen/shared';
import type { EventBus } from '../platform/events/event-bus';
import type { UserPreferencesRepository } from '../preferences/user-preferences-repository';
import type { RoutineService } from '../routines/routine-service';
import type { TaskRepository } from '../tasks/task-repository';

export class TaskService {
    constructor(
        private taskRepo: TaskRepository,
        private readonly preferencesRepository: UserPreferencesRepository,
        private readonly routineService: RoutineService,
        private readonly logger: Logger,
        /** Null in unit tests; the container wires the real bus. */
        private readonly eventBus: EventBus<WsServerEventMap> | null = null,
    ) {}

    /** A renumbered row is NEWS to every open view, the origin's
     *  included: placement rewrites dense positions server-side, and
     *  without the broadcast every client would keep stale indices
     *  until a refetch (the USER-27 e2e caught exactly that). */
    private announceRenumbered(task: Task): void {
        this.eventBus?.publish('task:updated', { task });
    }

    /** Refresh routine streak stats for a task's template. Stats failures
     *  must never break the task mutation that triggered them. */
    private refreshStats(routineId: string | null): void {
        if (!routineId) return;
        this.routineService.computeStats(routineId).catch(error => {
            this.logger.warn('Failed to refresh routine task stats', { error, routineId });
        });
    }

    /** Create a task, applying the app-wide rollover default when the
     *  caller did not set a per-task override: the Settings "auto-rollover"
     *  toggle is the default for new tasks, rolloverEnabled stays a
     *  per-task override (set explicitly in the task detail modal). */
    async createTask(input: CreateTaskInput): Promise<Task> {
        let effective: CreateTaskInput =
            input.rolloverEnabled === undefined
                ? {
                      ...input,
                      rolloverEnabled: (await this.preferencesRepository.get()).rolloverEnabled,
                  }
                : input;

        // Arrival placement, once (USER-26, ADR-013; the section add
        // rides it, USER-27). An explicit anchor wins: afterTaskId
        // lands the arrival directly after that row. A dated, timed
        // task slots BY TIME among its day's timed rows. Everything
        // else sinks (position stays null = the very bottom). Existing
        // rows never move: every renumber preserves the day's
        // displayed sequence exactly (the same dense renumber the drag
        // machinery performs); only the indices are rewritten around
        // the slot.
        if (effective.parentId == null && effective.afterTaskId !== undefined) {
            // The section add (USER-27): place directly after the named
            // row, on the anchor's own day when the caller did not name
            // one. An unknown anchor sinks the arrival instead of
            // failing it -- the add's meaning survives a deleted row.
            const anchor = await this.taskRepo.findById(effective.afterTaskId);
            if (anchor !== null && anchor.parentId === null && anchor.date !== null) {
                if (effective.date == null) effective.date = anchor.date;
                const rows = (await this.taskRepo.find({ date: anchor.date }))
                    .filter(t => t.parentId === null)
                    .sort(
                        (a, b) =>
                            (a.position ?? Number.POSITIVE_INFINITY) -
                                (b.position ?? Number.POSITIVE_INFINITY) ||
                            a.createdAt.localeCompare(b.createdAt),
                    );
                const anchorIndex = rows.findIndex(t => t.id === anchor.id);
                if (anchorIndex !== -1) {
                    for (let i = 0; i < rows.length; i++) {
                        const row = rows[i];
                        if (row === undefined) continue;
                        const target = i <= anchorIndex ? i : i + 1;
                        if (row.position !== target) {
                            const updated = await this.taskRepo.update(row.id, {
                                position: target,
                            });
                            if (updated !== null) this.announceRenumbered(updated);
                        }
                    }
                    effective = { ...effective, position: anchorIndex + 1 };
                }
            }
        }

        if (
            effective.afterTaskId === undefined &&
            effective.date != null &&
            effective.startTime != null &&
            effective.parentId == null
        ) {
            const dayTasks = await this.taskRepo.find({ date: effective.date });
            // The day in display order: position first (null sinks),
            // createdAt settling ties -- exactly what the day list
            // renders.
            const rows = dayTasks
                .filter(t => t.parentId === null)
                .sort(
                    (a, b) =>
                        (a.position ?? Number.POSITIVE_INFINITY) -
                            (b.position ?? Number.POSITIVE_INFINITY) ||
                        a.createdAt.localeCompare(b.createdAt),
                );

            // The anchor: the first TIMED row whose time is later than
            // the arrival's. Untimed rows never anchor -- an arrival
            // never jumps over work without a clock.
            let anchor = -1;
            for (let i = 0; i < rows.length; i++) {
                const row = rows[i];
                if (
                    row !== undefined &&
                    row.startTime !== null &&
                    (row.startTime ?? '') > effective.startTime
                ) {
                    anchor = i;
                    break;
                }
            }

            if (anchor !== -1) {
                // Renumber the day around the slot, preserving the
                // displayed order of every existing row (automation
                // places ARRIVALS; handwriting stays put) -- and
                // announcing each rewrite to every open view.
                for (let i = 0; i < anchor; i++) {
                    const row = rows[i];
                    if (row === undefined) continue;
                    if (row.position !== i) {
                        const updated = await this.taskRepo.update(row.id, { position: i });
                        if (updated !== null) this.announceRenumbered(updated);
                    }
                }
                for (let i = anchor; i < rows.length; i++) {
                    const row = rows[i];
                    if (row === undefined) continue;
                    if (row.position !== i + 1) {
                        const updated = await this.taskRepo.update(row.id, {
                            position: i + 1,
                        });
                        if (updated !== null) this.announceRenumbered(updated);
                    }
                }
                effective = { ...effective, position: anchor };
            }
        }

        return this.taskRepo.create(effective);
    }

    async getTask(id: string): Promise<Task | null> {
        return this.taskRepo.findById(id);
    }

    async listTasks(query: {
        date?: string | undefined;
        tag?: string | undefined;
        completed?: boolean | undefined;
        somedayListId?: string | undefined;
        someday?: string | undefined;
        includeDeleted?: boolean | undefined;
    }): Promise<Task[]> {
        // The selector precedence (someday > list > tag > date > all)
        // mirrors the pre-filter contract: exactly one selector applies.
        const selector: TaskFilter = query.someday
            ? { someday: true }
            : query.somedayListId
              ? { somedayListId: query.somedayListId }
              : query.tag
                ? { tags: [query.tag] }
                : query.date
                  ? { date: query.date }
                  : {};
        return this.taskRepo.find({
            ...selector,
            ...(query.completed !== undefined ? { completed: query.completed } : {}),
            ...(query.includeDeleted ? { includeDeleted: true } : {}),
        });
    }

    /** Update a task; when the last child completes, complete the parent.
     *  (This is the general PUT /api/tasks/:id path -- the parent roll-up
     *  is its only completion-specific behavior.) */
    async updateTask(id: string, input: UpdateTaskInput): Promise<Task | null> {
        const task = await this.taskRepo.update(id, input);
        if (!task) return null;

        if (input.completed === true && task.parentId !== null) {
            const siblings = await this.taskRepo.findChildren(task.parentId);
            if (siblings.length > 0 && siblings.every(s => s.completed)) {
                await this.taskRepo.update(task.parentId, { completed: true });
            }
        }

        this.refreshStats(task.routineId);

        return task;
    }

    /** Soft-delete a task. The template link is captured before the
     *  instance disappears from the active set (deleted instances no
     *  longer count for streaks). */
    async deleteTask(id: string): Promise<boolean> {
        const existing = await this.taskRepo.findById(id);
        const deleted = await this.taskRepo.delete(id);
        if (deleted) this.refreshStats(existing?.routineId ?? null);
        return deleted;
    }

    /** Restore a soft-deleted task; streak stats refresh because restored
     *  instances count again. */
    async restoreTask(id: string): Promise<Task | null> {
        const task = await this.taskRepo.restore(id);
        if (task) this.refreshStats(task.routineId);
        return task;
    }

    async getTrash(): Promise<Task[]> {
        return this.taskRepo.findDeleted();
    }

    /** Purge the trash. Affected templates are collected BEFORE the purge
     *  empties it -- purged instances no longer count for streaks, so
     *  their stats must refresh, same as the single-delete path. */
    async purge(): Promise<number> {
        const trashed = await this.taskRepo.findDeleted();
        const affected = [...new Set(trashed.flatMap(t => (t.routineId ? [t.routineId] : [])))];
        const purged = await this.taskRepo.purgeDeleted();
        for (const routineId of affected) {
            this.refreshStats(routineId);
        }
        return purged;
    }
}
