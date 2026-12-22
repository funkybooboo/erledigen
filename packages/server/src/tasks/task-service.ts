import type { CreateTaskInput, Logger, Task, UpdateTaskInput } from '@erledigen/shared';
import type { UserPreferencesRepository } from '../preferences/user-preferences-repository';
import type { RecurringTaskService } from '../routines/recurring-task-service';
import type { TaskRepository } from '../tasks/task-repository';

export class TaskService {
    constructor(
        private taskRepo: TaskRepository,
        private readonly preferencesRepository: UserPreferencesRepository,
        private readonly recurringTaskService: RecurringTaskService,
        private readonly logger: Logger,
    ) {}

    /** Refresh habit streak stats for a task's template. Stats failures
     *  must never break the task mutation that triggered them. */
    private refreshStats(recurringTaskId: string | null): void {
        if (!recurringTaskId) return;
        this.recurringTaskService.computeStats(recurringTaskId).catch(error => {
            this.logger.warn('Failed to refresh recurring task stats', { error, recurringTaskId });
        });
    }

    /** Create a task, applying the app-wide rollover default when the
     *  caller did not set a per-task override: the Settings "auto-rollover"
     *  toggle is the default for new tasks, rolloverEnabled stays a
     *  per-task override (set explicitly in the task detail modal). */
    async createTask(input: CreateTaskInput): Promise<Task> {
        const effective: CreateTaskInput =
            input.rolloverEnabled === undefined
                ? {
                      ...input,
                      rolloverEnabled: (await this.preferencesRepository.get()).rolloverEnabled,
                  }
                : input;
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
        let tasks: Task[];
        if (query.someday) {
            tasks = await this.taskRepo.findSomeday();
        } else if (query.somedayListId) {
            tasks = await this.taskRepo.findBySomedayList(query.somedayListId);
        } else if (query.tag) {
            tasks = await this.taskRepo.findByTags([query.tag]);
        } else if (query.date) {
            tasks = await this.taskRepo.findByDate(query.date);
        } else {
            tasks = await this.taskRepo.findAll();
        }

        if (query.completed !== undefined) {
            tasks = tasks.filter(t => t.completed === query.completed);
        }

        if (query.includeDeleted) {
            const deleted = await this.taskRepo.findDeleted();
            tasks = [...tasks, ...deleted];
        }

        return tasks;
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

        this.refreshStats(task.recurringTaskId);

        return task;
    }

    /** Soft-delete a task. The template link is captured before the
     *  instance disappears from the active set (deleted instances no
     *  longer count for streaks). */
    async deleteTask(id: string): Promise<boolean> {
        const existing = await this.taskRepo.findById(id);
        const deleted = await this.taskRepo.delete(id);
        if (deleted) this.refreshStats(existing?.recurringTaskId ?? null);
        return deleted;
    }

    /** Restore a soft-deleted task; streak stats refresh because restored
     *  instances count again. */
    async restoreTask(id: string): Promise<Task | null> {
        const task = await this.taskRepo.restore(id);
        if (task) this.refreshStats(task.recurringTaskId);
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
        const affected = [
            ...new Set(trashed.flatMap(t => (t.recurringTaskId ? [t.recurringTaskId] : []))),
        ];
        const purged = await this.taskRepo.purgeDeleted();
        for (const recurringTaskId of affected) {
            this.refreshStats(recurringTaskId);
        }
        return purged;
    }
}
