/**
 * Tag API routes
 *
 * Tags are derived from task data - no separate Tag entity.
 */

import type { Logger } from '@erledigen/shared';
import { API_ROUTES, type WsServerEventMap } from '@erledigen/shared';
import { DeleteTagSchema, MergeTagsSchema, RenameTagSchema } from '../openapi/schemas/tag';
import type { EventBus } from '../platform/events/event-bus';
import { formatTagInfoAsText, formatTagsAsText } from '../platform/http/formatters';
import type { HttpServer } from '../platform/http/http-server';
import {
    respondNegotiated,
    successResponse,
    withErrorHandling,
} from '../platform/http/route-helpers';
import { parseBody } from '../platform/http/validate';
import type { TagService } from '../tags/tag-service';

/** Everything the tag routes need, as one object (ADR-029). */
export interface TagRouteDeps {
    tagService: TagService;
    eventBus: EventBus<WsServerEventMap>;
    logger: Logger;
}

export function registerTagRoutes(server: HttpServer, deps: TagRouteDeps): void {
    const { tagService, eventBus, logger } = deps;
    // GET /api/tags
    server.route(
        'GET',
        API_ROUTES.TAGS,
        withErrorHandling(async req => {
            const tags = await tagService.listTags();
            return respondNegotiated(req, tags, formatTagsAsText);
        }, logger),
    );

    // GET /api/tags/info
    server.route(
        'GET',
        API_ROUTES.TAG_INFO,
        withErrorHandling(async req => {
            const info = await tagService.listTagInfo();
            return respondNegotiated(req, info, formatTagInfoAsText);
        }, logger),
    );

    // POST /api/tags/rename
    server.route(
        'POST',
        API_ROUTES.TAG_RENAME,
        withErrorHandling(async req => {
            const originClientId = req.headers['x-client-id'];
            const raw = await req.json<unknown>();
            const { from, to } = parseBody(RenameTagSchema, raw);
            const updated = await tagService.renameTag(from, to);
            eventBus.publish('tag:renamed', { from, to, updated }, originClientId);
            return successResponse({ updated });
        }, logger),
    );

    // POST /api/tags/merge
    server.route(
        'POST',
        API_ROUTES.TAG_MERGE,
        withErrorHandling(async req => {
            const originClientId = req.headers['x-client-id'];
            const raw = await req.json<unknown>();
            const { sources, target } = parseBody(MergeTagsSchema, raw);
            const updated = await tagService.mergeTags(sources, target);
            eventBus.publish('tag:merged', { sources, target, updated }, originClientId);
            return successResponse({ updated });
        }, logger),
    );

    // POST /api/tags/delete -- strip a tag from every task (USER-5; tags
    // derive from tasks, there is no entity to destroy).
    server.route(
        'POST',
        API_ROUTES.TAG_DELETE,
        withErrorHandling(async req => {
            const originClientId = req.headers['x-client-id'];
            const raw = await req.json<unknown>();
            const { name } = parseBody(DeleteTagSchema, raw);
            const updated = await tagService.deleteTag(name);
            eventBus.publish('tag:deleted', { name, updated }, originClientId);
            return successResponse({ updated });
        }, logger),
    );
}
