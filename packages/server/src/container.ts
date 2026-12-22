/**
 * Dependency injection container for server
 *
 * This is where we wire up all our dependencies (adapters).
 * The container uses lazy initialization - dependencies are created
 * only when first accessed.
 *
 * This pattern makes it trivial to swap implementations:
 * - Change one line here to switch from Bun -> Express
 * - Change one line here to switch from process.env -> file config
 * - Business logic stays completely unchanged
 */

import { dirname } from 'node:path';
import {
    type Clock,
    type ConfigSource,
    ConsoleLogger,
    FetchHttpClient,
    type HttpClient,
    type LogFormat,
    type Logger,
    LogLevel,
    type Metrics,
    NativeClock,
    NullMetrics,
    PrometheusMetrics,
    type WsServerEventMap,
} from '@erledigen/shared';
import type { DayNoteRepository } from './day-notes/day-note-repository';
import { InMemoryDayNoteRepository } from './day-notes/in-memory-day-note-repository';
import { SqliteDayNoteRepository } from './day-notes/sqlite-day-note-repository';
import type { HolidayRepository } from './holidays/holiday-repository';
import { HolidayService } from './holidays/holiday-service';
import { InMemoryHolidayRepository } from './holidays/in-memory-holiday-repository';
import { SqliteHolidayRepository } from './holidays/sqlite-holiday-repository';
import { FilePreRestoreBackupWriter } from './platform/backup/file-pre-restore-backup-writer';
import { NullPreRestoreBackupWriter } from './platform/backup/pre-restore-backup-writer';
import {
    InMemorySnapshotRestoreWriter,
    type SnapshotRestoreWriter,
    SqliteSnapshotRestoreWriter,
} from './platform/backup/snapshot-restore-writer';
import { EnvConfigSource } from './platform/config/env-config-source';
import { SqliteConnection } from './platform/db/sqlite-connection';
import { EventBus } from './platform/events/event-bus';
import { BunHttpServer } from './platform/http/bun-http-server';
import type { HttpServer } from './platform/http/http-server';
import { InMemoryJobQueue } from './platform/jobs/in-memory-job-queue';
import type { JobQueue } from './platform/jobs/job-queue';
import { DEFAULT_JOB_RUNNER_CONFIG, JobRunner } from './platform/jobs/job-runner';
import { SqliteJobQueue } from './platform/jobs/sqlite-job-queue';
import { BunWebSocketServer } from './platform/ws/bun-websocket-server';
import { ConnectionManager } from './platform/ws/connection-manager';
import { WebSocketManager } from './platform/ws/websocket-manager';
import type { WebSocketServer } from './platform/ws/websocket-server';
import { InMemoryUserPreferencesRepository } from './preferences/in-memory-user-preferences-repository';
import { SqliteUserPreferencesRepository } from './preferences/sqlite-user-preferences-repository';
import type { UserPreferencesRepository } from './preferences/user-preferences-repository';
import { InMemoryProjectRepository } from './projects/in-memory-project-repository';
import type { ProjectRepository } from './projects/project-repository';
import { SqliteProjectRepository } from './projects/sqlite-project-repository';
import { InMemoryRecurringTaskRepository } from './routines/in-memory-recurring-task-repository';
import type { RecurringTaskRepository } from './routines/recurring-task-repository';
import { RecurringTaskService } from './routines/recurring-task-service';
import { SqliteRecurringTaskRepository } from './routines/sqlite-recurring-task-repository';
import { InMemorySomedayListRepository } from './someday/in-memory-someday-list-repository';
import { InMemorySomedayTabRepository } from './someday/in-memory-someday-tab-repository';
import type { SomedayListRepository } from './someday/someday-list-repository';
import type { SomedayTabRepository } from './someday/someday-tab-repository';
import { SqliteSomedayListRepository } from './someday/sqlite-someday-list-repository';
import { SqliteSomedayTabRepository } from './someday/sqlite-someday-tab-repository';
import { TagService } from './tags/tag-service';
import { InMemoryTaskRepository } from './tasks/in-memory-task-repository';
import { SqliteTaskRepository } from './tasks/sqlite-task-repository';
import type { TaskRepository } from './tasks/task-repository';
import { TaskService } from './tasks/task-service';
import { ExportService } from './transfer/export-service';
import { ImportService } from './transfer/import-service';
import { APP_VERSION } from './version';

/**
 * Dependency injection container
 */
export class Container {
    /** Wall-clock instant of container construction -- the uptime origin for
     *  the health endpoint and uptime_seconds gauge (see ADR-005). */
    public readonly startedAt: number = Date.now();

    private _config: ConfigSource | null = null;
    private _httpServer: HttpServer | null = null;
    private _httpClient: HttpClient | null = null;
    private _taskRepository: TaskRepository | null = null;
    private _somedayTabRepository: SomedayTabRepository | null = null;
    private _somedayListRepository: SomedayListRepository | null = null;
    private _holidayRepository: HolidayRepository | null = null;
    private _dayNoteRepository: DayNoteRepository | null = null;
    private _projectRepository: ProjectRepository | null = null;
    private _recurringTaskRepository: RecurringTaskRepository | null = null;
    private _userPreferencesRepository: UserPreferencesRepository | null = null;
    private _sqliteConnection: SqliteConnection | null = null;
    private _logger: Logger | null = null;
    private _metricsAdapter: Metrics | null = null;
    private _dateProvider: Clock | null = null;
    private _taskService: TaskService | null = null;
    private _tagService: TagService | null = null;
    private _recurringTaskService: RecurringTaskService | null = null;
    private _holidayService: HolidayService | null = null;
    private _exportService: ExportService | null = null;
    private _importService: ImportService | null = null;

    /**
     * Get the configuration provider
     * Lazy-initializes on first access
     */
    get config(): ConfigSource {
        if (!this._config) {
            this._config = new EnvConfigSource();
        }
        return this._config;
    }

    /**
     * Get the HTTP server (for receiving requests)
     * Lazy-initializes on first access with CORS settings from config
     */
    get httpServer(): HttpServer {
        if (!this._httpServer) {
            const corsOrigin = this.config.get('CORS_ORIGIN', '*');
            this._httpServer = new BunHttpServer({
                corsOrigin,
                logger: this.logger,
                metrics: this.metricsAdapter,
            });
        }
        return this._httpServer;
    }

    /** Whether metrics collection is enabled (METRICS_ENABLED, default
     *  true). When false the adapter is a no-op and the /api/metrics
     *  route is not registered (see ADR-005). */
    get metricsEnabled(): boolean {
        return this.config.getBoolean('METRICS_ENABLED', true);
    }

    /**
     * Get the metrics adapter (for request/job/application metrics).
     * Lazy-initializes on first access: Prometheus adapter when metrics
     * are enabled (carrying APP_VERSION for build_info), null adapter
     * otherwise (see ADR-005).
     */
    get metricsAdapter(): Metrics {
        if (!this._metricsAdapter) {
            // APP_VERSION env var wins; the stamped fallback keeps the
            // build_info label honest without any deployment config.
            this._metricsAdapter = this.metricsEnabled
                ? new PrometheusMetrics(this.config.get('APP_VERSION', APP_VERSION))
                : new NullMetrics();
        }
        return this._metricsAdapter;
    }

    /**
     * Get the HTTP client (for making outbound requests to external services)
     * Lazy-initializes on first access
     */
    get httpClient(): HttpClient {
        if (!this._httpClient) {
            this._httpClient = new FetchHttpClient();
        }
        return this._httpClient;
    }

    /**
     * Get the task repository (for data persistence)
     * Lazy-initializes on first access; implementation picked by the
     * STORAGE_ADAPTER config (sqlite by default, memory for ephemeral runs)
     */
    get taskRepository(): TaskRepository {
        if (!this._taskRepository) {
            this._taskRepository =
                this.storageAdapter === 'sqlite'
                    ? new SqliteTaskRepository(this.sqliteConnection.db, this.dateProvider)
                    : new InMemoryTaskRepository(this.dateProvider);
        }
        return this._taskRepository;
    }

    /**
     * Get the configured storage adapter (see ADR-001).
     *
     * STORAGE_ADAPTER=sqlite (default) persists to a single .db file via
     * bun:sqlite; STORAGE_ADAPTER=memory keeps the ephemeral in-memory
     * repositories (data is lost on restart).
     */
    get storageAdapter(): 'sqlite' | 'memory' {
        const value = this.config.get('STORAGE_ADAPTER', 'sqlite');
        if (value !== 'sqlite' && value !== 'memory') {
            throw new Error(`Invalid STORAGE_ADAPTER "${value}" -- expected "sqlite" or "memory"`);
        }
        return value;
    }

    /**
     * Get the shared SQLite connection (sqlite adapter only).
     * Lazy-initializes on first access: opens DB_PATH, enables WAL, and runs
     * pending migrations (see ADR-003).
     */
    get sqliteConnection(): SqliteConnection {
        if (!this._sqliteConnection) {
            const dbPath = this.config.get('DB_PATH', './data/erledigen.db');
            this._sqliteConnection = new SqliteConnection(dbPath);
        }
        return this._sqliteConnection;
    }

    /**
     * Initialize the storage layer at startup, before traffic is served.
     * For the sqlite adapter this opens the database and runs pending
     * migrations so a schema failure aborts boot (see ADR-003). No-op for
     * the memory adapter.
     */
    initStorage(): void {
        if (this.storageAdapter === 'sqlite') {
            this._sqliteConnection ??= this.sqliteConnection;
        }
    }

    /**
     * Get the logger (for application logging)
     * Lazy-initializes on first access with log level from config
     */
    get logger(): Logger {
        if (!this._logger) {
            // LOG_LEVEL env var wins when it parses; otherwise default by
            // environment (debug in development, info in production).
            const configured = this.config.get('LOG_LEVEL', '');
            const parsed = (['debug', 'info', 'warn', 'error'] as const).find(
                level => level === configured,
            );
            const env = this.config.get('NODE_ENV', 'development');
            const logLevel =
                parsed !== undefined
                    ? LogLevel[parsed.toUpperCase() as keyof typeof LogLevel]
                    : env === 'production'
                      ? LogLevel.INFO
                      : LogLevel.DEBUG;
            // LOG_FORMAT: explicit env var wins; otherwise JSON in production,
            // human-readable text in development (see ADR-004).
            const configuredFormat = this.config.get('LOG_FORMAT', '');
            const format: LogFormat =
                configuredFormat === 'json'
                    ? 'json'
                    : configuredFormat === 'text'
                      ? 'text'
                      : env === 'production'
                        ? 'json'
                        : 'text';
            this._logger = new ConsoleLogger(logLevel, undefined, format);
        }
        return this._logger;
    }

    get somedayTabRepository(): SomedayTabRepository {
        if (!this._somedayTabRepository) {
            this._somedayTabRepository =
                this.storageAdapter === 'sqlite'
                    ? new SqliteSomedayTabRepository(this.sqliteConnection.db, this.dateProvider)
                    : new InMemorySomedayTabRepository(this.dateProvider);
        }
        return this._somedayTabRepository;
    }

    get somedayListRepository(): SomedayListRepository {
        if (!this._somedayListRepository) {
            this._somedayListRepository =
                this.storageAdapter === 'sqlite'
                    ? new SqliteSomedayListRepository(this.sqliteConnection.db, this.dateProvider)
                    : new InMemorySomedayListRepository(this.dateProvider);
        }
        return this._somedayListRepository;
    }

    get holidayRepository(): HolidayRepository {
        if (!this._holidayRepository) {
            this._holidayRepository =
                this.storageAdapter === 'sqlite'
                    ? new SqliteHolidayRepository(this.sqliteConnection.db, this.dateProvider)
                    : new InMemoryHolidayRepository(this.dateProvider);
        }
        return this._holidayRepository;
    }

    get dayNoteRepository(): DayNoteRepository {
        if (!this._dayNoteRepository) {
            this._dayNoteRepository =
                this.storageAdapter === 'sqlite'
                    ? new SqliteDayNoteRepository(this.sqliteConnection.db, this.dateProvider)
                    : new InMemoryDayNoteRepository(this.dateProvider);
        }
        return this._dayNoteRepository;
    }

    get projectRepository(): ProjectRepository {
        if (!this._projectRepository) {
            this._projectRepository =
                this.storageAdapter === 'sqlite'
                    ? new SqliteProjectRepository(this.sqliteConnection.db, this.dateProvider)
                    : new InMemoryProjectRepository(this.dateProvider);
        }
        return this._projectRepository;
    }

    get recurringTaskRepository(): RecurringTaskRepository {
        if (!this._recurringTaskRepository) {
            this._recurringTaskRepository =
                this.storageAdapter === 'sqlite'
                    ? new SqliteRecurringTaskRepository(this.sqliteConnection.db, this.dateProvider)
                    : new InMemoryRecurringTaskRepository(this.dateProvider);
        }
        return this._recurringTaskRepository;
    }

    get userPreferencesRepository(): UserPreferencesRepository {
        if (!this._userPreferencesRepository) {
            this._userPreferencesRepository =
                this.storageAdapter === 'sqlite'
                    ? new SqliteUserPreferencesRepository(
                          this.sqliteConnection.db,
                          this.dateProvider,
                      )
                    : new InMemoryUserPreferencesRepository(this.dateProvider);
        }
        return this._userPreferencesRepository;
    }

    get taskService(): TaskService {
        if (!this._taskService) {
            this._taskService = new TaskService(
                this.taskRepository,
                this.userPreferencesRepository,
            );
        }
        return this._taskService;
    }

    get tagService(): TagService {
        if (!this._tagService) {
            this._tagService = new TagService(this.taskRepository);
        }
        return this._tagService;
    }

    get recurringTaskService(): RecurringTaskService {
        if (!this._recurringTaskService) {
            this._recurringTaskService = new RecurringTaskService(
                this.recurringTaskRepository,
                this.taskRepository,
                this.dateProvider,
            );
        }
        return this._recurringTaskService;
    }

    /** Holiday .ics import (v0.9.0): parsing + duplicate suppression
     *  beyond plain CRUD (see HolidayService). */
    get holidayService(): HolidayService {
        if (!this._holidayService) {
            this._holidayService = new HolidayService(this.holidayRepository);
        }
        return this._holidayService;
    }

    /** Export service (see ADR-008): snapshot assembly + format dispatch. */
    get exportService(): ExportService {
        if (!this._exportService) {
            this._exportService = new ExportService(
                this.taskRepository,
                this.somedayTabRepository,
                this.somedayListRepository,
                this.projectRepository,
                this.recurringTaskRepository,
                this.holidayRepository,
                this.dayNoteRepository,
                this.userPreferencesRepository,
                this.dateProvider,
            );
        }
        return this._exportService;
    }

    /** Import service (see ADR-009): destructive JSON restore + additive
     *  task imports. Restore writes a pre-restore backup next to the DB
     *  (file-backed storage only) and replaces every table through the
     *  storage-specific SnapshotRestoreWriter (one transaction on
     *  SQLite; sequential writes on memory). */
    get importService(): ImportService {
        if (!this._importService) {
            const restoreWriter: SnapshotRestoreWriter =
                this.storageAdapter === 'sqlite'
                    ? new SqliteSnapshotRestoreWriter(
                          this.sqliteConnection,
                          new SqliteTaskRepository(this.sqliteConnection.db, this.dateProvider),
                          new SqliteSomedayTabRepository(
                              this.sqliteConnection.db,
                              this.dateProvider,
                          ),
                          new SqliteSomedayListRepository(
                              this.sqliteConnection.db,
                              this.dateProvider,
                          ),
                          new SqliteProjectRepository(this.sqliteConnection.db, this.dateProvider),
                          new SqliteRecurringTaskRepository(
                              this.sqliteConnection.db,
                              this.dateProvider,
                          ),
                          new SqliteHolidayRepository(this.sqliteConnection.db, this.dateProvider),
                          new SqliteDayNoteRepository(this.sqliteConnection.db, this.dateProvider),
                          new SqliteUserPreferencesRepository(
                              this.sqliteConnection.db,
                              this.dateProvider,
                          ),
                      )
                    : new InMemorySnapshotRestoreWriter(
                          this.taskRepository,
                          this.somedayTabRepository,
                          this.somedayListRepository,
                          this.projectRepository,
                          this.recurringTaskRepository,
                          this.holidayRepository,
                          this.dayNoteRepository,
                          this.userPreferencesRepository,
                      );
            this._importService = new ImportService(
                this.taskRepository,
                this.exportService,
                restoreWriter,
                this.storageAdapter === 'sqlite'
                    ? new FilePreRestoreBackupWriter(
                          dirname(this.config.get('DB_PATH', './data/erledigen.db')),
                      )
                    : new NullPreRestoreBackupWriter(),
            );
        }
        return this._importService;
    }

    private _eventBus: EventBus<WsServerEventMap> | null = null;
    private _connectionManager: ConnectionManager | null = null;
    private _wsManager: WebSocketManager | null = null;
    private _wsServer: WebSocketServer | null = null;
    private _jobQueue: JobQueue | null = null;
    private _jobRunner: JobRunner | null = null;

    get eventBus(): EventBus<WsServerEventMap> {
        if (!this._eventBus) {
            this._eventBus = new EventBus<WsServerEventMap>();
        }
        return this._eventBus;
    }

    get connectionManager(): ConnectionManager {
        if (!this._connectionManager) {
            this._connectionManager = new ConnectionManager(this.logger);
        }
        return this._connectionManager;
    }

    get wsManager(): WebSocketManager {
        if (!this._wsManager) {
            this._wsServer = new BunWebSocketServer(this.connectionManager);
            this._wsManager = new WebSocketManager(
                this._wsServer,
                this.eventBus,
                this.connectionManager,
            );
        }
        return this._wsManager;
    }

    get wsServer(): WebSocketServer {
        if (!this._wsServer) {
            this._wsServer = new BunWebSocketServer(this.connectionManager);
            this._wsManager = new WebSocketManager(
                this._wsServer,
                this.eventBus,
                this.connectionManager,
            );
        }
        return this._wsServer;
    }

    /**
     * Get the persistent job queue (ADR-002). Implementation follows the
     * storage adapter: SQLite table in the application database (jobs
     * survive restarts), or the ephemeral in-memory queue for
     * STORAGE_ADAPTER=memory runs.
     */
    get jobQueue(): JobQueue {
        if (!this._jobQueue) {
            const maxAttempts = this.config.getNumber('JOB_MAX_ATTEMPTS', 3);
            this._jobQueue =
                this.storageAdapter === 'sqlite'
                    ? new SqliteJobQueue(this.sqliteConnection.db, this.dateProvider, maxAttempts)
                    : new InMemoryJobQueue(this.dateProvider, maxAttempts);
        }
        return this._jobQueue;
    }

    /**
     * Get the job runner: polls the queue every JOB_POLL_INTERVAL_MS and
     * executes registered handlers with retry/backoff/timeout (ADR-002).
     * Handlers register before start(); index.ts starts the runner once
     * handlers exist.
     */
    get jobRunner(): JobRunner {
        if (!this._jobRunner) {
            this._jobRunner = new JobRunner(this.jobQueue, this.logger, this.metricsAdapter, {
                pollIntervalMs: this.config.getNumber(
                    'JOB_POLL_INTERVAL_MS',
                    DEFAULT_JOB_RUNNER_CONFIG.pollIntervalMs,
                ),
                retryBaseDelayMs: this.config.getNumber(
                    'JOB_RETRY_BASE_DELAY_MS',
                    DEFAULT_JOB_RUNNER_CONFIG.retryBaseDelayMs,
                ),
                timeoutMs: this.config.getNumber(
                    'JOB_TIMEOUT_MS',
                    DEFAULT_JOB_RUNNER_CONFIG.timeoutMs,
                ),
            });
        }
        return this._jobRunner;
    }

    /**
     * Get the date provider (for date/time operations)
     * Lazy-initializes on first access
     */
    get dateProvider(): Clock {
        if (!this._dateProvider) {
            this._dateProvider = new NativeClock();
        }
        return this._dateProvider;
    }
}

/**
 * Singleton instance of the container
 * Import this in your application code to access dependencies
 */
export const container = new Container();
