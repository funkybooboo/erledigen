import { DEFAULT_RATE_LIMIT_RPM } from '@erledigen/shared';
import { container } from './container';
import { createRateLimiterGuard } from './platform/http/rate-limiter';
import { createSecurityHeadersMiddleware } from './platform/http/security-headers';
import { registerJobHandlers } from './platform/jobs/job-handlers';
import { JobScheduler } from './platform/jobs/job-scheduler';
import { registerAllRoutes } from './routes';
import { RolloverService } from './tasks/rollover-service';

const PORT = container.config.getNumber('PORT', 4000);
const NODE_ENV = container.config.get('NODE_ENV', 'production');
const RATE_LIMIT_RPM = container.config.getNumber('RATE_LIMIT_RPM', DEFAULT_RATE_LIMIT_RPM);

const server = container.httpServer;
const logger = container.logger;

// Initialize the storage layer before serving traffic -- opens the SQLite
// database and runs pending migrations (see ADR-003) so a schema failure
// aborts startup instead of surfacing on the first request.
container.initStorage();
logger.info('Storage initialized', { adapter: container.storageAdapter });

// Wire up WebSocket support
server.setConnectionManager(container.connectionManager);
container.wsManager.start();

// Guards run BEFORE the route handler (can short-circuit)
server.addGuard(createRateLimiterGuard(RATE_LIMIT_RPM));

// Middleware runs AFTER the route handler (mutates the response)
server.use(createSecurityHeadersMiddleware(NODE_ENV));

// Register all resource routes (root greeting, health, metrics, OpenAPI,
// and every /api resource -- all registrations live in routes.ts)
registerAllRoutes(server, container);

// Background jobs (v0.8.0, ADR-002): register handlers, schedule recurring
// work (catching up runs missed while the server was down), then start the
// poll loop.
const rolloverService = new RolloverService(container.taskRepository, container.dateProvider);
const jobScheduler = new JobScheduler(
    container.jobQueue,
    container.userPreferencesRepository,
    container.dateProvider,
    container.logger,
);
registerJobHandlers(container.jobRunner, {
    rolloverService,
    taskRepository: container.taskRepository,
    scheduler: jobScheduler,
    dateProvider: container.dateProvider,
    logger: container.logger,
});
await jobScheduler.ensureRolloverScheduled();
await jobScheduler.ensurePurgeScheduled();
await container.jobRunner.start();

await server.start(PORT);
const port = server.getPort();
if (port === null) throw new Error('Server failed to start -- port is null');
logger.info(`Server running at http://localhost:${port}`);
logger.info(`WebSocket available at ws://localhost:${port}`);
logger.info('Startup complete', { nodeEnv: NODE_ENV, rateLimitRpm: RATE_LIMIT_RPM });

// Graceful shutdown (ADR-018): SIGTERM (docker stop / k8s pod end)
// stops the job runner, drains in-flight requests, and closes
// WebSockets before exiting -- rollouts never drop a request or tear
// a socket mid-write. A second signal falls through to the default
// (immediate) termination.
let shuttingDown = false;
async function shutdown(signal: NodeJS.Signals): Promise<void> {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`Received ${signal} -- shutting down gracefully`);
    try {
        await container.jobRunner.stop(); // finish the in-flight job; start none
        await server.stop(); // stop accepting, drain, close WebSockets
        if (container.storageAdapter === 'sqlite') {
            container.sqliteConnection.close();
            logger.info('Storage closed');
        }
        logger.info('Shutdown complete');
        process.exitCode = 0;
    } catch (error) {
        logger.error('Shutdown failed', { error: String(error) });
        process.exitCode = 1;
    }
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
