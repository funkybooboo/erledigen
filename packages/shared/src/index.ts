/**
 * @erledigen/shared
 *
 * Shared types, domain logic, and platform interfaces for the app
 */

// Constants (each homed with its domain -- the drawer is dissolved)
export {
    API_ROUTES,
    CONTENT_TYPE_TEXT,
    DEFAULT_RATE_LIMIT_RPM,
} from './api/api-routes';
export {
    MONTH_ABBREVIATIONS,
    MONTH_NAMES,
    WEEKDAY_ABBREVIATIONS,
    WEEKDAY_NAMES,
} from './dates/calendar-names';
// Domain -- dates
export {
    addDays,
    addMonths,
    dateRangeKeys,
    daysBetween,
    monthKeyOf,
    monthRangeKeys,
    splitKey,
    weekdayOf,
} from './dates/date-keys';
export type { ParsedDatePhrase } from './dates/parse-date-phrase';
export { extractDatePhrase, resolveDatePhrase } from './dates/parse-date-phrase';
// Errors
export type { AppErrorJson } from './errors/app-error';
export {
    AppError,
    BadRequestError,
    ConflictError,
    createNotFoundError,
    ForbiddenError,
    NotFoundError,
    UnauthorizedError,
    ValidationError,
} from './errors/app-error';
// Domain -- markdown (ADR-015)
export { renderInlineMarkdown, renderMarkdown } from './markdown/markdown';
// Platform -- clock
export type { Clock } from './platform/clock/clock';
export { NativeClock } from './platform/clock/native-clock';
export { BaseConfigSource } from './platform/config/base-config-source';
// Platform -- config
export type { ConfigSource } from './platform/config/config-source';
export { ConfigError } from './platform/config/config-source';
export { FetchHttpClient } from './platform/http/fetch-http-client';
// Platform -- http
export type { HttpClient, RequestOptions } from './platform/http/http-client';
export { HttpClientError } from './platform/http/http-client';
// Platform -- io
export {
    ConsoleLogger,
    type LogFormat,
    type LoggerDestination,
} from './platform/logging/console-logger';
// Platform -- logging
export type { LogContext, Logger } from './platform/logging/logger';
export { LogLevel } from './platform/logging/logger';
export { RequestLogger } from './platform/logging/request-logger';
export {
    DB_SIZE_BYTES,
    HTTP_REQUEST_DURATION_SECONDS,
    HTTP_REQUESTS_ACTIVE,
    HTTP_REQUESTS_TOTAL,
    JOB_DURATION_SECONDS,
    JOBS_PENDING,
    JOBS_RUNNING,
    JOBS_TOTAL,
    TASKS_TOTAL,
    UPTIME_SECONDS,
    WS_CONNECTIONS_ACTIVE,
} from './platform/metrics/metric-names';
// Platform -- metrics
export type { Metrics } from './platform/metrics/metrics';
export { NullMetrics } from './platform/metrics/null-metrics';
export { PrometheusMetrics } from './platform/metrics/prometheus-metrics';
export { JsonTranslator } from './platform/translator/json-translator';
// i18n
export { textDirection } from './platform/translator/locale-direction';
// Platform -- translator
export type {
    I18nParams,
    LocaleMessages,
    PluralCategory,
    Translator,
} from './platform/translator/translator';
// Domain -- projections
export { groupTasksByDate, SOMEDAY_KEY } from './projections/group-tasks-by-date';
export type {
    DistributionAssignment,
    DistributionOptions,
} from './projections/project-distribution';
export {
    distributionWindowStart,
    planProjectDistribution,
} from './projections/project-distribution';
// Domain -- recurrence
export type { RecurrencePhrases } from './recurrence/format-frequency';
export { describeRecurrence, ENGLISH_RECURRENCE_PHRASES } from './recurrence/format-frequency';
export type { ParsedRecurrence, RecurrenceSchedule } from './recurrence/parse-recurrence';
export { parseRecurrence, ROUTINE_MAX_TIMES } from './recurrence/parse-recurrence';
export {
    GENERATE_HORIZON_DAYS,
    ROUTINE_DEFAULTS,
    ROUTINE_HEATMAP_WEEKS,
    ROUTINE_HEATMAP_WINDOW_DAYS,
} from './recurrence/routine-defaults';
export { generateOccurrences, nextOccurrenceIso } from './recurrence/routine-utils';
export { canonicalSchedulePhrase } from './recurrence/schedule-phrase';
// Domain -- tags
export { formatTags } from './tags/format-tags';
export { hasDeadlineTag } from './tags/has-deadline-tag';
export type { ExtractedInlineTags } from './tags/parse-tags';
export { extractInlineTags, parseTags } from './tags/parse-tags';
export { slugify } from './tags/slugify';
export { getTagsByKind, leastUsedTagColor } from './tags/tag-kinds';
export {
    DEFAULT_TAG_KIND_MAP,
    DEFAULT_TAG_KINDS,
    PRIORITY_TAGS,
    TAG_COLORS,
} from './tags/tag-palette';
export { PURGE_RETENTION_DAYS, TASK_CONSTRAINTS, TASK_DEFAULTS } from './tasks/task-constraints';
export {
    type CsvColumn,
    CsvExporter,
    DEFAULT_CSV_COLUMNS,
} from './transfer/export/csv-exporter';
// Transfer -- export / import
export type { Exporter } from './transfer/export/exporter';
export { IcalExporter } from './transfer/export/ical-exporter';
export { JsonExporter } from './transfer/export/json-exporter';
export { MarkdownExporter } from './transfer/export/markdown-exporter';
export { autoDetectCsvMapping, CsvImporter } from './transfer/import/csv-importer';
export { IcalImporter } from './transfer/import/ical-importer';
// Thrown across the package boundary by every import adapter on an
// unusable source document (HolidayService's .ics import included).
export { ImportValidationError } from './transfer/import/import-validation-error';
export type { Importer } from './transfer/import/importer';
export { JsonRestoreImporter } from './transfer/import/json-restore-importer';
export { ThingsJsonImporter } from './transfer/import/things-json-importer';
export { TodoistCsvImporter } from './transfer/import/todoist-csv-importer';
export type { ApiResponse, ErrorResponseBody } from './types/api';
// Types
export type {
    DayNote,
    DayNoteUpsertResult,
    UpsertDayNoteInput,
} from './types/day-note';
// Types - export/import contract (ADR-008, ADR-009)
export type { ExportFormat, ExportSnapshot } from './types/export';
export { EXPORT_FORMAT_META, EXPORT_FORMATS } from './types/export';
export type { CreateHolidayInput, Holiday, UpdateHolidayInput } from './types/holiday';
export type {
    CsvColumnMapping,
    CsvImportField,
    ImportedTask,
    ImportFormat,
    ImportIssue,
    ImportResult,
    ParsedTasks,
} from './types/import';
export { CSV_IMPORT_FIELDS, IMPORT_FORMAT_META, IMPORT_FORMATS } from './types/import';
export type { CreateProjectInput, Project, UpdateProjectInput } from './types/project';
export type {
    AdoptTaskAsRoutineInput,
    AdoptTaskAsRoutineResult,
    CreateRoutineInput,
    MonthWeekOrdinal,
    ReshapeFutureResult,
    Routine,
    RoutineFrequency,
    RoutineStats,
    RoutineStatsWithHistory,
    UpdateRoutineInput,
} from './types/routine';
export {
    isMonthWeekOrdinal,
    MONTH_WEEK_ORDINAL_VALUES,
} from './types/routine';
export type {
    CreateSomedayListInput,
    SomedayList,
    UpdateSomedayListInput,
} from './types/someday-list';
export { DEFAULT_SOMEDAY_LIST_ID } from './types/someday-list';
export type {
    CreateSomedayTabInput,
    SomedayTab,
    UpdateSomedayTabInput,
} from './types/someday-tab';
export { DEFAULT_SOMEDAY_TAB_ID } from './types/someday-tab';
export type { CreateTaskInput, Task, TaskFilter, UpdateTaskInput } from './types/task';
export {
    isValidTimeRange,
    isValidTimeString,
} from './types/task';
export type {
    AccentSchemeId,
    ActiveFilters,
    CompletionAnimation,
    DeleteConfirmationType,
    FontSize,
    RolloverTriggerTime,
    RowDensity,
    TagColorId,
    TagKind,
    TagKindBehavior,
    ThemeType,
    TimeFormatType,
    UpdateUserPreferencesInput,
    UserPreferences,
} from './types/user-preferences';
export {
    ACCENT_SCHEMES,
    isAccent,
    isCompletionAnimation,
    isDeleteConfirmation,
    isFontSize,
    isRolloverTrigger,
    isRowDensity,
    isTagColorId,
    isTheme,
    isTimeFormat,
    isValidTimeZone,
    normalizeActiveFilters,
    sanitizeShortcutOverrides,
    sanitizeTagColors,
    sanitizeTagKindMap,
    sanitizeTagKinds,
    sanitizeUserPreferences,
    USER_PREFERENCES_DEFAULTS,
} from './types/user-preferences';
export type {
    ConnectionAckPayload,
    ConnectionStatus,
    RoutineGeneratedPayload,
    ServerShutdownPayload,
    TagDeletedPayload,
    TagMergedPayload,
    TagRenamedPayload,
    WsClientEventType,
    WsClientMessage,
    WsServerEventMap,
    WsServerEventType,
    WsServerMessage,
} from './types/websocket';
export {
    isWsServerMessage,
    WS_PING_INTERVAL_MS,
    WS_RECONNECT_BASE_MS,
    WS_RECONNECT_MAX_MS,
} from './types/websocket';
