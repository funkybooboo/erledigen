/**
 * The API route contract (shared by both sides): the paths, the
 * id-pattern helpers, and the wire constants. The server registers
 * these; the client calls them; route-parity.test.ts guards that the
 * OpenAPI document covers every registered one.
 */

/**
 * API routes
 */
export const API_ROUTES = {
    // Health & metrics
    HEALTH: '/api/health',
    METRICS: '/api/metrics',
    /** Orchestrator probes (ADR-018): liveness is the process, readiness
     *  is the dependencies -- deliberately separate from the rich
     *  human-oriented /api/health. */
    HEALTHZ: '/healthz',
    READYZ: '/readyz',

    // Tasks
    TASKS: '/api/tasks',
    TASK_BY_ID: (id: string) => `/api/tasks/${id}`,
    TASK_RESTORE: (id: string) => `/api/tasks/${id}/restore`,
    TASK_TRASH: '/api/tasks/trash',
    TASK_PURGE: '/api/tasks/purge',

    // Someday tabs + lists (v0.16.0, USER-16 -- tabs hold lists)
    SOMEDAY_TABS: '/api/someday-tabs',
    SOMEDAY_TAB_BY_ID: (id: string) => `/api/someday-tabs/${id}`,
    SOMEDAY_LISTS: '/api/someday-lists',
    SOMEDAY_LIST_BY_ID: (id: string) => `/api/someday-lists/${id}`,

    // Holidays (v0.9.0)
    HOLIDAYS: '/api/holidays',
    HOLIDAY_BY_ID: (id: string) => `/api/holidays/${id}`,
    HOLIDAY_IMPORT: '/api/holidays/import',

    // Day notes (one per date, upsert-by-date)
    DAY_NOTES: '/api/day-notes',
    DAY_NOTE_BY_DATE: (date: string) => `/api/day-notes/${date}`,

    // Projects
    PROJECTS: '/api/projects',
    PROJECT_BY_ID: (id: string) => `/api/projects/${id}`,

    // Recurring tasks
    RECURRING_TASKS: '/api/recurring-tasks',
    RECURRING_TASKS_ADOPT: '/api/recurring-tasks/adopt',
    RECURRING_TASK_BY_ID: (id: string) => `/api/recurring-tasks/${id}`,
    RECURRING_TASK_GENERATE: (id: string) => `/api/recurring-tasks/${id}/generate`,
    RECURRING_TASKS_GENERATE_ALL: '/api/recurring-tasks/generate-all',
    RECURRING_TASK_STATS: (id: string) => `/api/recurring-tasks/${id}/stats`,

    // Tags
    TAGS: '/api/tags',
    TAG_INFO: '/api/tags/info',
    TAG_RENAME: '/api/tags/rename',
    TAG_MERGE: '/api/tags/merge',
    TAG_DELETE: '/api/tags/delete',

    // User preferences
    USER_PREFERENCES: '/api/preferences',

    // Export/import (ADR-008, ADR-009)
    EXPORT: '/api/export',
    IMPORT: '/api/import',

    // OpenAPI
    OPENAPI_YAML: '/openapi.yaml',
    OPENAPI_JSON: '/openapi.json',

    // Route patterns (for server-side path param extraction)
    TASK_ROUTE_PATTERN: '/api/tasks/:id',
    TASK_RESTORE_PATTERN: '/api/tasks/:id/restore',
    PROJECT_ROUTE_PATTERN: '/api/projects/:id',
    RECURRING_TASK_ROUTE_PATTERN: '/api/recurring-tasks/:id',
    RECURRING_TASKS_ADOPT_PATTERN: '/api/recurring-tasks/adopt',
    RECURRING_TASK_GENERATE_PATTERN: '/api/recurring-tasks/:id/generate',
    RECURRING_TASK_GENERATE_ALL_PATTERN: '/api/recurring-tasks/generate-all',
    RECURRING_TASK_STATS_PATTERN: '/api/recurring-tasks/:id/stats',
    SOMEDAY_TAB_ROUTE_PATTERN: '/api/someday-tabs/:id',
    SOMEDAY_LIST_ROUTE_PATTERN: '/api/someday-lists/:id',
    HOLIDAY_ROUTE_PATTERN: '/api/holidays/:id',
    DAY_NOTE_ROUTE_PATTERN: '/api/day-notes/:date',
} as const;

/** Matches the compose stacks' default (600) so bare `bun src/index.ts`
 *  runs behave like containerized ones; override with RATE_LIMIT_RPM. */
export const DEFAULT_RATE_LIMIT_RPM = 600;

export const CONTENT_TYPE_TEXT = 'text/plain; charset=utf-8';
