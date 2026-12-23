/**
 * Routine API routes
 */

import type { Logger } from '@erledigen/shared';
import {
    type AdoptTaskAsRoutineInput,
    API_ROUTES,
    type CreateRoutineInput,
    type UpdateRoutineInput,
    type WsServerEventMap,
} from '@erledigen/shared';
import {
    AdoptTaskAsRoutineSchema,
    CreateRoutineSchema,
    GenerateInstancesSchema,
    ReshapeFutureSchema,
    UpdateRoutineSchema,
} from '../openapi/schemas/routine';
import type { EventBus } from '../platform/events/event-bus';
import { notFoundError } from '../platform/http/error-handler';
import { formatRoutinesAsText } from '../platform/http/formatters';
import type { HttpServer } from '../platform/http/http-server';
import {
    requirePathParam,
    respondNegotiated,
    successResponse,
    withErrorHandling,
} from '../platform/http/route-helpers';
import { parseBody, parseBodyAs } from '../platform/http/validate';
import type { RoutineService } from '../routines/routine-service';

/** Everything the routine routes need, as one object (ADR-029). */
export interface RoutineRouteDeps {
    routineService: RoutineService;
    eventBus: EventBus<WsServerEventMap>;
    logger: Logger;
}

export function registerRoutineRoutes(server: HttpServer, deps: RoutineRouteDeps): void {
    const { routineService, eventBus, logger } = deps;
    // GET /api/routines
    server.route(
        'GET',
        API_ROUTES.ROUTINES,
        withErrorHandling(async req => {
            const tasks = await routineService.listAll();
            return respondNegotiated(req, tasks, formatRoutinesAsText);
        }, logger),
    );

    // POST /api/routines
    server.route(
        'POST',
        API_ROUTES.ROUTINES,
        withErrorHandling(async req => {
            const raw = await req.json<unknown>();
            const input: CreateRoutineInput = parseBodyAs(CreateRoutineSchema, raw);
            const task = await routineService.create(input);
            return successResponse(task, 201);
        }, logger),
    );

    // POST /api/routines/adopt
    // (registered before the :id routes so "adopt" is never treated as
    // an :id path parameter)
    server.route(
        'POST',
        API_ROUTES.ROUTINES_ADOPT_PATTERN,
        withErrorHandling(async req => {
            const originClientId = req.headers['x-client-id'];

            const raw = await req.json<unknown>();
            const input: AdoptTaskAsRoutineInput = parseBodyAs(AdoptTaskAsRoutineSchema, raw);

            const result = await routineService.adoptTaskAsRoutine(input.taskId, input);

            // The stamped task reaches other clients as an update (same
            // id, new routine link); the generated instances ride the
            // standard generated event. The new template itself is not
            // broadcast -- matching template creation, which clients
            // discover through their next fetchAll (Routines modal open).
            eventBus.publish('task:updated', { task: result.task }, originClientId);
            eventBus.publish(
                'routine:generated',
                { tasks: result.tasks, routineId: result.routine.id },
                originClientId,
            );
            return successResponse(result, 201);
        }, logger),
    );

    // POST /api/routines/generate-all
    // (registered before the :id routes so "generate-all" is never treated
    // as an :id path parameter)
    server.route(
        'POST',
        API_ROUTES.ROUTINE_GENERATE_ALL_PATTERN,
        withErrorHandling(async req => {
            const originClientId = req.headers['x-client-id'];

            const raw = await req.json<unknown>();
            const { startDate, endDate } = parseBody(GenerateInstancesSchema, raw);

            const generated = await routineService.generateAllInstances(startDate, endDate);
            for (const { routineId, tasks } of generated) {
                eventBus.publish('routine:generated', { tasks, routineId }, originClientId);
            }
            return successResponse(generated);
        }, logger),
    );

    // GET /api/routines/:id
    server.route(
        'GET',
        API_ROUTES.ROUTINE_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.ROUTINE_ROUTE_PATTERN, 'routine task');
            const task = await routineService.getById(id);
            if (!task) throw notFoundError('Routine', id);
            return successResponse(task);
        }, logger),
    );

    // PUT /api/routines/:id
    server.route(
        'PUT',
        API_ROUTES.ROUTINE_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.ROUTINE_ROUTE_PATTERN, 'routine task');
            const raw = await req.json<unknown>();
            const input: UpdateRoutineInput = parseBodyAs(UpdateRoutineSchema, raw);
            const task = await routineService.update(id, input);
            if (!task) throw notFoundError('Routine', id);
            return successResponse(task);
        }, logger),
    );

    // POST /api/routines/:id/generate
    server.route(
        'POST',
        API_ROUTES.ROUTINE_GENERATE_PATTERN,
        withErrorHandling(async req => {
            const originClientId = req.headers['x-client-id'];
            const id = requirePathParam(req, API_ROUTES.ROUTINE_GENERATE_PATTERN, 'routine task');

            const raw = await req.json<unknown>();
            const { startDate, endDate } = parseBody(GenerateInstancesSchema, raw);

            const created = await routineService.generateInstances(id, startDate, endDate);
            eventBus.publish(
                'routine:generated',
                { tasks: created, routineId: id },
                originClientId,
            );
            return successResponse(created);
        }, logger),
    );

    // POST /api/routines/:id/reshape
    // Reshape the future (USER-24): uncompleted instances from the given
    // date go, and the just-saved schedule regenerates them. Completed
    // history is never touched.
    server.route(
        'POST',
        API_ROUTES.ROUTINE_RESHAPE_PATTERN,
        withErrorHandling(async req => {
            const originClientId = req.headers['x-client-id'];
            const id = requirePathParam(req, API_ROUTES.ROUTINE_RESHAPE_PATTERN, 'routine task');

            const raw = await req.json<unknown>();
            const { startDate } = parseBody(ReshapeFutureSchema, raw);

            const result = await routineService.reshapeFutureInstances(id, startDate);
            for (const removed of result.removed) {
                eventBus.publish('task:deleted', { id: removed.id }, originClientId);
            }
            eventBus.publish(
                'routine:generated',
                { tasks: result.created, routineId: id },
                originClientId,
            );
            return successResponse(result);
        }, logger),
    );

    // GET /api/routines/:id/stats
    // Recomputes from the template's instances on read, so the response is
    // always fresh even if a mutation hook missed a refresh.
    server.route(
        'GET',
        API_ROUTES.ROUTINE_STATS_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.ROUTINE_STATS_PATTERN, 'routine task');
            const stats = await routineService.computeStats(id);
            return successResponse(stats);
        }, logger),
    );

    // DELETE /api/routines/:id
    server.route(
        'DELETE',
        API_ROUTES.ROUTINE_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.ROUTINE_ROUTE_PATTERN, 'routine task');
            const deleted = await routineService.delete(id);
            if (!deleted) throw notFoundError('Routine', id);
            return successResponse({ success: true });
        }, logger),
    );
}
