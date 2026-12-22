/**
 * DayNote API routes (v0.10.0): the paper calendar's margin.
 *
 * The HTTP layer for day notes: parse, call the service, publish the
 * event. No repository access (ADR-029).
 */

import type { Logger } from '@erledigen/shared';
import {
    API_ROUTES,
    BadRequestError,
    type UpsertDayNoteInput,
    type WsServerEventMap,
} from '@erledigen/shared';
import type { DayNoteService } from '../day-notes/day-note-service';
import { dayNoteDateParams, UpsertDayNoteSchema } from '../openapi/schemas/day-note';
import type { EventBus } from '../platform/events/event-bus';
import { notFoundError } from '../platform/http/error-handler';
import { formatDayNotesAsText } from '../platform/http/formatters';
import type { HttpServer } from '../platform/http/http-server';
import {
    requirePathParam,
    respondNegotiated,
    successResponse,
    withErrorHandling,
} from '../platform/http/route-helpers';
import type { HttpRequest } from '../platform/http/types';
import { parseBodyAs } from '../platform/http/validate';

/** Everything the day-note routes need, as one object (ADR-029). */
export interface DayNoteRouteDeps {
    dayNoteService: DayNoteService;
    eventBus: EventBus<WsServerEventMap>;
    logger: Logger;
}

export function registerDayNoteRoutes(server: HttpServer, deps: DayNoteRouteDeps): void {
    const { dayNoteService, eventBus, logger } = deps;

    // GET /api/day-notes -- every note, in date order
    server.route(
        'GET',
        API_ROUTES.DAY_NOTES,
        withErrorHandling(async req => {
            const dayNotes = await dayNoteService.listAll();
            return respondNegotiated(req, dayNotes, formatDayNotesAsText);
        }, logger),
    );

    // GET /api/day-notes/:date
    server.route(
        'GET',
        API_ROUTES.DAY_NOTE_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const date = requireDayNoteDate(req);
            const dayNote = await dayNoteService.getByDate(date);
            if (!dayNote) throw notFoundError('Day note', date);
            return successResponse(dayNote);
        }, logger),
    );

    // PUT /api/day-notes/:date -- upsert
    server.route(
        'PUT',
        API_ROUTES.DAY_NOTE_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const date = requireDayNoteDate(req);
            const originClientId = req.headers['x-client-id'];
            const raw = await req.json<unknown>();
            const input: UpsertDayNoteInput = parseBodyAs(UpsertDayNoteSchema, raw);
            const { dayNote, created } = await dayNoteService.upsert(date, input);
            eventBus.publish(
                created ? 'dayNote:created' : 'dayNote:updated',
                { dayNote },
                originClientId,
            );
            return successResponse(dayNote);
        }, logger),
    );

    // DELETE /api/day-notes/:date
    server.route(
        'DELETE',
        API_ROUTES.DAY_NOTE_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const date = requireDayNoteDate(req);
            const originClientId = req.headers['x-client-id'];
            const deleted = await dayNoteService.delete(date);
            if (!deleted) throw notFoundError('Day note', date);
            eventBus.publish('dayNote:deleted', { date }, originClientId);
            return successResponse({ success: true });
        }, logger),
    );
}

/** The :date path param, validated against the shared yyyy-MM-dd shape
 *  (day notes are addressed by date, never by internal id). A malformed
 *  date is a bad request, not a missing row. */
function requireDayNoteDate(req: HttpRequest): string {
    const date = requirePathParam(req, API_ROUTES.DAY_NOTE_ROUTE_PATTERN, 'date');
    if (!dayNoteDateParams.safeParse({ date }).success) {
        throw new BadRequestError('Date must be a yyyy-MM-dd string');
    }
    return date;
}
