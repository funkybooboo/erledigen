/**
 * Export format contract (see ADR-008).
 *
 * The JSON export is the canonical, lossless backup format: every
 * entity (tasks including the trash, Someday tabs and lists, projects,
 * routine task templates, holidays, user preferences) round-trips
 * through it.
 * CSV, Markdown, and iCal are derived views of the task list -- readable
 * by other tools, but not backups.
 */

import type { DayNote } from './day-note';
import type { Holiday } from './holiday';
import type { Project } from './project';
import type { Routine } from './routine';
import type { SomedayList } from './someday-list';
import type { SomedayTab } from './someday-tab';
import type { Task } from './task';
import type { UserPreferences } from './user-preferences';

/** Export formats supported by GET /api/export. */
export const EXPORT_FORMATS = ['json', 'csv', 'md', 'ics'] as const;

export type ExportFormat = (typeof EXPORT_FORMATS)[number];

/** File extension and media type per format -- the single source of truth
 *  shared by the export adapters (server) and the download naming (client),
 *  so the two can never drift. */
export const EXPORT_FORMAT_META: Record<ExportFormat, { extension: string; contentType: string }> =
    {
        json: { extension: 'json', contentType: 'application/json' },
        csv: { extension: 'csv', contentType: 'text/csv' },
        md: { extension: 'md', contentType: 'text/markdown' },
        ics: { extension: 'ics', contentType: 'text/calendar' },
    };

/**
 * Canonical export snapshot (ADR-008).
 *
 * Stability commitment: the shape of this object (field names and types
 * listed below) is the documented backup format. New optional fields may
 * be ADDED without a version bump; removing or retyping a field requires
 * a version bump and an import path that understands every released
 * version.
 */
export interface ExportSnapshot {
    /** Discriminator; always 'erledigen-export'. */
    format: 'erledigen-export';
    /** Snapshot schema version (ADR-008; v2 = the v0.16.0 someday/
     *  projects restructure, ADR-026; v3 = the v0.17.0 routines
     *  rename, ADR-012). */
    version: 3;
    /** ISO 8601 UTC timestamp of the export. */
    exportedAt: string;
    /** Every task, INCLUDING soft-deleted (trash) rows. */
    tasks: Task[];
    /** Someday tabs and lists (v0.16.0, USER-16): tabs hold lists,
     *  lists hold the parked, undated tasks. Snapshots exported before
     *  the restructure carry `someDayGroups` instead -- the restore
     *  path maps those forward (ADR-026). */
    somedayTabs: SomedayTab[];
    somedayLists: SomedayList[];
    projects: Project[];
    routines: Routine[];
    /** Named calendar dates (v0.9.0). Snapshots exported before the
     *  entity existed lack this key; the restore adapter reads those
     *  as `[]` (a restore replaces every table -- ADR-009). */
    holidays: Holiday[];
    /** Day notes, the calendar's margin (v0.10.0). Same optional-key
     *  rule as holidays: snapshots exported before v0.10.0 lack this
     *  key and restore with the table emptied. */
    dayNotes: DayNote[];
    userPreferences: UserPreferences;
}
