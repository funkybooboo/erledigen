/**
 * SomedayList API routes (USER-16, ADR-011)
 */

import type { Logger } from '@erledigen/shared';
import {
    API_ROUTES,
    type CreateSomedayListInput,
    type UpdateSomedayListInput,
    type WsServerEventMap,
} from '@erledigen/shared';
import { CreateSomedayListSchema, UpdateSomedayListSchema } from '../openapi/schemas/someday-list';
import type { EventBus } from '../platform/events/event-bus';
import { notFoundError } from '../platform/http/error-handler';
import { formatListsAsText } from '../platform/http/formatters';
import type { HttpServer } from '../platform/http/http-server';
import {
    requirePathParam,
    respondNegotiated,
    successResponse,
    withErrorHandling,
} from '../platform/http/route-helpers';
import { parseBodyAs } from '../platform/http/validate';
import type { SomedayListService } from '../someday/someday-list-service';

/** Everything the Someday-list routes need, as one object (ADR-022). */
export interface SomedayListRouteDeps {
    somedayListService: SomedayListService;
    eventBus: EventBus<WsServerEventMap>;
    logger: Logger;
}

export function registerSomedayListRoutes(server: HttpServer, deps: SomedayListRouteDeps): void {
    const { somedayListService, eventBus, logger } = deps;

    // GET /api/someday-lists
    server.route(
        'GET',
        API_ROUTES.SOMEDAY_LISTS,
        withErrorHandling(async req => {
            const lists = await somedayListService.listAll();
            return respondNegotiated(req, lists, formatListsAsText);
        }, logger),
    );

    // POST /api/someday-lists
    server.route(
        'POST',
        API_ROUTES.SOMEDAY_LISTS,
        withErrorHandling(async req => {
            const originClientId = req.headers['x-client-id'];
            const raw = await req.json<unknown>();
            const input: CreateSomedayListInput = parseBodyAs(CreateSomedayListSchema, raw);
            const list = await somedayListService.create(input);
            eventBus.publish('somedayList:created', { list }, originClientId);
            return successResponse(list, 201);
        }, logger),
    );

    // GET /api/someday-lists/:id
    server.route(
        'GET',
        API_ROUTES.SOMEDAY_LIST_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.SOMEDAY_LIST_ROUTE_PATTERN, 'list');
            const list = await somedayListService.getById(id);
            if (!list) throw notFoundError('SomedayList', id);
            return successResponse(list);
        }, logger),
    );

    // PUT /api/someday-lists/:id
    server.route(
        'PUT',
        API_ROUTES.SOMEDAY_LIST_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.SOMEDAY_LIST_ROUTE_PATTERN, 'list');
            const originClientId = req.headers['x-client-id'];
            const raw = await req.json<unknown>();
            const input: UpdateSomedayListInput = parseBodyAs(UpdateSomedayListSchema, raw);
            const list = await somedayListService.update(id, input);
            if (!list) throw notFoundError('SomedayList', id);
            eventBus.publish('somedayList:updated', { list }, originClientId);
            return successResponse(list);
        }, logger),
    );

    // DELETE /api/someday-lists/:id
    server.route(
        'DELETE',
        API_ROUTES.SOMEDAY_LIST_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.SOMEDAY_LIST_ROUTE_PATTERN, 'list');
            const originClientId = req.headers['x-client-id'];
            const deleted = await somedayListService.delete(id);
            if (!deleted) throw notFoundError('SomedayList', id);
            eventBus.publish('somedayList:deleted', { id }, originClientId);
            return successResponse({ success: true });
        }, logger),
    );
}
