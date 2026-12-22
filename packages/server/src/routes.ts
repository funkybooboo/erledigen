/**
 * Route registration orchestrator
 *
 * Imports all route modules and registers them against the HTTP server.
 * Add new route modules here as they are created.
 */

import type { Logger } from '@erledigen/shared';
import type { Container } from './container';
import { registerDayNoteRoutes } from './day-notes/day-note-routes';
import { registerHolidayRoutes } from './holidays/holiday-routes';
import { registerOpenApiRoutes } from './openapi/openapi-routes';
import { registerDocsRoutes } from './platform/http/docs-routes';
import { registerHealthRoutes, type ServerStatusDeps } from './platform/http/health-routes';
import type { HttpServer } from './platform/http/http-server';
import { registerMetricsRoutes } from './platform/http/metrics-routes';
import type { HttpResponse } from './platform/http/types';
import { registerUserPreferencesRoutes } from './preferences/user-preferences-routes';
import { registerProjectRoutes } from './projects/project-routes';
import { registerRecurringTaskRoutes } from './routines/recurring-task-routes';
import { registerSomedayListRoutes } from './someday/someday-list-routes';
import { registerSomedayTabRoutes } from './someday/someday-tab-routes';
import { registerTagRoutes } from './tags/tag-routes';
import { registerTaskRoutes } from './tasks/task-routes';
import { registerExportRoutes } from './transfer/export-routes';
import { registerImportRoutes } from './transfer/import-routes';
import { APP_VERSION } from './version';

export function registerAllRoutes(server: HttpServer, container: Container): void {
    const logger: Logger = container.logger;

    // Root endpoint: plain greeting. The prod proxy never routes '/' to
    // the server (Caddy serves the client there), so this is a dev/API
    // convenience -- registered here so every route registration lives in
    // one place and the route-parity test can see it.
    server.route('GET', '/', async (): Promise<HttpResponse> => {
        return { status: 200, headers: {}, body: 'Hello from Bun Server!' };
    });

    const statusDeps: ServerStatusDeps = {
        version: container.config.get('APP_VERSION', APP_VERSION),
        startedAt: container.startedAt,
        storageAdapter: container.storageAdapter,
        sqliteConnection: container.storageAdapter === 'sqlite' ? container.sqliteConnection : null,
        connectionManager: container.connectionManager,
        taskRepository: container.taskRepository,
        jobQueue: container.jobQueue,
    };

    registerOpenApiRoutes(server);
    registerDocsRoutes(server);
    registerHealthRoutes(server, statusDeps);
    // The metrics endpoint only exists when collection is on; a disabled
    // endpoint 404s instead of serving an empty payload (see ADR-005).
    if (container.metricsEnabled) {
        registerMetricsRoutes(server, container.metricsAdapter, statusDeps);
    }
    registerTaskRoutes(
        server,
        container.taskRepository,
        container.taskService,
        container.eventBus,
        logger,
        container.recurringTaskService,
    );
    registerSomedayTabRoutes(server, container.somedayTabRepository, container.eventBus, logger);
    registerSomedayListRoutes(server, container.somedayListRepository, container.eventBus, logger);
    registerHolidayRoutes(
        server,
        container.holidayRepository,
        container.holidayService,
        container.eventBus,
        logger,
    );
    registerDayNoteRoutes(server, container.dayNoteRepository, container.eventBus, logger);
    registerProjectRoutes(server, container.projectRepository, container.eventBus, logger);
    registerRecurringTaskRoutes(
        server,
        container.recurringTaskRepository,
        container.recurringTaskService,
        container.eventBus,
        logger,
    );
    registerTagRoutes(server, container.tagService, container.eventBus, logger);
    registerUserPreferencesRoutes(server, container.userPreferencesRepository, logger);
    registerExportRoutes(server, container.exportService, logger);
    registerImportRoutes(server, container.importService, container.eventBus, logger);
}
