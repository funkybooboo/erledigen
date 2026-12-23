import type { CreateTaskInput, Logger, Task, TaskFilter, UpdateTaskInput } from '@erledigen/shared';
import type { UserPreferencesRepository } from '../preferences/user-preferences-repository';
import type { RoutineService } from '../routines/routine-service';
import type { TaskRepository } from '../tasks/task-repository';

export class TaskService {
    constructor(
        private taskRepo: TaskRepository,
        private readonly preferencesRepository: UserPreferencesRepository,
        private readonly routineService: RoutineService,
        private readonly logger: Logger,
    ) {}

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

        // Arrival placement, once (USER-26, ADR-013): a dated, timed
        // task slots in BY TIME among its day's timed positioned rows.
        // Everything else sinks (position stays null = the bottom).
        // Existing rows never move: the renumber preserves their
        // displayed order exactly -- only the dense indices are
        // rewritten around the slot.
        if (effective.date != null && effective.startTime != null && effective.parentId == null) {
            const dayTasks = await this.taskRepo.find({ date: effective.date });
            const placed = dayTasks
                .filter(t => t.parentId === null && t.position !== null)
                .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

            // The slot: before the first positioned TIMED row whose
            // time is later; untimed and unplaced rows never anchor it.
            let slot = placed.length;
            for (let i = 0; i < placed.length; i++) {
                const row = placed[i];
                if (
                    row !== undefined &&
                    row.startTime !== null &&
                    (row.startTime ?? '') > effective.startTime
                ) {
                    slot = i;
                    break;
                }
            }

            if (slot < placed.length) {
                // Renumber the day around the slot, preserving the
                // displayed order of every existing row (automation
                // places ARRIVALS; handwriting stays put).
                for (let i = 0; i < placed.length; i++) {
                    const row = placed[i];
                    if (row === undefined) continue;
                    const target = i < slot ? i : i + 1;
                    if (row.position !== target) {
                        await this.taskRepo.update(row.id, { position: target });
                    }
                }
                effective = { ...effective, position: slot };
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
