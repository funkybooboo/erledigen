/**
 * @erledigen/shared
 *
 * Shared types, utilities, and constants for the Erledigen task app
 */

export { BaseConfigProvider } from './adapters/config/BaseConfigProvider';
// Adapters - Config
export type { ConfigProvider } from './adapters/config/ConfigProvider';
export { ConfigError } from './adapters/config/ConfigProvider';
// Adapters - Date
export type { DateProvider } from './adapters/date/DateProvider';
export { NativeDateProvider } from './adapters/date/NativeDateProvider';
export {
    type CsvColumn,
    CsvExportAdapter,
    DEFAULT_CSV_COLUMNS,
} from './adapters/export/CsvExportAdapter';
// Adapters - Export / Import
export type { ExportAdapter } from './adapters/export/ExportAdapter';
export { IcalExportAdapter } from './adapters/export/IcalExportAdapter';
export { JsonExportAdapter } from './adapters/export/JsonExportAdapter';
export { MarkdownExportAdapter } from './adapters/export/MarkdownExportAdapter';
export { FetchHttpClient } from './adapters/http/FetchHttpClient';
// Adapters - HTTP Client
export type { HttpClient, RequestOptions } from './adapters/http/HttpClient';
export { HttpClientError } from './adapters/http/HttpClient';
// Adapters - I18n
export type {
    I18nAdapter,
    I18nParams,
    LocaleMessages,
    PluralCategory,
} from './adapters/i18n/I18nAdapter';
export { JsonI18nAdapter } from './adapters/i18n/JsonI18nAdapter';
// i18n
export { textDirection } from './adapters/i18n/localeDirection';
export { autoDetectCsvMapping, CsvImportAdapter } from './adapters/import/CsvImportAdapter';
export { IcalImportAdapter } from './adapters/import/IcalImportAdapter';
export type { ImportAdapter } from './adapters/import/ImportAdapter';
// Thrown across the package boundary by every import adapter on an
// unusable source document (HolidayService's .ics import included).
export { ImportValidationError } from './adapters/import/ImportValidationError';
export { JsonRestoreImportAdapter } from './adapters/import/JsonRestoreImportAdapter';
export { ThingsJsonImportAdapter } from './adapters/import/ThingsJsonImportAdapter';
export { TodoistCsvImportAdapter } from './adapters/import/TodoistCsvImportAdapter';
// Adapters - IO
export {
    ConsoleLogger,
    type LogFormat,
    type LoggerDestination,
} from './adapters/logging/ConsoleLogger';
// Adapters - Logging
export type { LogContext, Logger } from './adapters/logging/Logger';
export { LogLevel } from './adapters/logging/Logger';
export { RequestLogger } from './adapters/logging/RequestLogger';
// Adapters - Metrics
export type { MetricsAdapter } from './adapters/metrics/MetricsAdapter';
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
} from './adapters/metrics/metricNames';
export { NullMetricsAdapter } from './adapters/metrics/NullMetricsAdapter';
export { PrometheusMetricsAdapter } from './adapters/metrics/PrometheusMetricsAdapter';
// Constants
export {
    ACCENT_SCHEMES,
    API_ROUTES,
    CONTENT_TYPE_TEXT,
    DEFAULT_RATE_LIMIT_RPM,
    DEFAULT_SOMEDAY_LIST_ID,
    DEFAULT_SOMEDAY_TAB_ID,
    DEFAULT_TAG_KIND_MAP,
    DEFAULT_TAG_KINDS,
    HABIT_HEATMAP_WEEKS,
    HABIT_HEATMAP_WINDOW_DAYS,
    PRIORITY_TAGS,
    PURGE_RETENTION_DAYS,
    RECURRING_TASK_DEFAULTS,
    SOMEDAY_KEY,
    TAG_COLORS,
    TASK_CONSTRAINTS,
    TASK_DEFAULTS,
    USER_PREFERENCES_DEFAULTS,
    WEEKDAY_ABBREVIATIONS,
} from './constants';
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
} from './dates/dateKeys';
export type { ParsedDatePhrase } from './dates/parseDatePhrase';
export { extractDatePhrase, resolveDatePhrase } from './dates/parseDatePhrase';
// Errors
export type { AppErrorJson } from './errors/AppError';
export {
    AppError,
    BadRequestError,
    ConflictError,
    createNotFoundError,
    ForbiddenError,
    NotFoundError,
    UnauthorizedError,
    ValidationError,
} from './errors/AppError';
// Domain -- markdown (ADR-015)
export { renderInlineMarkdown, renderMarkdown } from './markdown/markdown';
// Domain -- projections
export { groupTasksByDate } from './projections/groupTasksByDate';
export type {
    DistributionAssignment,
    DistributionOptions,
} from './projections/projectDistribution';
export {
    distributionWindowStart,
    planProjectDistribution,
} from './projections/projectDistribution';
// Domain -- recurrence
export type { RecurrencePhrases } from './recurrence/formatFrequency';
export { describeRecurrence, ENGLISH_RECURRENCE_PHRASES } from './recurrence/formatFrequency';
export type { ParsedRecurrence, RecurrenceSchedule } from './recurrence/parseRecurrence';
export { parseRecurrence } from './recurrence/parseRecurrence';
export { generateOccurrences, nextOccurrenceIso } from './recurrence/recurringTaskUtils';
// Domain -- tags
export { formatTags } from './tags/formatTags';
export { hasDeadlineTag } from './tags/hasDeadlineTag';
export type { ExtractedInlineTags } from './tags/parseTags';
export { extractInlineTags, parseTags } from './tags/parseTags';
export { slugify } from './tags/slugify';
export { getTagsByKind, leastUsedTagColor } from './tags/tagKinds';
export type { ApiResponse, ErrorResponseBody } from './types/api';
// Types
export type {
    DayNote,
    DayNoteUpsertResult,
    UpsertDayNoteInput,
} from './types/dayNote';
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
    AdoptTaskAsRecurringInput,
    AdoptTaskAsRecurringResult,
    CreateRecurringTaskInput,
    RecurringFrequency,
    RecurringTask,
    RecurringTaskStats,
    RecurringTaskStatsWithHistory,
    UpdateRecurringTaskInput,
} from './types/recurringTask';
export type {
    CreateSomedayListInput,
    SomedayList,
    UpdateSomedayListInput,
} from './types/somedayList';
export type {
    CreateSomedayTabInput,
    SomedayTab,
    UpdateSomedayTabInput,
} from './types/somedayTab';
export type { CreateTaskInput, Task, UpdateTaskInput } from './types/task';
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
} from './types/userPreferences';
export { isValidTimeZone, normalizeActiveFilters } from './types/userPreferences';
export type {
    ConnectionAckPayload,
    ConnectionStatus,
    RecurringTaskGeneratedPayload,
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
    WS_PING_INTERVAL_MS,
    WS_RECONNECT_BASE_MS,
    WS_RECONNECT_MAX_MS,
} from './types/websocket';
