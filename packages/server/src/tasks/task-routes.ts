/**
 * Task API routes -- the HTTP layer for the task domain: parse, call
 * the service, publish the event. No repository access (ADR-022);
 * every mutation's stats orchestration lives in TaskService.
 */

import type { Logger } from '@erledigen/shared';
import {
    API_ROUTES,
    type CreateTaskInput,
    type UpdateTaskInput,
    type WsServerEventMap,
} from '@erledigen/shared';
import { CreateTaskSchema, TaskQuerySchema, UpdateTaskSchema } from '../openapi/schemas/task';
import type { EventBus } from '../platform/events/event-bus';
import { notFoundError } from '../platform/http/error-handler';
import { formatTasksAsText } from '../platform/http/formatters';
import type { HttpServer } from '../platform/http/http-server';
import {
    requirePathParam,
    respondNegotiated,
    successResponse,
    withErrorHandling,
} from '../platform/http/route-helpers';
import { parseBodyAs, parseQuery } from '../platform/http/validate';
import type { TaskService } from './task-service';

/** Everything the task routes need, as one object (the uniform
 *  registration signature -- ADR-022). */
export interface TaskRouteDeps {
    taskService: TaskService;
    eventBus: EventBus<WsServerEventMap>;
    logger: Logger;
}

export function registerTaskRoutes(server: HttpServer, deps: TaskRouteDeps): void {
    const { taskService, eventBus, logger } = deps;

    // GET /api/tasks
    server.route(
        'GET',
        API_ROUTES.TASKS,
        withErrorHandling(async req => {
            const query = parseQuery(TaskQuerySchema, req.url);
            const tasks = await taskService.listTasks(query);
            return respondNegotiated(req, tasks, formatTasksAsText);
        }, logger),
    );

    // POST /api/tasks
    server.route(
        'POST',
        API_ROUTES.TASKS,
        withErrorHandling(async req => {
            const raw = await req.json<unknown>();
            const originClientId = req.headers['x-client-id'];
            const input: CreateTaskInput = parseBodyAs(CreateTaskSchema, raw);
            const task = await taskService.createTask(input);
            eventBus.publish('task:created', { task }, originClientId);
            return successResponse(task, 201);
        }, logger),
    );

    // DELETE /api/tasks/purge (must be before :id to avoid matching "purge" as an id)
    server.route(
        'DELETE',
        API_ROUTES.TASK_PURGE,
        withErrorHandling(async _req => {
            const purged = await taskService.purge();
            return successResponse({ purged });
        }, logger),
    );

    // GET /api/tasks/trash (must be before :id to avoid matching "trash" as an id)
    server.route(
        'GET',
        API_ROUTES.TASK_TRASH,
        withErrorHandling(async _req => {
            const tasks = await taskService.getTrash();
            return successResponse(tasks);
        }, logger),
    );

    // POST /api/tasks/:id/restore
    server.route(
        'POST',
        API_ROUTES.TASK_RESTORE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.TASK_RESTORE_PATTERN, 'task');
            const originClientId = req.headers['x-client-id'];
            const task = await taskService.restoreTask(id);
            if (!task) throw notFoundError('Task', id);
            eventBus.publish('task:restored', { task }, originClientId);
            return successResponse(task);
        }, logger),
    );

    // GET /api/tasks/:id
    server.route(
        'GET',
        API_ROUTES.TASK_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.TASK_ROUTE_PATTERN, 'task');
            const task = await taskService.getTask(id);
            if (!task) throw notFoundError('Task', id);
            return successResponse(task);
        }, logger),
    );

    // PUT /api/tasks/:id
    server.route(
        'PUT',
        API_ROUTES.TASK_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.TASK_ROUTE_PATTERN, 'task');
            const originClientId = req.headers['x-client-id'];
            const raw = await req.json<unknown>();
            const input: UpdateTaskInput = parseBodyAs(UpdateTaskSchema, raw);
            const task = await taskService.updateTask(id, input);
            if (!task) throw notFoundError('Task', id);
            eventBus.publish('task:updated', { task }, originClientId);
            return successResponse(task);
        }, logger),
    );

    // DELETE /api/tasks/:id (soft-delete)
    server.route(
        'DELETE',
        API_ROUTES.TASK_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.TASK_ROUTE_PATTERN, 'task');
            const originClientId = req.headers['x-client-id'];
            const deleted = await taskService.deleteTask(id);
            if (!deleted) throw notFoundError('Task', id);
            eventBus.publish('task:deleted', { id }, originClientId);
            return successResponse({ success: true });
        }, logger),
    );
}
