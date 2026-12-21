/**
 * JsonRestoreImportAdapter -- parses an Erledigen export snapshot for a
 * destructive restore (ADR-008/ADR-009).
 *
 * Accepts every RELEASED snapshot version (ADR-008: exports are written
 * years before they are read). Version 1 documents are mapped forward
 * onto the version-2 model before validation (ADR-026): Someday groups
 * become lists under one default tab, the group tags are dropped, and
 * `someDayGroupId` reads as `somedayListId`.
 *
 * Validation is strict: a restore rewrites every table, so the snapshot
 * must be a complete, self-consistent document before the service wipes
 * anything. Row-level problems are FATAL here (unlike the additive
 * import adapters, which skip bad rows and warn) -- a half-restored
 * backup silently violates the lossless contract.
 */

import { DEFAULT_SOMEDAY_TAB_ID } from '../../constants';
import type { DayNote } from '../../types/dayNote';
import type { ExportSnapshot } from '../../types/export';
import type { Holiday } from '../../types/holiday';
import type { Project } from '../../types/project';
import type { RecurringTask } from '../../types/recurringTask';
import type { SomedayList } from '../../types/somedayList';
import type { SomedayTab } from '../../types/somedayTab';
import type { Task } from '../../types/task';
import type { ActiveFilters, UserPreferences } from '../../types/userPreferences';
import { normalizeActiveFilters } from '../../types/userPreferences';
import type { ImportAdapter } from './ImportAdapter';
import { ImportValidationError } from './ImportValidationError';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T/;

type Parsed = Partial<Record<keyof ExportSnapshot, unknown>>;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
    return Array.isArray(value) && value.every(v => typeof v === 'string');
}

function optionalString(value: unknown): boolean {
    return value === null || typeof value === 'string';
}

/** Snapshot rows are validated with every key OPTIONAL and typed
 *  `unknown` -- named optional keys avoid index-signature access
 *  (noPropertyAccessFromIndexSignature) while keeping the checks
 *  exhaustive per field. */
interface TaskRow {
    id?: unknown;
    text?: unknown;
    notes?: unknown;
    completed?: unknown;
    date?: unknown;
    createdAt?: unknown;
    updatedAt?: unknown;
    tags?: unknown;
    parentId?: unknown;
    rolloverEnabled?: unknown;
    somedayListId?: unknown;
    position?: unknown;
    state?: unknown;
    recurringTaskId?: unknown;
    instanceDate?: unknown;
    originalScheduledDate?: unknown;
    daysLate?: unknown;
    dependsOn?: unknown;
    startTime?: unknown;
    endTime?: unknown;
    reminder?: unknown;
    deletedAt?: unknown;
}

interface SomedayTabRow {
    id?: unknown;
    name?: unknown;
    position?: unknown;
    projectTag?: unknown;
    createdAt?: unknown;
}

interface SomedayListRow {
    id?: unknown;
    tabId?: unknown;
    name?: unknown;
    position?: unknown;
    createdAt?: unknown;
}

/** A version-1 Someday group row (mapped forward, ADR-026). */
interface SomeDayGroupV1Row {
    id?: unknown;
    name?: unknown;
    description?: unknown;
    tag?: unknown;
    position?: unknown;
    createdAt?: unknown;
}

interface ProjectRow {
    id?: unknown;
    name?: unknown;
    tag?: unknown;
    description?: unknown;
    startDate?: unknown;
    dueDate?: unknown;
    /** v0.15 and earlier documents carry it; the v0.16.0 model dropped
     *  it (ADR-011) -- tolerated, ignored. */
    isActive?: unknown;
    /** v2 snapshots written before the hill existed (USER-17) lack it. */
    hillPosition?: unknown;
    createdAt?: unknown;
    completedAt?: unknown;
}

interface RecurringTaskRow {
    id?: unknown;
    text?: unknown;
    notes?: unknown;
    tags?: unknown;
    frequency?: unknown;
    interval?: unknown;
    daysOfWeek?: unknown;
    dayOfMonth?: unknown;
    startDate?: unknown;
    endDate?: unknown;
    rolloverEnabled?: unknown;
    startTime?: unknown;
    createdAt?: unknown;
    updatedAt?: unknown;
}

interface PreferencesRow {
    theme?: unknown;
    locale?: unknown;
    someDayPanelWidth?: unknown;
    someDayPanelCollapsed?: unknown;
    someDayPanelLastOpenWidth?: unknown;
    rolloverEnabled?: unknown;
    rolloverTriggerTime?: unknown;
    showEmptyDays?: unknown;
    deleteConfirmation?: unknown;
    activeFilters?: unknown;
    tagKinds?: unknown;
    tagKindMap?: unknown;
    timeFormat?: unknown;
    updatedAt?: unknown;
}

interface HolidayRow {
    id?: unknown;
    name?: unknown;
    date?: unknown;
    createdAt?: unknown;
}

interface DayNoteRow {
    id?: unknown;
    date?: unknown;
    notes?: unknown;
    createdAt?: unknown;
    updatedAt?: unknown;
}

function validateHoliday(holiday: unknown, index: number): Holiday {
    const where = `holidays[${index}]`;
    const fail = (msg: string): never => {
        throw new ImportValidationError(`Invalid snapshot: ${where}: ${msg}`);
    };
    if (!isRecord(holiday)) fail('expected a holiday object');
    const h = holiday as HolidayRow;
    if (typeof h.id !== 'string' || h.id === '') fail('id must be a non-empty string');
    if (typeof h.name !== 'string' || h.name === '') fail('name must be a non-empty string');
    if (typeof h.date !== 'string' || !ISO_DATE.test(h.date))
        fail('date must be a yyyy-MM-dd string');
    if (typeof h.createdAt !== 'string' || !ISO_TIMESTAMP.test(h.createdAt))
        fail('createdAt must be an ISO 8601 timestamp');
    return holiday as Holiday;
}

function validateDayNote(dayNote: unknown, index: number): DayNote {
    const where = `dayNotes[${index}]`;
    const fail = (msg: string): never => {
        throw new ImportValidationError(`Invalid snapshot: ${where}: ${msg}`);
    };
    if (!isRecord(dayNote)) fail('expected a day note object');
    const n = dayNote as DayNoteRow;
    if (typeof n.id !== 'string' || n.id === '') fail('id must be a non-empty string');
    if (typeof n.date !== 'string' || !ISO_DATE.test(n.date))
        fail('date must be a yyyy-MM-dd string');
    if (typeof n.notes !== 'string') fail('notes must be a string');
    if (typeof n.createdAt !== 'string' || !ISO_TIMESTAMP.test(n.createdAt))
        fail('createdAt must be an ISO 8601 timestamp');
    if (typeof n.updatedAt !== 'string' || !ISO_TIMESTAMP.test(n.updatedAt))
        fail('updatedAt must be an ISO 8601 timestamp');
    return dayNote as DayNote;
}

function validateTask(task: unknown, index: number): Task {
    const where = `tasks[${index}]`;
    const fail = (msg: string): never => {
        throw new ImportValidationError(`Invalid snapshot: ${where}: ${msg}`);
    };
    if (!isRecord(task)) fail('expected a task object');
    const t = task as TaskRow;

    if (typeof t.id !== 'string' || t.id === '') fail('id must be a non-empty string');
    if (typeof t.text !== 'string' || t.text === '') fail('text must be a non-empty string');
    if (typeof t.completed !== 'boolean') fail('completed must be a boolean');
    if (t.date != null && (typeof t.date !== 'string' || !ISO_DATE.test(t.date)))
        fail('date must be null or a yyyy-MM-dd string');
    if (typeof t.createdAt !== 'string' || !ISO_TIMESTAMP.test(t.createdAt))
        fail('createdAt must be an ISO 8601 timestamp');
    if (typeof t.updatedAt !== 'string' || !ISO_TIMESTAMP.test(t.updatedAt))
        fail('updatedAt must be an ISO 8601 timestamp');
    if (!isStringArray(t.tags)) fail('tags must be an array of strings');
    if (!optionalString(t.notes)) fail('notes must be null or a string');
    if (!optionalString(t.parentId)) fail('parentId must be null or a string');
    if (!optionalString(t.somedayListId)) fail('somedayListId must be null or a string');
    if (!optionalString(t.recurringTaskId)) fail('recurringTaskId must be null or a string');
    if (!optionalString(t.instanceDate)) fail('instanceDate must be null or a string');
    if (!optionalString(t.originalScheduledDate))
        fail('originalScheduledDate must be null or a string');
    if (!optionalString(t.dependsOn)) fail('dependsOn must be null or a string');
    if (typeof t.rolloverEnabled !== 'boolean') fail('rolloverEnabled must be a boolean');
    if (typeof t.daysLate !== 'number') fail('daysLate must be a number');
    if (t.position != null && typeof t.position !== 'number')
        fail('position must be null or a number');
    if (t.state != null && !['ready', 'scheduled', 'done'].includes(t.state as string))
        fail("state must be null, 'ready', 'scheduled', or 'done'");
    if (t.startTime != null && (typeof t.startTime !== 'string' || !TIME.test(t.startTime)))
        fail('startTime must be null or an HH:MM string');
    if (t.endTime != null && (typeof t.endTime !== 'string' || !TIME.test(t.endTime)))
        fail('endTime must be null or an HH:MM string');
    if (
        t.deletedAt != null &&
        (typeof t.deletedAt !== 'string' || !ISO_TIMESTAMP.test(t.deletedAt))
    )
        fail('deletedAt must be null or an ISO 8601 timestamp');
    if (t.reminder != null) {
        if (!isRecord(t.reminder)) fail('reminder must be null or an object');
        const r = t.reminder as { time?: unknown; channels?: unknown };
        if (typeof r.time !== 'string' || !TIME.test(r.time))
            fail('reminder.time must be an HH:MM string');
        if (!Array.isArray(r.channels) || !r.channels.every(c => c === 'push' || c === 'email'))
            fail("reminder.channels must only contain 'push' or 'email'");
    }

    // Normalize the optional shape: missing optional keys read as null
    // (forward-compatible with additive snapshot changes per ADR-008).
    return {
        ...(task as Task),
        notes: (t.notes as string | null) ?? null,
        parentId: (t.parentId as string | null) ?? null,
        somedayListId: (t.somedayListId as string | null) ?? null,
        recurringTaskId: (t.recurringTaskId as string | null) ?? null,
        instanceDate: (t.instanceDate as string | null) ?? null,
        originalScheduledDate: (t.originalScheduledDate as string | null) ?? null,
        dependsOn: (t.dependsOn as string | null) ?? null,
        position: (t.position as number | null) ?? null,
        state: (t.state as Task['state']) ?? null,
        startTime: (t.startTime as string | null) ?? null,
        endTime: (t.endTime as string | null) ?? null,
        reminder: (t.reminder as Task['reminder']) ?? null,
        deletedAt: (t.deletedAt as string | null) ?? null,
    };
}

function validateSomedayTab(tab: unknown, index: number): SomedayTab {
    const where = `somedayTabs[${index}]`;
    const fail = (msg: string): never => {
        throw new ImportValidationError(`Invalid snapshot: ${where}: ${msg}`);
    };
    if (!isRecord(tab)) fail('expected a tab object');
    const t = tab as SomedayTabRow;
    if (typeof t.id !== 'string' || t.id === '') fail('id must be a non-empty string');
    if (typeof t.name !== 'string' || t.name === '') fail('name must be a non-empty string');
    if (typeof t.position !== 'number') fail('position must be a number');
    if (!optionalString(t.projectTag)) fail('projectTag must be null or a string');
    if (typeof t.createdAt !== 'string' || !ISO_TIMESTAMP.test(t.createdAt))
        fail('createdAt must be an ISO 8601 timestamp');
    return tab as unknown as SomedayTab;
}

function validateSomedayList(list: unknown, index: number): SomedayList {
    const where = `somedayLists[${index}]`;
    const fail = (msg: string): never => {
        throw new ImportValidationError(`Invalid snapshot: ${where}: ${msg}`);
    };
    if (!isRecord(list)) fail('expected a list object');
    const l = list as SomedayListRow;
    if (typeof l.id !== 'string' || l.id === '') fail('id must be a non-empty string');
    if (typeof l.tabId !== 'string' || l.tabId === '') fail('tabId must be a non-empty string');
    if (typeof l.name !== 'string' || l.name === '') fail('name must be a non-empty string');
    if (typeof l.position !== 'number') fail('position must be a number');
    if (typeof l.createdAt !== 'string' || !ISO_TIMESTAMP.test(l.createdAt))
        fail('createdAt must be an ISO 8601 timestamp');
    return list as unknown as SomedayList;
}

function validateProject(project: unknown, index: number): Project {
    const where = `projects[${index}]`;
    if (!isRecord(project)) {
        throw new ImportValidationError(`Invalid snapshot: ${where}: expected a project object`);
    }
    const p = project as ProjectRow;
    if (typeof p.id !== 'string' || p.id === '')
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: id must be a non-empty string`,
        );
    if (typeof p.name !== 'string' || p.name === '')
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: name must be a non-empty string`,
        );
    if (typeof p.tag !== 'string' || p.tag === '')
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: tag must be a non-empty string`,
        );
    if (typeof p.createdAt !== 'string' || !ISO_TIMESTAMP.test(p.createdAt))
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: createdAt must be an ISO 8601 timestamp`,
        );
    if (
        !optionalString(p.description) ||
        !optionalString(p.startDate) ||
        !optionalString(p.dueDate) ||
        !optionalString(p.completedAt)
    )
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: description/startDate/dueDate/completedAt must be null or strings`,
        );
    if (
        p.hillPosition != null &&
        (typeof p.hillPosition !== 'number' ||
            !Number.isInteger(p.hillPosition) ||
            p.hillPosition < 0 ||
            p.hillPosition > 100)
    )
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: hillPosition must be an integer between 0 and 100`,
        );
    // Normalize the additive shape: a snapshot without the hill reads 0.
    return { ...(project as object), hillPosition: p.hillPosition ?? 0 } as Project;
}

function validateRecurringTask(rt: unknown, index: number): RecurringTask {
    const where = `recurringTasks[${index}]`;
    if (!isRecord(rt)) {
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: expected a recurring task object`,
        );
    }
    const r = rt as RecurringTaskRow;
    if (typeof r.id !== 'string' || r.id === '')
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: id must be a non-empty string`,
        );
    if (typeof r.text !== 'string' || r.text === '')
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: text must be a non-empty string`,
        );
    if (!isStringArray(r.tags))
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: tags must be an array of strings`,
        );
    if (typeof r.frequency !== 'string')
        throw new ImportValidationError(`Invalid snapshot: ${where}: frequency must be a string`);
    if (typeof r.interval !== 'number' || !Number.isInteger(r.interval) || r.interval < 1)
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: interval must be a positive integer`,
        );
    if (r.daysOfWeek !== null && r.daysOfWeek !== undefined && !Array.isArray(r.daysOfWeek))
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: daysOfWeek must be null or an array`,
        );
    if (r.dayOfMonth !== null && r.dayOfMonth !== undefined && typeof r.dayOfMonth !== 'number')
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: dayOfMonth must be null or a number`,
        );
    if (typeof r.startDate !== 'string' || !ISO_DATE.test(r.startDate))
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: startDate must be a yyyy-MM-dd string`,
        );
    if (!optionalString(r.endDate))
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: endDate must be null or a string`,
        );
    if (typeof r.rolloverEnabled !== 'boolean')
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: rolloverEnabled must be a boolean`,
        );
    if (
        r.startTime !== null &&
        r.startTime !== undefined &&
        (typeof r.startTime !== 'string' || !TIME.test(r.startTime))
    )
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: startTime must be null or an HH:MM string`,
        );
    if (typeof r.createdAt !== 'string' || !ISO_TIMESTAMP.test(r.createdAt))
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: createdAt must be an ISO 8601 timestamp`,
        );
    if (typeof r.updatedAt !== 'string' || !ISO_TIMESTAMP.test(r.updatedAt))
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: updatedAt must be an ISO 8601 timestamp`,
        );
    return rt as unknown as RecurringTask;
}

function validateUserPreferences(prefs: unknown): UserPreferences {
    if (!isRecord(prefs)) {
        throw new ImportValidationError('Invalid snapshot: userPreferences must be an object');
    }
    const p = prefs as PreferencesRow;
    const required = [
        'theme',
        'locale',
        'someDayPanelWidth',
        'someDayPanelCollapsed',
        'someDayPanelLastOpenWidth',
        'rolloverEnabled',
        'rolloverTriggerTime',
        'showEmptyDays',
        'deleteConfirmation',
        'activeFilters',
        'tagKinds',
        'tagKindMap',
        'timeFormat',
        'updatedAt',
    ];
    const missing = required.filter(key => !(key in p));
    if (missing.length > 0) {
        throw new ImportValidationError(
            `Invalid snapshot: userPreferences is missing: ${missing.join(', ')}`,
        );
    }
    // Snapshots exported before activeFilters grew sortMode/dateFrom/dateTo
    // restore with those fields defaulted (the same normalization the
    // repos apply), so an old backup keeps restoring on newer servers.
    (p as { activeFilters: unknown }).activeFilters = normalizeActiveFilters(
        (p as { activeFilters: Partial<ActiveFilters> }).activeFilters,
    );
    return prefs as unknown as UserPreferences;
}

/** Cross-entity references must resolve WITHIN the snapshot: after a
 *  restore there is no other data for them to point at. */
function validateReferences(snapshot: ExportSnapshot): void {
    const taskIds = new Set(snapshot.tasks.map(t => t.id));
    const tabIds = new Set(snapshot.somedayTabs.map(t => t.id));
    const listIds = new Set(snapshot.somedayLists.map(l => l.id));
    const recurringIds = new Set(snapshot.recurringTasks.map(r => r.id));

    for (const [index, list] of snapshot.somedayLists.entries()) {
        if (!tabIds.has(list.tabId)) {
            throw new ImportValidationError(
                `Invalid snapshot: somedayLists[${index}] (${list.id}): tabId ${list.tabId} does not exist in the snapshot`,
            );
        }
    }

    for (const [index, task] of snapshot.tasks.entries()) {
        const where = `tasks[${index}] (${task.id})`;
        if (task.parentId !== null && !taskIds.has(task.parentId)) {
            throw new ImportValidationError(
                `Invalid snapshot: ${where}: parentId ${task.parentId} does not exist in the snapshot`,
            );
        }
        if (task.somedayListId !== null && !listIds.has(task.somedayListId)) {
            throw new ImportValidationError(
                `Invalid snapshot: ${where}: somedayListId ${task.somedayListId} does not exist in the snapshot`,
            );
        }
        if (task.recurringTaskId !== null && !recurringIds.has(task.recurringTaskId)) {
            throw new ImportValidationError(
                `Invalid snapshot: ${where}: recurringTaskId ${task.recurringTaskId} does not exist in the snapshot`,
            );
        }
        if (task.dependsOn !== null && !taskIds.has(task.dependsOn)) {
            throw new ImportValidationError(
                `Invalid snapshot: ${where}: dependsOn ${task.dependsOn} does not exist in the snapshot`,
            );
        }
    }
}

/** Map a version-1 document forward onto the version-2 model
 *  (ADR-026): Someday groups become lists under one default tab (ids
 *  preserved, group tags and descriptions dropped), and task
 *  `someDayGroupId` reads as `somedayListId`. */
function mapV1Forward(doc: Parsed & { someDayGroups?: unknown }, exportedAt: string): Parsed {
    if (!Array.isArray(doc.someDayGroups)) {
        throw new ImportValidationError('Invalid snapshot: someDayGroups must be an array');
    }
    return {
        ...doc,
        somedayTabs: [
            {
                id: DEFAULT_SOMEDAY_TAB_ID,
                name: 'Someday',
                position: 0,
                projectTag: null,
                createdAt: exportedAt,
            },
        ],
        somedayLists: doc.someDayGroups.map(group => {
            const g = group as SomeDayGroupV1Row;
            return {
                id: g.id,
                tabId: DEFAULT_SOMEDAY_TAB_ID,
                name: g.name,
                position: g.position,
                createdAt: g.createdAt,
            };
        }),
        tasks: (Array.isArray(doc.tasks) ? doc.tasks : []).map(task => {
            const t = task as Record<string, unknown> & { someDayGroupId?: unknown };
            const { someDayGroupId, ...rest } = t;
            return { ...rest, somedayListId: someDayGroupId ?? null };
        }),
    };
}

export class JsonRestoreImportAdapter implements ImportAdapter<ExportSnapshot> {
    readonly format = 'json';

    /** Parse and validate an Erledigen export snapshot -- version 1 or
     *  version 2 (v1 documents map forward first, ADR-026). */
    import(source: string): ExportSnapshot {
        let parsed: unknown;
        try {
            parsed = JSON.parse(source);
        } catch {
            throw new ImportValidationError('Not a valid JSON document');
        }
        if (!isRecord(parsed)) {
            throw new ImportValidationError('Expected an Erledigen export snapshot object');
        }
        let doc = parsed as Parsed;

        if (doc.format !== 'erledigen-export') {
            throw new ImportValidationError(
                "Not an Erledigen export: missing format: 'erledigen-export'",
            );
        }
        if (doc.version !== 1 && doc.version !== 2) {
            throw new ImportValidationError(
                `Unsupported export version: ${String(doc.version)} (this server restores versions 1 and 2)`,
            );
        }
        if (typeof doc.exportedAt !== 'string' || !ISO_TIMESTAMP.test(doc.exportedAt)) {
            throw new ImportValidationError(
                'Invalid snapshot: exportedAt must be an ISO 8601 timestamp',
            );
        }
        const exportedAt: string = doc.exportedAt;

        if (doc.version === 1) {
            doc = mapV1Forward(doc, exportedAt);
        }

        if (!Array.isArray(doc.tasks)) {
            throw new ImportValidationError('Invalid snapshot: tasks must be an array');
        }
        if (!Array.isArray(doc.somedayTabs)) {
            throw new ImportValidationError('Invalid snapshot: somedayTabs must be an array');
        }
        if (!Array.isArray(doc.somedayLists)) {
            throw new ImportValidationError('Invalid snapshot: somedayLists must be an array');
        }
        if (!Array.isArray(doc.projects)) {
            throw new ImportValidationError('Invalid snapshot: projects must be an array');
        }
        if (!Array.isArray(doc.recurringTasks)) {
            throw new ImportValidationError('Invalid snapshot: recurringTasks must be an array');
        }
        // Holidays joined the snapshot in v0.9.0 (ADR-008: new optional
        // fields). Older snapshots lack the key entirely; they restore
        // with the table emptied, matching the destructive-replace
        // semantics every other table follows.
        if (doc.holidays !== undefined && !Array.isArray(doc.holidays)) {
            throw new ImportValidationError('Invalid snapshot: holidays must be an array');
        }
        // Day notes joined the snapshot in v0.10.0 (same optional-key
        // rule as holidays: one row per date).
        if (doc.dayNotes !== undefined && !Array.isArray(doc.dayNotes)) {
            throw new ImportValidationError('Invalid snapshot: dayNotes must be an array');
        }

        const snapshot: ExportSnapshot = {
            format: 'erledigen-export',
            version: 2,
            exportedAt,
            tasks: doc.tasks.map(validateTask),
            somedayTabs: doc.somedayTabs.map(validateSomedayTab),
            somedayLists: doc.somedayLists.map(validateSomedayList),
            projects: doc.projects.map(validateProject),
            recurringTasks: doc.recurringTasks.map(validateRecurringTask),
            holidays: (doc.holidays ?? []).map(validateHoliday),
            dayNotes: (doc.dayNotes ?? []).map(validateDayNote),
            userPreferences: validateUserPreferences(doc.userPreferences),
        };

        for (const [kind, ids] of [
            ['task', snapshot.tasks.map(t => t.id)],
            ['somedayTab', snapshot.somedayTabs.map(t => t.id)],
            ['somedayList', snapshot.somedayLists.map(l => l.id)],
            ['project', snapshot.projects.map(p => p.id)],
            ['recurringTask', snapshot.recurringTasks.map(r => r.id)],
            ['holiday', snapshot.holidays.map(h => h.id)],
            ['dayNote', snapshot.dayNotes.map(n => n.date)],
        ] as const) {
            if (new Set(ids).size !== ids.length) {
                throw new ImportValidationError(`Invalid snapshot: duplicate ${kind} ids`);
            }
        }

        validateReferences(snapshot);
        return snapshot;
    }
}
