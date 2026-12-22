/**
 * Task API routes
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
import type { RecurringTaskService } from '../routines/recurring-task-service';
import type { TaskRepository } from '../tasks/task-repository';
import type { TaskService } from '../tasks/task-service';

export function registerTaskRoutes(
    server: HttpServer,
    taskRepo: TaskRepository,
    taskService: TaskService,
    eventBus: EventBus<WsServerEventMap>,
    logger: Logger,
    recurringTaskService: RecurringTaskService,
): void {
    /** Refresh habit streak stats for a task's template. Stats failures
     *  must never break the task mutation that triggered them. */
    const refreshStats = (recurringTaskId: string | null): void => {
        if (!recurringTaskId) return;
        recurringTaskService.computeStats(recurringTaskId).catch(error => {
            logger.warn('Failed to refresh recurring task stats', { error, recurringTaskId });
        });
    };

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
            // Collect affected templates BEFORE the purge empties the trash:
            // purged instances no longer count for streaks, so their stats
            // must refresh -- same as the single-delete route below.
            const trashed = await taskRepo.findDeleted();
            const affected = [
                ...new Set(trashed.flatMap(t => (t.recurringTaskId ? [t.recurringTaskId] : []))),
            ];
            const purged = await taskService.purge();
            for (const recurringTaskId of affected) {
                refreshStats(recurringTaskId);
            }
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
            const task = await taskRepo.restore(id);
            if (!task) throw notFoundError('Task', id);
            refreshStats(task.recurringTaskId);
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
            const task = await taskRepo.findById(id);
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
            refreshStats(task.recurringTaskId);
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
            // Capture the template link before the instance disappears from
            // the active set (deleted instances no longer count for streaks).
            const existing = await taskRepo.findById(id);
            const deleted = await taskRepo.delete(id);
            if (!deleted) throw notFoundError('Task', id);
            refreshStats(existing?.recurringTaskId ?? null);
            eventBus.publish('task:deleted', { id }, originClientId);
            return successResponse({ success: true });
        }, logger),
    );
}
