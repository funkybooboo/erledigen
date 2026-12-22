/**
 * Bun-specific HTTP server implementation
 *
 * Wraps Bun.serve() to provide a clean, framework-agnostic interface.
 * Supports WebSocket upgrades via ConnectionManager injection.
 */

import type { LogContext, Logger, Metrics } from '@erledigen/shared';
import {
    HTTP_REQUEST_DURATION_SECONDS,
    HTTP_REQUESTS_ACTIVE,
    HTTP_REQUESTS_TOTAL,
} from '@erledigen/shared';
import type { ConnectionManager } from '../ws/connection-manager';
import type { HttpServer, HttpServerConfig } from './http-server';
import { pathToRegex } from './path';
import type { Guard, HttpRequest, HttpResponse, Middleware, RouteHandler } from './types';

interface RouteEntry {
    method: string;
    /** The registered route pattern ('/api/tasks/:id') -- metrics label
     *  value after normalization, so dynamic segments don't explode the
     *  label set (see ADR-005). */
    path: string;
    regex: RegExp;
    handler: RouteHandler;
}

let clientCounter = 0;

function generateClientId(): string {
    clientCounter++;
    return `ws_${Date.now()}_${clientCounter}`;
}

/** A trusted request ID: alphanumeric plus - and _ (UUID-safe). Anything
 *  else (or over 64 chars) is replaced -- the value is echoed into response
 *  headers and log lines, so unbounded/injected values must not flow
 *  through (see ADR-004, distributed-tracing acceptance). */
const SAFE_REQUEST_ID = /^[A-Za-z0-9_-]{1,64}$/;

function resolveRequestId(headers: Record<string, string>): string {
    const incoming = headers['x-request-id'];
    if (incoming !== undefined && SAFE_REQUEST_ID.test(incoming)) return incoming;
    return crypto.randomUUID();
}

export class BunHttpServer implements HttpServer {
    private server: ReturnType<typeof Bun.serve> | null = null;
    private routes: RouteEntry[] = [];
    private guards: Guard[] = [];
    private middlewares: Middleware[] = [];
    private config: HttpServerConfig;
    private connectionManager: ConnectionManager | null = null;
    private logger: Logger | null;
    private metrics: Metrics | null;
    /** In-flight HTTP requests -- the drain loop in stop() waits for it
     *  to reach zero (graceful shutdown, ADR-018). */
    private inFlight = 0;
    /** True once stop() has begun: new HTTP requests get a fast 503 so
     *  orchestrators see unready-ness immediately instead of hanging. */
    private draining = false;

    constructor(config: HttpServerConfig = {}) {
        this.logger = config.logger ?? null;
        this.metrics = config.metrics ?? null;
        this.config = {
            corsOrigin: config.corsOrigin || '*',
            corsHeaders: config.corsHeaders || {
                'Access-Control-Allow-Origin': config.corsOrigin || '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
                // X-Client-ID lets the server tag broadcast events with their
                // origin so it can skip echoing them back to the sender.
                // Without it in the allow-list, the browser blocks the
                // preflighted POST and the client id never reaches the server.
                'Access-Control-Allow-Headers': 'Content-Type, X-Client-ID',
            },
        };
    }

    setConnectionManager(cm: ConnectionManager): void {
        this.connectionManager = cm;
    }

    route(method: string, path: string, handler: RouteHandler): void {
        this.routes.push({ method, path, regex: pathToRegex(path), handler });
    }

    addGuard(guard: Guard): void {
        this.guards.push(guard);
    }

    use(middleware: Middleware): void {
        this.middlewares.push(middleware);
    }

    async start(port: number): Promise<void> {
        const cm = this.connectionManager;
        // Captured for the Bun.serve websocket handlers: object-literal
        // methods do not carry this instance's `this`.
        const logger = this.logger;

        if (cm) {
            this.server = Bun.serve({
                port,
                fetch: async (req: Request, server: Bun.Server<Record<string, unknown>>) => {
                    if (req.headers.get('upgrade') === 'websocket') {
                        const clientId = generateClientId();
                        server.upgrade(req, { data: { clientId } });
                        return;
                    }
                    return this.handleHttpRequest(req);
                },
                websocket: {
                    open(ws: Bun.ServerWebSocket<{ clientId: string }>) {
                        cm.add(ws.data.clientId, ws as unknown as WebSocket);
                    },
                    message(
                        ws: Bun.ServerWebSocket<{ clientId: string }>,
                        message: string | Buffer,
                    ) {
                        // Inbound client frames: parsed and classified at
                        // the edge. The app's only client message is the
                        // 30s keepalive -- the receive itself resets idle
                        // timers (Bun's and any proxy's), and no reply is
                        // expected; anything else is logged, never silently
                        // swallowed (there are no server-reactive client
                        // messages today -- mutations ride HTTP).
                        try {
                            const data = JSON.parse(String(message)) as { type?: unknown };
                            if (data.type === 'ws:ping') return;
                            logger?.debug('Unhandled WebSocket message', {
                                clientId: ws.data.clientId,
                                type: typeof data.type === 'string' ? data.type : 'malformed',
                            });
                        } catch {
                            logger?.warn('Malformed WebSocket frame dropped', {
                                clientId: ws.data.clientId,
                            });
                        }
                    },
                    close(ws: Bun.ServerWebSocket<{ clientId: string }>) {
                        cm.remove(ws.data.clientId);
                    },
                },
            });
        } else {
            this.server = Bun.serve({
                port,
                fetch: async (req: Request) => {
                    return this.handleHttpRequest(req);
                },
            });
        }
    }

    private async handleHttpRequest(req: Request): Promise<Response> {
        const url = new URL(req.url);
        const startedAt = performance.now();

        // CORS preflights are pure plumbing (one per cross-origin mutation)
        // -- skip them to keep the access log useful.
        if (req.method === 'OPTIONS') {
            const responseInit: ResponseInit = this.config.corsHeaders
                ? { headers: this.config.corsHeaders }
                : {};
            return new Response(null, responseInit);
        }

        const requestId = resolveRequestId(Object.fromEntries(req.headers.entries()));

        // Draining (SIGTERM received): answer immediately with 503 so
        // load balancers move on; readiness probes report not-ready too.
        if (this.draining) {
            return new Response('Shutting down', { status: 503 });
        }

        // In-flight gauge goes up before any response path can return (and
        // back down in finishRequest), so it tracks requests, not routes.
        this.inFlight++;
        this.metrics?.incrementGauge(HTTP_REQUESTS_ACTIVE, { method: req.method });

        const entry = this.routes.find(r => r.method === req.method && r.regex.test(url.pathname));

        if (!entry) {
            const responseInit: ResponseInit =
                this.config.corsHeaders !== undefined
                    ? {
                          status: 404,
                          headers: { ...this.config.corsHeaders, 'X-Request-Id': requestId },
                      }
                    : { status: 404, headers: { 'X-Request-Id': requestId } };
            this.finishRequest(req.method, url.pathname, 'unmatched', 404, startedAt, requestId);
            return new Response('Not Found', responseInit);
        }

        const httpReq: HttpRequest = {
            method: req.method,
            url: req.url,
            headers: Object.fromEntries(req.headers.entries()),
            requestId,
            json: <T>() => req.json() as Promise<T>,
            text: () => req.text(),
        };

        for (const guard of this.guards) {
            const guardResponse = guard(httpReq);
            if (guardResponse !== null) {
                this.finishRequest(
                    req.method,
                    url.pathname,
                    entry.path,
                    guardResponse.status,
                    startedAt,
                    requestId,
                );
                return this.toNativeResponse(guardResponse, requestId);
            }
        }

        let response = await entry.handler(httpReq);

        for (const middleware of this.middlewares) {
            response = middleware(httpReq, response);
        }

        this.finishRequest(
            req.method,
            url.pathname,
            entry.path,
            response.status,
            startedAt,
            requestId,
        );
        return this.toNativeResponse(response, requestId);
    }

    /**
     * Single exit path for access logging and request metrics (see
     * ADR-004/005). The metrics path label is the registered route pattern
     * (the raw pathname only for unmatched requests), so dynamic segments
     * cannot explode the label set. Covers handler responses, guard
     * short-circuits (e.g. rate limits), and 404s -- none of which route
     * middleware ever sees. Successful requests log at debug; failures
     * at warn so they stand out on stderr even when debug logging is off.
     */
    private finishRequest(
        method: string,
        path: string,
        normalizedPath: string,
        status: number,
        startedAt: number,
        requestId: string,
    ): void {
        // One-decimal milliseconds, without the string round-trip of
        // Number(x.toFixed(1)).
        const durationMs = Math.round((performance.now() - startedAt) * 10) / 10;

        if (this.metrics) {
            this.metrics.incrementCounter(HTTP_REQUESTS_TOTAL, {
                method,
                path: normalizedPath,
                status_code: String(status),
            });
            this.metrics.observeHistogram(
                HTTP_REQUEST_DURATION_SECONDS,
                { method, path: normalizedPath },
                durationMs / 1000,
            );
            this.metrics.decrementGauge(HTTP_REQUESTS_ACTIVE, { method });
        }
        this.inFlight--;

        if (!this.logger) return;
        const context: LogContext = { requestId, method, path, statusCode: status, durationMs };
        if (status >= 400) {
            this.logger.warn(`${method} ${path} -> ${status}`, context);
        } else {
            this.logger.debug(`${method} ${path} -> ${status}`, context);
        }
    }

    async stop(drainMs = 10_000): Promise<void> {
        const server = this.server;
        if (!server) return;
        this.server = null;
        this.draining = true;
        // Stop accepting new connections; in-flight requests finish.
        server.stop();

        // Drain: wait (up to the deadline) for in-flight requests to
        // complete so a rollout never drops one mid-write.
        const deadline = Date.now() + drainMs;
        while (this.inFlight > 0 && Date.now() < deadline) {
            await new Promise(resolve => setTimeout(resolve, 50));
        }

        // Close remaining WebSockets so clients reconnect cleanly to
        // wherever the orchestrator sends them next.
        this.connectionManager?.closeAll();

        // Still-busy past the deadline: force-terminate (k8s kills the
        // process at its own grace period anyway -- this at least closes
        // the sockets before it does).
        if (this.inFlight > 0) {
            server.stop(true);
        }
    }

    getPort(): number | null {
        return this.server?.port ?? null;
    }

    private toNativeResponse(response: HttpResponse, requestId: string): Response {
        const headers = {
            ...this.config.corsHeaders,
            ...response.headers,
            'X-Request-Id': requestId,
        };

        if (typeof response.body === 'object') {
            return Response.json(response.body, {
                status: response.status,
                headers,
            });
        }

        return new Response(response.body, {
            status: response.status,
            headers,
        });
    }
}
