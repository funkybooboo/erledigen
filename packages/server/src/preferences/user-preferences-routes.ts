/**
 * UserPreferences API routes -- the HTTP layer: parse, call the
 * service, respond. No repository access (ADR-022). Preferences
 * changes carry no WS event by design: each client applies its own
 * saves locally; other clients pick changes up on their next read.
 */

import type { Logger } from '@erledigen/shared';
import { API_ROUTES, type UpdateUserPreferencesInput } from '@erledigen/shared';
import { UpdateUserPreferencesSchema } from '../openapi/schemas/user-preferences';
import { formatPreferencesAsText } from '../platform/http/formatters';
import type { HttpServer } from '../platform/http/http-server';
import {
    respondNegotiated,
    successResponse,
    withErrorHandling,
} from '../platform/http/route-helpers';
import { parseBodyAs } from '../platform/http/validate';
import type { UserPreferencesService } from '../preferences/user-preferences-service';

/** Everything the preferences routes need, as one object (ADR-022). */
export interface UserPreferencesRouteDeps {
    preferencesService: UserPreferencesService;
    logger: Logger;
}

export function registerUserPreferencesRoutes(
    server: HttpServer,
    deps: UserPreferencesRouteDeps,
): void {
    const { preferencesService, logger } = deps;

    // GET /api/preferences
    server.route(
        'GET',
        API_ROUTES.USER_PREFERENCES,
        withErrorHandling(async req => {
            const prefs = await preferencesService.get();
            return respondNegotiated(req, prefs, formatPreferencesAsText);
        }, logger),
    );

    // PATCH /api/preferences
    server.route(
        'PATCH',
        API_ROUTES.USER_PREFERENCES,
        withErrorHandling(async req => {
            const raw = await req.json<unknown>();
            const input: UpdateUserPreferencesInput = parseBodyAs(UpdateUserPreferencesSchema, raw);
            const prefs = await preferencesService.update(input);
            return successResponse(prefs);
        }, logger),
    );
}
