import type { ActiveFilters, Task } from '@erledigen/shared';

/**
 * Apply the active filters to a task list. Completed tasks are NEVER hidden -- they
 * stay visible (just struck-through) so the day's full state is always on
 * screen. Incomplete past-day tasks roll over to the next day via
 * auto-rollover, so there's no overdue state to hide either.
 *
 * The date-range bounds hide scheduled tasks whose date falls outside
 * [dateFrom, dateTo] (inclusive). Date-less tasks (the Someday panel) are
 * exempt -- a range narrows the day rail, it does not empty the Someday
 * panel.
 */
export function applyFilters(tasks: Task[], filters: ActiveFilters): Task[] {
    let out = tasks;
    if (filters.tags.length > 0) {
        out = out.filter(t => filters.tags.some(tag => t.tags.includes(tag)));
    }
    if (filters.dateFrom !== null || filters.dateTo !== null) {
        out = out.filter(t => {
            if (t.date === null) return true;
            if (filters.dateFrom !== null && t.date < filters.dateFrom) return false;
            if (filters.dateTo !== null && t.date > filters.dateTo) return false;
            return true;
        });
    }
    return out;
}
