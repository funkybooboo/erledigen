/**
 * Dependency injection container for the server (ADR-022: all wiring
 * is born here, exactly one place).
 *
 * Every dependency is a lazy getter over a private nullable field --
 * `return (this.#x ??= new ...)` -- created on first access and
 * shared thereafter. Swapping an implementation is a one-line change
 * in this file; business logic never changes.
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
import { DayNoteService } from './day-notes/day-note-service';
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
import { JobScheduler } from './platform/jobs/job-scheduler';
import { SqliteJobQueue } from './platform/jobs/sqlite-job-queue';
import { BunWebSocketServer } from './platform/ws/bun-websocket-server';
import { ConnectionManager } from './platform/ws/connection-manager';
import { WebSocketManager } from './platform/ws/websocket-manager';
import type { WebSocketServer } from './platform/ws/websocket-server';
import { InMemoryUserPreferencesRepository } from './preferences/in-memory-user-preferences-repository';
import { SqliteUserPreferencesRepository } from './preferences/sqlite-user-preferences-repository';
import type { UserPreferencesRepository } from './preferences/user-preferences-repository';
import { UserPreferencesService } from './preferences/user-preferences-service';
import { InMemoryProjectRepository } from './projects/in-memory-project-repository';
import type { ProjectRepository } from './projects/project-repository';
import { ProjectService } from './projects/project-service';
import { SqliteProjectRepository } from './projects/sqlite-project-repository';
import { InMemoryRecurringTaskRepository } from './routines/in-memory-recurring-task-repository';
import type { RecurringTaskRepository } from './routines/recurring-task-repository';
import { RecurringTaskService } from './routines/recurring-task-service';
import { SqliteRecurringTaskRepository } from './routines/sqlite-recurring-task-repository';
import { InMemorySomedayListRepository } from './someday/in-memory-someday-list-repository';
import { InMemorySomedayTabRepository } from './someday/in-memory-someday-tab-repository';
import type { SomedayListRepository } from './someday/someday-list-repository';
import { SomedayListService } from './someday/someday-list-service';
import type { SomedayTabRepository } from './someday/someday-tab-repository';
import { SomedayTabService } from './someday/someday-tab-service';
import { SqliteSomedayListRepository } from './someday/sqlite-someday-list-repository';
import { SqliteSomedayTabRepository } from './someday/sqlite-someday-tab-repository';
import { TagService } from './tags/tag-service';
import { InMemoryTaskRepository } from './tasks/in-memory-task-repository';
import { RolloverService } from './tasks/rollover-service';
import { SqliteTaskRepository } from './tasks/sqlite-task-repository';
import type { TaskRepository } from './tasks/task-repository';
import { TaskService } from './tasks/task-service';
import { ExportService } from './transfer/export-service';
import { ImportService } from './transfer/import-service';
import { APP_VERSION } from './version';

export class Container {
    /** Wall-clock instant of container construction -- the uptime origin for
     *  the health endpoint and uptime_seconds gauge (see ADR-005). */
    public readonly startedAt: number = Date.now();

    // -- platform ------------------------------------------------------

    #config: ConfigSource | null = null;

    get config(): ConfigSource {
        return (this.#config ??= new EnvConfigSource());
    }

    #clock: Clock | null = null;

    get clock(): Clock {
        return (this.#clock ??= new NativeClock());
    }

    #logger: Logger | null = null;

    get logger(): Logger {
        // LOG_LEVEL env var wins when it parses; otherwise default by
        // environment (debug in development, info in production).
        // LOG_FORMAT: explicit env var wins; otherwise JSON in production,
        // human-readable text in development (see ADR-004).
        if (this.#logger) return this.#logger;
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
        const configuredFormat = this.config.get('LOG_FORMAT', '');
        const format: LogFormat =
            configuredFormat === 'json'
                ? 'json'
                : configuredFormat === 'text'
                  ? 'text'
                  : env === 'production'
                    ? 'json'
                    : 'text';
        return (this.#logger = new ConsoleLogger(logLevel, undefined, format));
    }

    #httpServer: HttpServer | null = null;

    get httpServer(): HttpServer {
        return (this.#httpServer ??= new BunHttpServer({
            corsOrigin: this.config.get('CORS_ORIGIN', '*'),
            logger: this.logger,
            metrics: this.metrics,
        }));
    }

    #httpClient: HttpClient | null = null;

    get httpClient(): HttpClient {
        return (this.#httpClient ??= new FetchHttpClient());
    }

    /** Whether metrics collection is enabled (METRICS_ENABLED, default
     *  true). When false the adapter is a no-op and the /api/metrics
     *  route is not registered (see ADR-005). */
    get metricsEnabled(): boolean {
        return this.config.getBoolean('METRICS_ENABLED', true);
    }

    #metrics: Metrics | null = null;

    /** Prometheus adapter when metrics are enabled (carrying APP_VERSION
     *  for build_info), null adapter otherwise (see ADR-005). */
    get metrics(): Metrics {
        // APP_VERSION env var wins; the stamped fallback keeps the
        // build_info label honest without any deployment config.
        return (this.#metrics ??= this.metricsEnabled
            ? new PrometheusMetrics(this.config.get('APP_VERSION', APP_VERSION))
            : new NullMetrics());
    }

    #eventBus: EventBus<WsServerEventMap> | null = null;

    get eventBus(): EventBus<WsServerEventMap> {
        return (this.#eventBus ??= new EventBus<WsServerEventMap>());
    }

    // -- storage -------------------------------------------------------

    /** The configured storage backend (see ADR-001). STORAGE_ADAPTER=sqlite
     *  (default) persists to a single .db file via bun:sqlite;
     *  STORAGE_ADAPTER=memory keeps the ephemeral in-memory repositories
     *  (data is lost on restart). */
    get storageBackend(): 'sqlite' | 'memory' {
        const value = this.config.get('STORAGE_ADAPTER', 'sqlite');
        if (value !== 'sqlite' && value !== 'memory') {
            throw new Error(`Invalid STORAGE_ADAPTER "${value}" -- expected "sqlite" or "memory"`);
        }
        return value;
    }

    #sqliteConnection: SqliteConnection | null = null;

    /** The shared SQLite connection (sqlite backend only): opens DB_PATH,
     *  enables WAL, and runs pending migrations (see ADR-003). */
    get sqliteConnection(): SqliteConnection {
        return (this.#sqliteConnection ??= new SqliteConnection(
            this.config.get('DB_PATH', './data/erledigen.db'),
        ));
    }

    /** Initialize the storage layer at startup, before traffic is served.
     *  For the sqlite backend this opens the database and runs pending
     *  migrations so a schema failure aborts boot (see ADR-003). No-op
     *  for the memory backend. */
    initStorage(): void {
        if (this.storageBackend === 'sqlite') void this.sqliteConnection;
    }

    /** The db handle every sqlite repository shares. */
    private get db() {
        return this.sqliteConnection.db;
    }

    #taskRepository: TaskRepository | null = null;

    get taskRepository(): TaskRepository {
        if (this.#taskRepository) return this.#taskRepository;
        return (this.#taskRepository =
            this.storageBackend === 'sqlite'
                ? new SqliteTaskRepository(this.db, this.clock)
                : new InMemoryTaskRepository(this.clock));
    }

    #somedayTabRepository: SomedayTabRepository | null = null;

    get somedayTabRepository(): SomedayTabRepository {
        if (this.#somedayTabRepository) return this.#somedayTabRepository;
        return (this.#somedayTabRepository =
            this.storageBackend === 'sqlite'
                ? new SqliteSomedayTabRepository(this.db, this.clock)
                : new InMemorySomedayTabRepository(this.clock));
    }

    #somedayListRepository: SomedayListRepository | null = null;

    get somedayListRepository(): SomedayListRepository {
        if (this.#somedayListRepository) return this.#somedayListRepository;
        return (this.#somedayListRepository =
            this.storageBackend === 'sqlite'
                ? new SqliteSomedayListRepository(this.db, this.clock)
                : new InMemorySomedayListRepository(this.clock));
    }

    #holidayRepository: HolidayRepository | null = null;

    get holidayRepository(): HolidayRepository {
        if (this.#holidayRepository) return this.#holidayRepository;
        return (this.#holidayRepository =
            this.storageBackend === 'sqlite'
                ? new SqliteHolidayRepository(this.db, this.clock)
                : new InMemoryHolidayRepository(this.clock));
    }

    #dayNoteRepository: DayNoteRepository | null = null;

    get dayNoteRepository(): DayNoteRepository {
        if (this.#dayNoteRepository) return this.#dayNoteRepository;
        return (this.#dayNoteRepository =
            this.storageBackend === 'sqlite'
                ? new SqliteDayNoteRepository(this.db, this.clock)
                : new InMemoryDayNoteRepository(this.clock));
    }

    #projectRepository: ProjectRepository | null = null;

    get projectRepository(): ProjectRepository {
        if (this.#projectRepository) return this.#projectRepository;
        return (this.#projectRepository =
            this.storageBackend === 'sqlite'
                ? new SqliteProjectRepository(this.db, this.clock)
                : new InMemoryProjectRepository(this.clock));
    }

    #recurringTaskRepository: RecurringTaskRepository | null = null;

    get recurringTaskRepository(): RecurringTaskRepository {
        if (this.#recurringTaskRepository) return this.#recurringTaskRepository;
        return (this.#recurringTaskRepository =
            this.storageBackend === 'sqlite'
                ? new SqliteRecurringTaskRepository(this.db, this.clock)
                : new InMemoryRecurringTaskRepository(this.clock));
    }

    #userPreferencesRepository: UserPreferencesRepository | null = null;

    get userPreferencesRepository(): UserPreferencesRepository {
        if (this.#userPreferencesRepository) return this.#userPreferencesRepository;
        return (this.#userPreferencesRepository =
            this.storageBackend === 'sqlite'
                ? new SqliteUserPreferencesRepository(this.db, this.clock)
                : new InMemoryUserPreferencesRepository(this.clock));
    }

    // -- services (ADR-022: the routes' only partners) -----------------

    #taskService: TaskService | null = null;

    get taskService(): TaskService {
        return (this.#taskService ??= new TaskService(
            this.taskRepository,
            this.userPreferencesRepository,
            this.recurringTaskService,
            this.logger,
        ));
    }

    #tagService: TagService | null = null;

    get tagService(): TagService {
        return (this.#tagService ??= new TagService(this.taskRepository));
    }

    #recurringTaskService: RecurringTaskService | null = null;

    get recurringTaskService(): RecurringTaskService {
        return (this.#recurringTaskService ??= new RecurringTaskService(
            this.recurringTaskRepository,
            this.taskRepository,
            this.clock,
        ));
    }

    /** Task rollover (ADR-002): the daily job's target. */
    #rolloverService: RolloverService | null = null;

    get rolloverService(): RolloverService {
        return (this.#rolloverService ??= new RolloverService(this.taskRepository, this.clock));
    }

    /** Holiday .ics import (v0.9.0) plus plain CRUD. */
    #holidayService: HolidayService | null = null;

    get holidayService(): HolidayService {
        return (this.#holidayService ??= new HolidayService(this.holidayRepository));
    }

    #dayNoteService: DayNoteService | null = null;

    get dayNoteService(): DayNoteService {
        return (this.#dayNoteService ??= new DayNoteService(this.dayNoteRepository));
    }

    #projectService: ProjectService | null = null;

    get projectService(): ProjectService {
        return (this.#projectService ??= new ProjectService(this.projectRepository));
    }

    #somedayTabService: SomedayTabService | null = null;

    get somedayTabService(): SomedayTabService {
        return (this.#somedayTabService ??= new SomedayTabService(this.somedayTabRepository));
    }

    #somedayListService: SomedayListService | null = null;

    get somedayListService(): SomedayListService {
        return (this.#somedayListService ??= new SomedayListService(this.somedayListRepository));
    }

    #userPreferencesService: UserPreferencesService | null = null;

    get userPreferencesService(): UserPreferencesService {
        return (this.#userPreferencesService ??= new UserPreferencesService(
            this.userPreferencesRepository,
        ));
    }

    // -- transfer (ADR-008/009) -----------------------------------------

    /** Export service (see ADR-008): snapshot assembly + format dispatch. */
    #exportService: ExportService | null = null;

    get exportService(): ExportService {
        return (this.#exportService ??= new ExportService(
            this.taskRepository,
            this.somedayTabRepository,
            this.somedayListRepository,
            this.projectRepository,
            this.recurringTaskRepository,
            this.holidayRepository,
            this.dayNoteRepository,
            this.userPreferencesRepository,
            this.clock,
        ));
    }

    /** Import service (see ADR-009): destructive JSON restore + additive
     *  task imports. Restore writes a pre-restore backup next to the DB
     *  (file-backed storage only) and replaces every table through the
     *  storage-specific SnapshotRestoreWriter (one transaction on
     *  SQLite; sequential writes on memory). */
    #importService: ImportService | null = null;

    get importService(): ImportService {
        if (this.#importService) return this.#importService;
        const restoreWriter: SnapshotRestoreWriter =
            this.storageBackend === 'sqlite'
                ? new SqliteSnapshotRestoreWriter(
                      this.sqliteConnection,
                      new SqliteTaskRepository(this.db, this.clock),
                      new SqliteSomedayTabRepository(this.db, this.clock),
                      new SqliteSomedayListRepository(this.db, this.clock),
                      new SqliteProjectRepository(this.db, this.clock),
                      new SqliteRecurringTaskRepository(this.db, this.clock),
                      new SqliteHolidayRepository(this.db, this.clock),
                      new SqliteDayNoteRepository(this.db, this.clock),
                      new SqliteUserPreferencesRepository(this.db, this.clock),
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
        return (this.#importService = new ImportService(
            this.taskRepository,
            this.exportService,
            restoreWriter,
            this.storageBackend === 'sqlite'
                ? new FilePreRestoreBackupWriter(
                      dirname(this.config.get('DB_PATH', './data/erledigen.db')),
                  )
                : new NullPreRestoreBackupWriter(),
        ));
    }

    // -- WebSocket ------------------------------------------------------

    #connectionManager: ConnectionManager | null = null;

    get connectionManager(): ConnectionManager {
        return (this.#connectionManager ??= new ConnectionManager(this.logger));
    }

    #wsServer: WebSocketServer | null = null;

    get wsServer(): WebSocketServer {
        return (this.#wsServer ??= new BunWebSocketServer(this.connectionManager));
    }

    #wsManager: WebSocketManager | null = null;

    get wsManager(): WebSocketManager {
        return (this.#wsManager ??= new WebSocketManager(
            this.wsServer,
            this.eventBus,
            this.connectionManager,
        ));
    }

    // -- jobs (ADR-002) --------------------------------------------------

    /** The persistent job queue. Implementation follows the storage
     *  backend: SQLite table in the application database (jobs survive
     *  restarts), or the ephemeral in-memory queue for
     *  STORAGE_ADAPTER=memory runs. */
    #jobQueue: JobQueue | null = null;

    get jobQueue(): JobQueue {
        if (this.#jobQueue) return this.#jobQueue;
        const maxAttempts = this.config.getNumber('JOB_MAX_ATTEMPTS', 3);
        return (this.#jobQueue =
            this.storageBackend === 'sqlite'
                ? new SqliteJobQueue(this.db, this.clock, maxAttempts)
                : new InMemoryJobQueue(this.clock, maxAttempts));
    }

    /** The job runner: polls the queue every JOB_POLL_INTERVAL_MS and
     *  executes registered handlers with retry/backoff/timeout
     *  (ADR-002). Handlers register before start(); index.ts starts
     *  the runner once handlers exist. */
    #jobRunner: JobRunner | null = null;

    get jobRunner(): JobRunner {
        if (this.#jobRunner) return this.#jobRunner;
        return (this.#jobRunner = new JobRunner(this.jobQueue, this.logger, this.metrics, {
            pollIntervalMs: this.config.getNumber(
                'JOB_POLL_INTERVAL_MS',
                DEFAULT_JOB_RUNNER_CONFIG.pollIntervalMs,
            ),
            retryBaseDelayMs: this.config.getNumber(
                'JOB_RETRY_BASE_DELAY_MS',
                DEFAULT_JOB_RUNNER_CONFIG.retryBaseDelayMs,
            ),
            timeoutMs: this.config.getNumber('JOB_TIMEOUT_MS', DEFAULT_JOB_RUNNER_CONFIG.timeoutMs),
        }));
    }

    /** The recurring-job scheduler: chain-schedules rollover and purge
     *  from the user's preferences (ADR-002). */
    #jobScheduler: JobScheduler | null = null;

    get jobScheduler(): JobScheduler {
        return (this.#jobScheduler ??= new JobScheduler(
            this.jobQueue,
            this.userPreferencesRepository,
            this.clock,
            this.logger,
        ));
    }
}

/**
 * Singleton instance of the container.
 * Import this in your application code to access dependencies.
 */
export const container = new Container();
