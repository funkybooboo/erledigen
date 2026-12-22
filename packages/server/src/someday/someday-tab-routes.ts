/**
 * SomedayTab API routes (USER-16, ADR-011)
 */

import type { Logger } from '@erledigen/shared';
import {
    API_ROUTES,
    BadRequestError,
    type CreateSomedayTabInput,
    DEFAULT_SOMEDAY_TAB_ID,
    type UpdateSomedayTabInput,
    type WsServerEventMap,
} from '@erledigen/shared';
import { CreateSomedayTabSchema, UpdateSomedayTabSchema } from '../openapi/schemas/someday-tab';
import type { EventBus } from '../platform/events/event-bus';
import { notFoundError } from '../platform/http/error-handler';
import { formatTabsAsText } from '../platform/http/formatters';
import type { HttpServer } from '../platform/http/http-server';
import {
    requirePathParam,
    respondNegotiated,
    successResponse,
    withErrorHandling,
} from '../platform/http/route-helpers';
import { parseBodyAs } from '../platform/http/validate';
import type { SomedayTabService } from '../someday/someday-tab-service';

/** Everything the Someday-tab routes need, as one object (ADR-029). */
export interface SomedayTabRouteDeps {
    somedayTabService: SomedayTabService;
    eventBus: EventBus<WsServerEventMap>;
    logger: Logger;
}

export function registerSomedayTabRoutes(server: HttpServer, deps: SomedayTabRouteDeps): void {
    const { somedayTabService, eventBus, logger } = deps;

    // GET /api/someday-tabs
    server.route(
        'GET',
        API_ROUTES.SOMEDAY_TABS,
        withErrorHandling(async req => {
            const tabs = await somedayTabService.listAll();
            return respondNegotiated(req, tabs, formatTabsAsText);
        }, logger),
    );

    // POST /api/someday-tabs
    server.route(
        'POST',
        API_ROUTES.SOMEDAY_TABS,
        withErrorHandling(async req => {
            const originClientId = req.headers['x-client-id'];
            const raw = await req.json<unknown>();
            const input: CreateSomedayTabInput = parseBodyAs(CreateSomedayTabSchema, raw);
            const tab = await somedayTabService.create(input);
            eventBus.publish('somedayTab:created', { tab }, originClientId);
            return successResponse(tab, 201);
        }, logger),
    );

    // GET /api/someday-tabs/:id
    server.route(
        'GET',
        API_ROUTES.SOMEDAY_TAB_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.SOMEDAY_TAB_ROUTE_PATTERN, 'tab');
            const tab = await somedayTabService.getById(id);
            if (!tab) throw notFoundError('SomedayTab', id);
            return successResponse(tab);
        }, logger),
    );

    // PUT /api/someday-tabs/:id
    server.route(
        'PUT',
        API_ROUTES.SOMEDAY_TAB_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.SOMEDAY_TAB_ROUTE_PATTERN, 'tab');
            const originClientId = req.headers['x-client-id'];
            const raw = await req.json<unknown>();
            const input: UpdateSomedayTabInput = parseBodyAs(UpdateSomedayTabSchema, raw);
            const tab = await somedayTabService.update(id, input);
            if (!tab) throw notFoundError('SomedayTab', id);
            eventBus.publish('somedayTab:updated', { tab }, originClientId);
            return successResponse(tab);
        }, logger),
    );

    // DELETE /api/someday-tabs/:id
    server.route(
        'DELETE',
        API_ROUTES.SOMEDAY_TAB_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.SOMEDAY_TAB_ROUTE_PATTERN, 'tab');
            // The default tab is the home of unlisted parked tasks; every
            // install owns it (USER-16, migration 013).
            if (id === DEFAULT_SOMEDAY_TAB_ID) {
                throw new BadRequestError('The default Someday tab cannot be deleted');
            }
            const originClientId = req.headers['x-client-id'];
            const deleted = await somedayTabService.delete(id);
            if (!deleted) throw notFoundError('SomedayTab', id);
            eventBus.publish('somedayTab:deleted', { id }, originClientId);
            return successResponse({ success: true });
        }, logger),
    );
}
