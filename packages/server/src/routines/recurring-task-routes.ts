/**
 * RecurringTask API routes
 */

import type { Logger } from '@erledigen/shared';
import {
    type AdoptTaskAsRecurringInput,
    API_ROUTES,
    type CreateRecurringTaskInput,
    type UpdateRecurringTaskInput,
    type WsServerEventMap,
} from '@erledigen/shared';
import {
    AdoptTaskAsRecurringSchema,
    CreateRecurringTaskSchema,
    GenerateInstancesSchema,
    UpdateRecurringTaskSchema,
} from '../openapi/schemas/recurring-task';
import type { EventBus } from '../platform/events/event-bus';
import { notFoundError } from '../platform/http/error-handler';
import { formatRecurringTasksAsText } from '../platform/http/formatters';
import type { HttpServer } from '../platform/http/http-server';
import {
    requirePathParam,
    respondNegotiated,
    successResponse,
    withErrorHandling,
} from '../platform/http/route-helpers';
import { parseBody, parseBodyAs } from '../platform/http/validate';
import type { RecurringTaskService } from '../routines/recurring-task-service';

/** Everything the recurring-task routes need, as one object (ADR-029). */
export interface RecurringTaskRouteDeps {
    recurringTaskService: RecurringTaskService;
    eventBus: EventBus<WsServerEventMap>;
    logger: Logger;
}

export function registerRecurringTaskRoutes(
    server: HttpServer,
    deps: RecurringTaskRouteDeps,
): void {
    const { recurringTaskService, eventBus, logger } = deps;
    // GET /api/recurring-tasks
    server.route(
        'GET',
        API_ROUTES.RECURRING_TASKS,
        withErrorHandling(async req => {
            const tasks = await recurringTaskService.listAll();
            return respondNegotiated(req, tasks, formatRecurringTasksAsText);
        }, logger),
    );

    // POST /api/recurring-tasks
    server.route(
        'POST',
        API_ROUTES.RECURRING_TASKS,
        withErrorHandling(async req => {
            const raw = await req.json<unknown>();
            const input: CreateRecurringTaskInput = parseBodyAs(CreateRecurringTaskSchema, raw);
            const task = await recurringTaskService.create(input);
            return successResponse(task, 201);
        }, logger),
    );

    // POST /api/recurring-tasks/adopt
    // (registered before the :id routes so "adopt" is never treated as
    // an :id path parameter)
    server.route(
        'POST',
        API_ROUTES.RECURRING_TASKS_ADOPT_PATTERN,
        withErrorHandling(async req => {
            const originClientId = req.headers['x-client-id'];

            const raw = await req.json<unknown>();
            const input: AdoptTaskAsRecurringInput = parseBodyAs(AdoptTaskAsRecurringSchema, raw);

            const result = await recurringTaskService.adoptTaskAsRecurring(input.taskId, input);

            // The stamped task reaches other clients as an update (same
            // id, new recurring link); the generated instances ride the
            // standard generated event. The new template itself is not
            // broadcast -- matching template creation, which clients
            // discover through their next fetchAll (Habits modal open).
            eventBus.publish('task:updated', { task: result.task }, originClientId);
            eventBus.publish(
                'recurringTask:generated',
                { tasks: result.tasks, recurringTaskId: result.recurringTask.id },
                originClientId,
            );
            return successResponse(result, 201);
        }, logger),
    );

    // POST /api/recurring-tasks/generate-all
    // (registered before the :id routes so "generate-all" is never treated
    // as an :id path parameter)
    server.route(
        'POST',
        API_ROUTES.RECURRING_TASK_GENERATE_ALL_PATTERN,
        withErrorHandling(async req => {
            const originClientId = req.headers['x-client-id'];

            const raw = await req.json<unknown>();
            const { startDate, endDate } = parseBody(GenerateInstancesSchema, raw);

            const generated = await recurringTaskService.generateAllInstances(startDate, endDate);
            for (const { recurringTaskId, tasks } of generated) {
                eventBus.publish(
                    'recurringTask:generated',
                    { tasks, recurringTaskId },
                    originClientId,
                );
            }
            return successResponse(generated);
        }, logger),
    );

    // GET /api/recurring-tasks/:id
    server.route(
        'GET',
        API_ROUTES.RECURRING_TASK_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(
                req,
                API_ROUTES.RECURRING_TASK_ROUTE_PATTERN,
                'recurring task',
            );
            const task = await recurringTaskService.getById(id);
            if (!task) throw notFoundError('RecurringTask', id);
            return successResponse(task);
        }, logger),
    );

    // PUT /api/recurring-tasks/:id
    server.route(
        'PUT',
        API_ROUTES.RECURRING_TASK_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(
                req,
                API_ROUTES.RECURRING_TASK_ROUTE_PATTERN,
                'recurring task',
            );
            const raw = await req.json<unknown>();
            const input: UpdateRecurringTaskInput = parseBodyAs(UpdateRecurringTaskSchema, raw);
            const task = await recurringTaskService.update(id, input);
            if (!task) throw notFoundError('RecurringTask', id);
            return successResponse(task);
        }, logger),
    );

    // POST /api/recurring-tasks/:id/generate
    server.route(
        'POST',
        API_ROUTES.RECURRING_TASK_GENERATE_PATTERN,
        withErrorHandling(async req => {
            const originClientId = req.headers['x-client-id'];
            const id = requirePathParam(
                req,
                API_ROUTES.RECURRING_TASK_GENERATE_PATTERN,
                'recurring task',
            );

            const raw = await req.json<unknown>();
            const { startDate, endDate } = parseBody(GenerateInstancesSchema, raw);

            const created = await recurringTaskService.generateInstances(id, startDate, endDate);
            eventBus.publish(
                'recurringTask:generated',
                { tasks: created, recurringTaskId: id },
                originClientId,
            );
            return successResponse(created);
        }, logger),
    );

    // GET /api/recurring-tasks/:id/stats
    // Recomputes from the template's instances on read, so the response is
    // always fresh even if a mutation hook missed a refresh.
    server.route(
        'GET',
        API_ROUTES.RECURRING_TASK_STATS_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(
                req,
                API_ROUTES.RECURRING_TASK_STATS_PATTERN,
                'recurring task',
            );
            const stats = await recurringTaskService.computeStats(id);
            return successResponse(stats);
        }, logger),
    );

    // DELETE /api/recurring-tasks/:id
    server.route(
        'DELETE',
        API_ROUTES.RECURRING_TASK_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(
                req,
                API_ROUTES.RECURRING_TASK_ROUTE_PATTERN,
                'recurring task',
            );
            const deleted = await recurringTaskService.delete(id);
            if (!deleted) throw notFoundError('RecurringTask', id);
            return successResponse({ success: true });
        }, logger),
    );
}
