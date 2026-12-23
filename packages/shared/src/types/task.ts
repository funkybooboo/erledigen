/**
 * Core Task type -- the primary entity in Erledigen
 */
export interface Task {
    id: string;
    text: string;
    notes: string | null;
    completed: boolean;
    date: string | null;
    createdAt: string;
    updatedAt: string;
    tags: string[];
    parentId: string | null;
    rolloverEnabled: boolean;
    somedayListId: string | null;
    position: number | null;
    state: 'ready' | 'scheduled' | 'done' | null;
    routineId: string | null;
    instanceDate: string | null;
    originalScheduledDate: string | null;
    daysLate: number;
    dependsOn: string | null;
    startTime: string | null;
    endTime: string | null;
    reminder: { time: string; channels: ('push' | 'email')[] } | null;
    deletedAt: string | null;
}

/** The task selector vocabulary -- the repository's one generic
 *  query (the rule-encoding finders stay named: rollover candidates,
 *  instances-by-template, children). Absent fields select nothing.
 *  Result: active tasks (plus the trash when includeDeleted), ordered
 *  date nulls-last, then date, then createdAt. */
export interface TaskFilter {
    /** Exact date (yyyy-MM-dd). */
    date?: string;
    /** Tasks carrying ANY of these tags. */
    tags?: string[];
    /** Tasks parked under this Someday list. */
    somedayListId?: string;
    /** Only tasks with date === null (the parked). */
    someday?: boolean;
    /** Completion state. */
    completed?: boolean;
    /** Append soft-deleted rows (the trash). */
    includeDeleted?: boolean;
}

/**
 * Input for creating a new task.
 *
 * `routineId` and `instanceDate` are server-managed but can be set by
 * server-internal callers (e.g. RoutineService) to link a task to its
 * routine template. They are NOT exposed on the public Zod
 * `CreateTaskSchema`, so `POST /api/tasks` clients can't inject them; the
 * route parses through Zod first, which strips unknown keys.
 *
 * The remaining server-managed fields (id, completed, createdAt, updatedAt,
 * originalScheduledDate, daysLate) are always set by the repository.
 */
export type CreateTaskInput = {
    /** Place the new task directly after this task (USER-27: the
     *  in-day section's own inline add). Arrival placement, once;
     *  existing rows keep their displayed order. */
    afterTaskId?: string;
    text: string;
    date: string | null;
    notes?: string | null;
    tags?: string[];
    parentId?: string | null;
    somedayListId?: string | null;
    rolloverEnabled?: boolean;
    position?: number | null;
    state?: 'ready' | 'scheduled' | 'done' | null;
    startTime?: string | null;
    endTime?: string | null;
    reminder?: { time: string; channels: ('push' | 'email')[] } | null;
    /** Links this task to its routine template (server-internal only). */
    routineId?: string | null;
    /** The date this recurrence was scheduled for (server-internal only). */
    instanceDate?: string | null;
    /** Create in a completed state (server-internal only -- additive
     *  imports carry completion state from the source app; the public
     *  CreateTaskSchema strips it, so POST /api/tasks cannot set it). */
    completed?: boolean;
};

/**
 * Input for updating an existing task.
 * Server-managed fields and immutable fields are excluded.
 */
export type UpdateTaskInput = Partial<{
    text: string;
    notes: string | null;
    completed: boolean;
    date: string | null;
    tags: string[];
    parentId: string | null;
    somedayListId: string | null;
    rolloverEnabled: boolean;
    position: number | null;
    state: 'ready' | 'scheduled' | 'done' | null;
    startTime: string | null;
    endTime: string | null;
    reminder: { time: string; channels: ('push' | 'email')[] } | null;
    /** Links this task to its routine template (server-internal only --
     *  the adopt endpoint stamps an existing task as a template's first
     *  instance; the public UpdateTaskSchema strips these). */
    routineId?: string | null;
    /** The date this recurrence was scheduled for (server-internal only). */
    instanceDate?: string | null;
}>;

/**
 * Returns true if the value is a valid "HH:MM" time string, or null (all-day).
 */
export function isValidTimeString(t: string | null): boolean {
    if (t === null) return true;
    if (!/^\d{2}:\d{2}$/.test(t)) return false;
    const [hourStr, minStr] = t.split(':');
    const hours = Number(hourStr);
    const minutes = Number(minStr);
    return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59;
}

/**
 * Returns true if the time range is valid.
 * Either value being null means no constraint (all-day or open-ended).
 * When both are present, endTime must be >= startTime.
 */
export function isValidTimeRange(start: string | null, end: string | null): boolean {
    if (start === null || end === null) return true;
    return end >= start;
}
