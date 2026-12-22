/**
 * Project API routes
 */

import type { Logger } from '@erledigen/shared';
import {
    API_ROUTES,
    type CreateProjectInput,
    type UpdateProjectInput,
    type WsServerEventMap,
} from '@erledigen/shared';
import { CreateProjectSchema, UpdateProjectSchema } from '../openapi/schemas/project';
import type { EventBus } from '../platform/events/event-bus';
import { notFoundError } from '../platform/http/error-handler';
import { formatProjectsAsText } from '../platform/http/formatters';
import type { HttpServer } from '../platform/http/http-server';
import {
    requirePathParam,
    respondNegotiated,
    successResponse,
    withErrorHandling,
} from '../platform/http/route-helpers';
import { parseBodyAs } from '../platform/http/validate';
import type { ProjectService } from '../projects/project-service';

/** Everything the project routes need, as one object (ADR-029). */
export interface ProjectRouteDeps {
    projectService: ProjectService;
    eventBus: EventBus<WsServerEventMap>;
    logger: Logger;
}

export function registerProjectRoutes(server: HttpServer, deps: ProjectRouteDeps): void {
    const { projectService, eventBus, logger } = deps;

    // GET /api/projects
    server.route(
        'GET',
        API_ROUTES.PROJECTS,
        withErrorHandling(async req => {
            const projects = await projectService.listAll();
            return respondNegotiated(req, projects, formatProjectsAsText);
        }, logger),
    );

    // POST /api/projects
    server.route(
        'POST',
        API_ROUTES.PROJECTS,
        withErrorHandling(async req => {
            const originClientId = req.headers['x-client-id'];
            const raw = await req.json<unknown>();
            const input: CreateProjectInput = parseBodyAs(CreateProjectSchema, raw);
            const project = await projectService.create(input);
            eventBus.publish('project:created', { project }, originClientId);
            return successResponse(project, 201);
        }, logger),
    );

    // GET /api/projects/:id
    server.route(
        'GET',
        API_ROUTES.PROJECT_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.PROJECT_ROUTE_PATTERN, 'project');
            const project = await projectService.getById(id);
            if (!project) throw notFoundError('Project', id);
            return successResponse(project);
        }, logger),
    );

    // PUT /api/projects/:id
    server.route(
        'PUT',
        API_ROUTES.PROJECT_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.PROJECT_ROUTE_PATTERN, 'project');
            const originClientId = req.headers['x-client-id'];
            const raw = await req.json<unknown>();
            const input: UpdateProjectInput = parseBodyAs(UpdateProjectSchema, raw);
            const project = await projectService.update(id, input);
            if (!project) throw notFoundError('Project', id);
            eventBus.publish('project:updated', { project }, originClientId);
            return successResponse(project);
        }, logger),
    );

    // DELETE /api/projects/:id
    server.route(
        'DELETE',
        API_ROUTES.PROJECT_ROUTE_PATTERN,
        withErrorHandling(async req => {
            const id = requirePathParam(req, API_ROUTES.PROJECT_ROUTE_PATTERN, 'project');
            const originClientId = req.headers['x-client-id'];
            const deleted = await projectService.delete(id);
            if (!deleted) throw notFoundError('Project', id);
            eventBus.publish('project:deleted', { id }, originClientId);
            return successResponse({ success: true });
        }, logger),
    );
}
