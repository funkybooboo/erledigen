/**
 * OpenAPI schemas: export.
 *
 * ExportQuerySchema validates GET /api/export's query params;
 * ExportSnapshotSchema documents the canonical backup format
 * (ADR-008) so /openapi.json is the format's reference.
 */

import type { ExportSnapshot } from '@erledigen/shared';
import { DEFAULT_CSV_COLUMNS, EXPORT_FORMATS } from '@erledigen/shared';
import { z } from 'zod';
import { registry } from '../registry';
import { DayNoteSchema } from './day-note';
import { HolidaySchema } from './holiday';
import { ProjectSchema } from './project';
import { RecurringTaskSchema } from './recurring-task';
import type { SchemaEquals } from './schema-parity';
import { SomedayListSchema } from './someday-list';
import { SomedayTabSchema } from './someday-tab';
import { TaskSchema } from './task';
import { UserPreferencesSchema } from './user-preferences';

/** Canonical export snapshot (ADR-008) -- the stable JSON backup format. */
export const ExportSnapshotSchema = registry.register(
    'ExportSnapshot',
    z.object({
        format: z.literal('erledigen-export').describe('Format discriminator'),
        version: z.literal(2).describe('Snapshot schema version (ADR-008; v2 = ADR-026)'),
        exportedAt: z.string().describe('ISO 8601 UTC timestamp of the export'),
        tasks: z.array(TaskSchema).describe('Every task, including soft-deleted (trash) rows'),
        somedayTabs: z.array(SomedayTabSchema),
        somedayLists: z.array(SomedayListSchema),
        projects: z.array(ProjectSchema),
        recurringTasks: z.array(RecurringTaskSchema),
        holidays: z
            .array(HolidaySchema)
            .describe(
                'Named calendar dates (v0.9.0); absent in snapshots exported before the entity existed',
            ),
        dayNotes: z
            .array(DayNoteSchema)
            .describe(
                'Day notes (v0.10.0); absent in snapshots exported before the entity existed',
            ),
        userPreferences: UserPreferencesSchema,
    }),
);

// Parity proof: the schema's output IS the shared ExportSnapshot type.
export const _parity: SchemaEquals<typeof ExportSnapshotSchema, ExportSnapshot> = true;

export const ExportQuerySchema = z.object({
    format: z
        .enum(EXPORT_FORMATS)
        .default('json')
        .describe('Export format: json = canonical lossless backup; csv/md/ics are task views'),
    columns: z
        .string()
        .refine(
            value =>
                value.split(',').every(c => (DEFAULT_CSV_COLUMNS as readonly string[]).includes(c)),
            {
                message: `columns must be a comma-separated subset of: ${DEFAULT_CSV_COLUMNS.join(', ')}`,
            },
        )
        .optional()
        .describe('CSV only: comma-separated column subset (ignored by other formats)'),
});
