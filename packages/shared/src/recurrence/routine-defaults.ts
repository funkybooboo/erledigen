/**
 * Routine-task (routine) domain constants: create defaults, the
 * heatmap geometry, and the shared materialization horizon both
 * sides must agree on (client create-and-generate, server adopt).
 */

export const ROUTINE_DEFAULTS = {
    rolloverEnabled: true,
    interval: 1,
    paused: false,
    tags: [] as string[],
} as const;

/** Routine heatmap (GitHub-style year grid) geometry. The window is
 *  53 weeks: the widest grid a calendar year can render (a year
 *  spanning 53 Sundays), so the server's completedDates window
 *  always covers every cell the client draws. */
export const ROUTINE_HEATMAP_WEEKS = 53;
export const ROUTINE_HEATMAP_WINDOW_DAYS = ROUTINE_HEATMAP_WEEKS * 7;

/** How far ahead of the anchor date routine instances materialize when a
 *  template is created or adopted: one constant for both sides -- the
 *  client's create-and-generate path and the server's adopt path must
 *  materialize exactly the same window or the two paths diverge. The
 *  day list extends beyond this lazily on scroll. */
export const GENERATE_HORIZON_DAYS = 90;
