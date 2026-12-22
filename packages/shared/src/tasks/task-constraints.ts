/**
 * Task domain constraints and defaults: the text ceiling, the
 * create defaults, and the trash retention window.
 */

/**
 * Validation constraints
 */
export const TASK_CONSTRAINTS = {
    MAX_TEXT_LENGTH: 500,
    MIN_TEXT_LENGTH: 1,
} as const;

export const TASK_DEFAULTS = {
    rolloverEnabled: false,
    tags: [] as string[],
} as const;

export const PURGE_RETENTION_DAYS = 7;
