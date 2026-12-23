import type { Task } from './task';

/**
 * How often a routine task repeats
 */
export type RoutineFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

/**
 * Routine -- a template that generates task instances on a schedule
 */
export interface Routine {
    id: string;
    text: string;
    notes: string | null;
    tags: string[];
    frequency: RoutineFrequency;
    interval: number;
    /** Which weekdays (0-6, 0 = Sunday) the schedule lands on.
     *  Generalizes single-day scheduling and covers "every weekday"
     *  ([1..5]) and "every weekend" ([0, 6]). null = any day. */
    daysOfWeek: number[] | null;
    dayOfMonth: number | null;
    startDate: string;
    endDate: string | null;
    rolloverEnabled: boolean;
    /** Times of day (24h "HH:MM") instances land at, in the order
     *  typed; empty = untimed. Multiple times generate ONE INSTANCE
     *  PER TIME per day (USER-21). Bounded by ROUTINE_MAX_TIMES. */
    times: string[];
    /** When set, every timed instance runs to this end (24h "HH:MM") --
     *  the "at 4 to 5pm" range. Only meaningful alongside times. */
    endTime: string | null;
    /** The monthly ordinal-weekday rule ("first friday of the month",
     *  USER-21): with frequency 'monthly' and a single-entry
     *  daysOfWeek, occurrences are that weekday of the ordinal week
     *  of each month. null = the calendar-day rules. */
    monthWeekOrdinal: MonthWeekOrdinal | null;
    /** The card order in the Routines modal (USER-23); server-assigned
     *  at create, rewritten by reorder. */
    position: number;
    /** Paused (USER-23): generation stops; existing instances stay
     *  real tasks. */
    paused: boolean;
    createdAt: string;
    updatedAt: string;
}

/** The ordinal week of a monthly weekday rule (USER-21). */
export type MonthWeekOrdinal = 'first' | 'second' | 'third' | 'fourth' | 'last';

/** The MonthWeekOrdinal vocabulary, one home for every edge. */
export const MONTH_WEEK_ORDINAL_VALUES = [
    'first',
    'second',
    'third',
    'fourth',
    'last',
] as const satisfies readonly MonthWeekOrdinal[];

/** Type guard: is this a valid MonthWeekOrdinal? (DB rows, imports.) */
export function isMonthWeekOrdinal(value: unknown): value is MonthWeekOrdinal {
    return (
        typeof value === 'string' &&
        (MONTH_WEEK_ORDINAL_VALUES as readonly string[]).includes(value)
    );
}

/**
 * Streak and completion stats for a routine task (the persisted
 * aggregates). The service's stats endpoint returns
 * RoutineStatsWithHistory, which layers the heatmap's per-day
 * completion data on top of these.
 */
export interface RoutineStats {
    routineId: string;
    currentStreak: number;
    longestStreak: number;
    totalCompletions: number;
    lastCompletedDate: string | null;
}

/**
 * Stats plus the completion history the routine heatmap renders.
 * completedDates is derived from the template's instances on every
 * read (like the streaks) and is NOT persisted -- only the four
 * aggregates above are stored.
 */
export interface RoutineStatsWithHistory extends RoutineStats {
    /** ISO dates of completed occurrences within the heatmap window,
     *  ascending. At most one entry per occurrence date. */
    completedDates: string[];
}

/**
 * Input for creating a routine task template
 */
export type CreateRoutineInput = {
    text: string;
    frequency: RoutineFrequency;
    startDate: string;
    notes?: string | null;
    tags?: string[];
    interval?: number;
    daysOfWeek?: number[] | null;
    dayOfMonth?: number | null;
    endDate?: string | null;
    rolloverEnabled?: boolean;
    times?: string[];
    endTime?: string | null;
    monthWeekOrdinal?: MonthWeekOrdinal | null;
};

/**
 * Input for adopting an existing task as the first instance of a new
 * routine template (POST /api/routines/adopt). The template's
 * text/notes/tags/rollover come from the task; startDate is derived
 * server-side from the task's date (today for a Someday task). Only the
 * schedule itself is caller-supplied.
 */
export type AdoptTaskAsRoutineInput = {
    taskId: string;
    frequency: RoutineFrequency;
    interval?: number;
    daysOfWeek?: number[] | null;
    dayOfMonth?: number | null;
    endDate?: string | null;
    times?: string[];
    endTime?: string | null;
    monthWeekOrdinal?: MonthWeekOrdinal | null;
};

/** The reshape result (USER-24): what left, what regenerated. */
export interface ReshapeFutureResult {
    /** The uncompleted future instances deleted (completed history is
     *  never in this list -- system rule 9). */
    removed: Task[];
    /** The instances regenerated on the new schedule. */
    created: Task[];
}

/** Result of adopting a task as routine: the new template, the adopted
 *  task stamped as the template's first instance, and the additionally
 *  generated instances (the adopted date itself is never re-generated). */
export interface AdoptTaskAsRoutineResult {
    routine: Routine;
    task: Task;
    tasks: Task[];
}

/**
 * Input for updating a routine task template
 */
export type UpdateRoutineInput = Partial<Omit<Routine, 'id' | 'createdAt' | 'updatedAt'>>;
