/**
 * UserPreferences API routes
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
import type { UserPreferencesRepository } from '../preferences/user-preferences-repository';

export function registerUserPreferencesRoutes(
    server: HttpServer,
    userPreferencesRepo: UserPreferencesRepository,
    logger: Logger,
): void {
    // GET /api/preferences
    server.route(
        'GET',
        API_ROUTES.USER_PREFERENCES,
        withErrorHandling(async req => {
            const prefs = await userPreferencesRepo.get();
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
            const prefs = await userPreferencesRepo.update(input);
            return successResponse(prefs);
        }, logger),
    );
}
