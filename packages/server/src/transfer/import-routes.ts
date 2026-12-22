/**
 * Import API routes (ADR-009).
 *
 * POST /api/import?format=json|csv|ics|todoist-csv|things-json reads the
 * RAW source document as the request body (the mirror of GET /api/export:
 * what you download is what you can upload), validates it, and writes.
 * The RESPONSE is the standard { data: ImportResult } envelope: only the
 * export endpoint serves raw documents (ADR-008); an import returns a
 * summary.
 *
 * format=json RESTORES: the route broadcasts 'data:restored' so every
 * connected client refetches its world (per-row events cannot describe a
 * wholesale replace). Additive imports broadcast per-task
 * task:created/task:deleted events, consistent with the realtime model.
 */

import {
    API_ROUTES,
    CSV_IMPORT_FIELDS,
    type CsvColumnMapping,
    CsvImporter,
    type CsvImportField,
    type Logger,
    type WsServerEventMap,
} from '@erledigen/shared';
import { ImportQuerySchema } from '../openapi/schemas/import';
import type { EventBus } from '../platform/events/event-bus';
import type { HttpServer } from '../platform/http/http-server';
import { withErrorHandling } from '../platform/http/route-helpers';
import { parseQuery } from '../platform/http/validate';
import type { ImportService } from '../transfer/import-service';

/** Parse `field:columnIndex,field:columnIndex` into a column mapping of
 *  header NAMES (the adapter maps by name). Column indexes survive
 *  header cells containing commas because the header row is parsed
 *  RFC 4180-style, not naively split. */
function parseMappingParam(raw: string, header: readonly string[]): CsvColumnMapping {
    const mapping: CsvColumnMapping = {};
    for (const pair of raw.split(',')) {
        const separator = pair.indexOf(':');
        if (separator === -1) continue;
        // ADR-030: user-supplied field names are checked against the
        // real field list, not cast into it -- junk pairs are skipped,
        // never typed as fields the importer does not know. (The one
        // cast widens the CONSTANT's needle type, the safe direction;
        // the input stays a plain string until it earns the union.)
        const field = pair.slice(0, separator);
        if (!(CSV_IMPORT_FIELDS as readonly string[]).includes(field)) continue;
        const index = Number.parseInt(pair.slice(separator + 1), 10);
        mapping[field as CsvImportField] = header[index] ?? null;
    }
    return mapping;
}

/** Everything the import routes need, as one object (ADR-029). */
export interface ImportRouteDeps {
    importService: ImportService;
    eventBus: EventBus<WsServerEventMap>;
    logger: Logger;
}

export function registerImportRoutes(server: HttpServer, deps: ImportRouteDeps): void {
    const { importService, eventBus, logger } = deps;
    // POST /api/import?format=...&mapping=field:idx,...
    server.route(
        'POST',
        API_ROUTES.IMPORT,
        withErrorHandling(async req => {
            const query = parseQuery(ImportQuerySchema, req.url);
            const source = await req.text();
            const originClientId = req.headers['x-client-id'];

            if (query.format === 'json') {
                const result = await importService.restore(source);
                eventBus.publish('data:restored', { restored: result.restored }, originClientId);
                return { status: 200, headers: {}, body: { data: result } };
            }

            // The query validated the mapping tokens (field:columnIndex);
            // CsvImporter maps by column NAME, so translate indexes
            // through the parsed header row.
            const header = CsvImporter.readHeader(source);
            const mapping = query.mapping ? parseMappingParam(query.mapping, header) : undefined;

            const { result, createdTasks, canceledIds } = await importService.importTasks(
                query.format,
                source,
                mapping,
            );
            for (const task of createdTasks) {
                eventBus.publish('task:created', { task }, originClientId);
            }
            for (const id of canceledIds) {
                eventBus.publish('task:deleted', { id }, originClientId);
            }
            return { status: 200, headers: {}, body: { data: result } };
        }, logger),
    );
}
