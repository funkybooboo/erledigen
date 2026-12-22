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
        storageBackend: container.storageBackend,
        sqliteConnection: container.storageBackend === 'sqlite' ? container.sqliteConnection : null,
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
        registerMetricsRoutes(server, container.metrics, statusDeps);
    }
    registerTaskRoutes(server, {
        taskService: container.taskService,
        eventBus: container.eventBus,
        logger,
    });
    registerSomedayTabRoutes(server, {
        somedayTabService: container.somedayTabService,
        eventBus: container.eventBus,
        logger,
    });
    registerSomedayListRoutes(server, {
        somedayListService: container.somedayListService,
        eventBus: container.eventBus,
        logger,
    });
    registerHolidayRoutes(server, {
        holidayService: container.holidayService,
        eventBus: container.eventBus,
        logger,
    });
    registerDayNoteRoutes(server, {
        dayNoteService: container.dayNoteService,
        eventBus: container.eventBus,
        logger,
    });
    registerProjectRoutes(server, {
        projectService: container.projectService,
        eventBus: container.eventBus,
        logger,
    });
    registerRecurringTaskRoutes(server, {
        recurringTaskService: container.recurringTaskService,
        eventBus: container.eventBus,
        logger,
    });
    registerTagRoutes(server, {
        tagService: container.tagService,
        eventBus: container.eventBus,
        logger,
    });
    registerUserPreferencesRoutes(server, {
        preferencesService: container.userPreferencesService,
        logger,
    });
    registerExportRoutes(server, { exportService: container.exportService, logger });
    registerImportRoutes(server, {
        importService: container.importService,
        eventBus: container.eventBus,
        logger,
    });
}
