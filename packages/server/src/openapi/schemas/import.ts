/**
 * OpenAPI schemas: import.
 *
 * ImportQuerySchema validates POST /api/import's query params;
 * ImportResultSchema documents the response shape (ADR-009).
 */

import type { ImportResult } from '@erledigen/shared';
import { CSV_IMPORT_FIELDS, IMPORT_FORMATS } from '@erledigen/shared';
import { z } from 'zod';
import { registry } from '../registry';
import type { SchemaCovers } from './schema-parity';

/** Result summary for POST /api/import (ADR-009). */
export const ImportResultSchema = registry.register(
    'ImportResult',
    z.object({
        mode: z.enum(['restore', 'import']),
        created: z.number().describe('Tasks created (additive import, sub-tasks included)'),
        restored: z
            .object({
                tasks: z.number(),
                somedayTabs: z.number(),
                somedayLists: z.number(),
                projects: z.number(),
                recurringTasks: z.number(),
                holidays: z.number(),
                dayNotes: z
                    .number()
                    .describe('Day notes restored (0 when the snapshot predates v0.10.0)'),
                preferences: z.literal(true),
            })
            .nullable()
            .describe('Entity counts restored from a JSON snapshot (restore mode)'),
        backupPath: z
            .string()
            .nullable()
            .describe('Server-side pre-restore backup path (file-backed storage only)'),
        warnings: z
            .array(z.object({ source: z.number().optional(), message: z.string() }))
            .describe('Non-fatal issues: skipped rows and conversions (capped)'),
    }),
);

// Parity proof: every ImportResult field survives parsing. Covers, not
// equality -- the nested ImportIssue optionals carry zod's undefined idiom.
export const _parity: SchemaCovers<typeof ImportResultSchema, ImportResult> = true;

/**
 * Column mapping for the generic CSV format: comma-separated
 * `field:columnIndex` pairs, e.g. `mapping=text:0,date:2,tags:5`.
 * Index-based so header names with commas or colons cannot break it;
 * omitted fields import as empty. Without a mapping the columns are
 * auto-detected from the header row.
 */
const CsvMappingQuerySchema = z
    .string()
    .refine(
        value =>
            value.split(',').every(pair => {
                const [field, index] = pair.split(':');
                return (
                    (CSV_IMPORT_FIELDS as readonly string[]).includes(field ?? '') &&
                    /^\d+$/.test(index ?? '')
                );
            }),
        {
            message: `mapping must be comma-separated field:columnIndex pairs with fields from: ${CSV_IMPORT_FIELDS.join(', ')}`,
        },
    )
    .optional();

export const ImportQuerySchema = z.object({
    format: z
        .enum(IMPORT_FORMATS)
        .describe(
            "Import source: 'json' restores an Erledigen backup (destructive); the rest import tasks additively",
        ),
    mapping: CsvMappingQuerySchema.describe('CSV only: column mapping (field:columnIndex pairs)'),
});
