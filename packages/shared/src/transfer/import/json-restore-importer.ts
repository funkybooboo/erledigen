/**
 * JsonRestoreImporter -- parses an Erledigen export snapshot for a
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

import { ROUTINE_MAX_TIMES } from '../../recurrence/parse-recurrence';
import type { DayNote } from '../../types/day-note';
import type { ExportSnapshot } from '../../types/export';
import type { Holiday } from '../../types/holiday';
import type { Project } from '../../types/project';
import type { MonthWeekOrdinal, Routine } from '../../types/routine';

/** The monthWeekOrdinal wire vocabulary (validated, then trusted). */
const MONTH_WEEK_ORDINALS: ReadonlySet<string> = new Set([
    'first',
    'second',
    'third',
    'fourth',
    'last',
]);

import type { SomedayList } from '../../types/someday-list';
import type { SomedayTab } from '../../types/someday-tab';
import { DEFAULT_SOMEDAY_TAB_ID } from '../../types/someday-tab';
import type { Task } from '../../types/task';
import type { UserPreferences } from '../../types/user-preferences';
import {
    isAccent,
    isCompletionAnimation,
    isDeleteConfirmation,
    isFontSize,
    isRolloverTrigger,
    isRowDensity,
    isTheme,
    isTimeFormat,
    normalizeActiveFilters,
    sanitizeShortcutOverrides,
    sanitizeTagColors,
    sanitizeTagKindMap,
    sanitizeTagKinds,
    USER_PREFERENCES_DEFAULTS,
} from '../../types/user-preferences';
import { ImportValidationError } from './import-validation-error';
import type { Importer } from './importer';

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

function optionalString(value: unknown): value is string | null {
    return value === null || typeof value === 'string';
}

/** A routine template's frequency field. */
function isRoutineFrequency(value: unknown): value is Routine['frequency'] {
    return value === 'daily' || value === 'weekly' || value === 'monthly' || value === 'yearly';
}

/** A Task's state field. */
function isTaskState(value: unknown): value is Task['state'] {
    return value === 'ready' || value === 'scheduled' || value === 'done';
}

/** A Task's reminder stub: HH:MM time and push/email channels. */
function isReminder(value: unknown): value is Task['reminder'] {
    if (!isRecord(value)) return false;
    if (typeof value['time'] !== 'string' || !TIME.test(value['time'])) return false;
    return (
        Array.isArray(value['channels']) &&
        value['channels'].every(c => c === 'push' || c === 'email')
    );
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
    routineId?: unknown;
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

interface RoutineRow {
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
    times?: unknown;
    endTime?: unknown;
    monthWeekOrdinal?: unknown;
    position?: unknown;
    paused?: unknown;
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
    const fail: (msg: string) => never = (msg: string) => {
        throw new ImportValidationError(`Invalid snapshot: ${where}: ${msg}`);
    };
    if (!isRecord(holiday)) fail('expected a holiday object');
    const h = holiday as HolidayRow;
    if (typeof h.id !== 'string') fail('id must be a non-empty string');
    if (h.id === '') fail('id must be a non-empty string');
    if (typeof h.name !== 'string') fail('name must be a non-empty string');
    if (h.name === '') fail('name must be a non-empty string');
    if (typeof h.date !== 'string' || !ISO_DATE.test(h.date))
        fail('date must be a yyyy-MM-dd string');
    if (typeof h.createdAt !== 'string' || !ISO_TIMESTAMP.test(h.createdAt))
        fail('createdAt must be an ISO 8601 timestamp');
    // Built from the narrowed fields (no cast on the input): only
    // validated values flow into the restored row.
    return { id: h.id, name: h.name, date: h.date, createdAt: h.createdAt };
}

function validateDayNote(dayNote: unknown, index: number): DayNote {
    const where = `dayNotes[${index}]`;
    const fail: (msg: string) => never = (msg: string) => {
        throw new ImportValidationError(`Invalid snapshot: ${where}: ${msg}`);
    };
    if (!isRecord(dayNote)) fail('expected a day note object');
    const n = dayNote as DayNoteRow;
    if (typeof n.id !== 'string') fail('id must be a non-empty string');
    if (n.id === '') fail('id must be a non-empty string');
    if (typeof n.date !== 'string' || !ISO_DATE.test(n.date))
        fail('date must be a yyyy-MM-dd string');
    if (typeof n.notes !== 'string') fail('notes must be a string');
    if (typeof n.createdAt !== 'string' || !ISO_TIMESTAMP.test(n.createdAt))
        fail('createdAt must be an ISO 8601 timestamp');
    if (typeof n.updatedAt !== 'string' || !ISO_TIMESTAMP.test(n.updatedAt))
        fail('updatedAt must be an ISO 8601 timestamp');
    return {
        id: n.id,
        date: n.date,
        notes: n.notes,
        createdAt: n.createdAt,
        updatedAt: n.updatedAt,
    };
}

function validateTask(task: unknown, index: number): Task {
    const where = `tasks[${index}]`;
    const fail: (msg: string) => never = (msg: string) => {
        throw new ImportValidationError(`Invalid snapshot: ${where}: ${msg}`);
    };
    if (!isRecord(task)) fail('expected a task object');
    const t = task as TaskRow;

    if (typeof t.id !== 'string') fail('id must be a non-empty string');
    if (t.id === '') fail('id must be a non-empty string');
    if (typeof t.text !== 'string') fail('text must be a non-empty string');
    if (t.text === '') fail('text must be a non-empty string');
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
    if (!optionalString(t.routineId)) fail('routineId must be null or a string');
    if (!optionalString(t.instanceDate)) fail('instanceDate must be null or a string');
    if (!optionalString(t.originalScheduledDate))
        fail('originalScheduledDate must be null or a string');
    if (!optionalString(t.dependsOn)) fail('dependsOn must be null or a string');
    if (typeof t.rolloverEnabled !== 'boolean') fail('rolloverEnabled must be a boolean');
    if (typeof t.daysLate !== 'number') fail('daysLate must be a number');
    if (t.position != null && typeof t.position !== 'number')
        fail('position must be null or a number');
    if (t.state != null && !isTaskState(t.state))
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
    if (t.reminder != null && !isReminder(t.reminder))
        fail('reminder must be null or { time, channels } with valid values');

    // Built from the narrowed fields (the old form spread the RAW input
    // and overrode: unvalidated extra keys rode into restored rows).
    // Missing optional keys read as null -- forward-compatible with
    // additive snapshot changes per ADR-008.
    const state = t.state;
    const reminder = t.reminder;
    return {
        id: t.id,
        text: t.text,
        notes: t.notes ?? null,
        completed: t.completed,
        date: t.date ?? null,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
        tags: t.tags,
        parentId: t.parentId ?? null,
        rolloverEnabled: t.rolloverEnabled,
        somedayListId: t.somedayListId ?? null,
        position: t.position ?? null,
        state: isTaskState(state) ? state : null,
        routineId: t.routineId ?? null,
        instanceDate: t.instanceDate ?? null,
        originalScheduledDate: t.originalScheduledDate ?? null,
        daysLate: t.daysLate,
        dependsOn: t.dependsOn ?? null,
        startTime: t.startTime ?? null,
        endTime: t.endTime ?? null,
        reminder: isReminder(reminder) ? reminder : null,
        deletedAt: t.deletedAt ?? null,
    };
}

function validateSomedayTab(tab: unknown, index: number): SomedayTab {
    const where = `somedayTabs[${index}]`;
    const fail: (msg: string) => never = (msg: string) => {
        throw new ImportValidationError(`Invalid snapshot: ${where}: ${msg}`);
    };
    if (!isRecord(tab)) fail('expected a tab object');
    const t = tab as SomedayTabRow;
    if (typeof t.id !== 'string') fail('id must be a non-empty string');
    if (t.id === '') fail('id must be a non-empty string');
    if (typeof t.name !== 'string') fail('name must be a non-empty string');
    if (t.name === '') fail('name must be a non-empty string');
    if (typeof t.position !== 'number') fail('position must be a number');
    if (!optionalString(t.projectTag)) fail('projectTag must be null or a string');
    if (typeof t.createdAt !== 'string' || !ISO_TIMESTAMP.test(t.createdAt))
        fail('createdAt must be an ISO 8601 timestamp');
    return {
        id: t.id,
        name: t.name,
        position: t.position,
        projectTag: t.projectTag ?? null,
        createdAt: t.createdAt,
    };
}

function validateSomedayList(list: unknown, index: number): SomedayList {
    const where = `somedayLists[${index}]`;
    const fail: (msg: string) => never = (msg: string) => {
        throw new ImportValidationError(`Invalid snapshot: ${where}: ${msg}`);
    };
    if (!isRecord(list)) fail('expected a list object');
    const l = list as SomedayListRow;
    if (typeof l.id !== 'string') fail('id must be a non-empty string');
    if (l.id === '') fail('id must be a non-empty string');
    if (typeof l.tabId !== 'string') fail('tabId must be a non-empty string');
    if (l.tabId === '') fail('tabId must be a non-empty string');
    if (typeof l.name !== 'string') fail('name must be a non-empty string');
    if (l.name === '') fail('name must be a non-empty string');
    if (typeof l.position !== 'number') fail('position must be a number');
    if (typeof l.createdAt !== 'string' || !ISO_TIMESTAMP.test(l.createdAt))
        fail('createdAt must be an ISO 8601 timestamp');
    return { id: l.id, tabId: l.tabId, name: l.name, position: l.position, createdAt: l.createdAt };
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
    // Built from narrowed fields; the additive shape normalizes: a
    // snapshot without the hill reads 0.
    return {
        id: p.id,
        name: p.name,
        tag: p.tag,
        description: p.description ?? null,
        startDate: p.startDate ?? null,
        dueDate: p.dueDate ?? null,
        completedAt: p.completedAt ?? null,
        hillPosition: p.hillPosition ?? 0,
        createdAt: p.createdAt,
    };
}

function validateRoutine(rt: unknown, index: number): Routine {
    const where = `routines[${index}]`;
    if (!isRecord(rt)) {
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: expected a routine task object`,
        );
    }
    const r = rt as RoutineRow;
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
    if (!isRoutineFrequency(r.frequency))
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: frequency must be one of the routine frequencies`,
        );
    if (typeof r.interval !== 'number' || !Number.isInteger(r.interval) || r.interval < 1)
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: interval must be a positive integer`,
        );
    if (
        r.daysOfWeek != null &&
        (!Array.isArray(r.daysOfWeek) ||
            !r.daysOfWeek.every(d => typeof d === 'number' && d >= 0 && d <= 6))
    )
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: daysOfWeek must be null or weekday numbers 0-6`,
        );
    if (!optionalString(r.notes))
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: notes must be null or a string`,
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
    if (r['times'] !== undefined && !Array.isArray(r['times']))
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: times must be an array of HH:MM strings`,
        );
    if (Array.isArray(r['times'])) {
        if (r['times'].length > ROUTINE_MAX_TIMES)
            throw new ImportValidationError(
                `Invalid snapshot: ${where}: times carries more than ${ROUTINE_MAX_TIMES} entries`,
            );
        for (const t of r['times']) {
            if (typeof t !== 'string' || !TIME.test(t))
                throw new ImportValidationError(
                    `Invalid snapshot: ${where}: times must be HH:MM strings`,
                );
        }
    }
    if (r['endTime'] != null && (typeof r['endTime'] !== 'string' || !TIME.test(r['endTime'])))
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: endTime must be null or an HH:MM string`,
        );
    if (r['monthWeekOrdinal'] != null && !MONTH_WEEK_ORDINALS.has(r['monthWeekOrdinal'] as string))
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: monthWeekOrdinal must be first, second, third, fourth, last, or null`,
        );
    if (typeof r.createdAt !== 'string' || !ISO_TIMESTAMP.test(r.createdAt))
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: createdAt must be an ISO 8601 timestamp`,
        );
    if (typeof r.updatedAt !== 'string' || !ISO_TIMESTAMP.test(r.updatedAt))
        throw new ImportValidationError(
            `Invalid snapshot: ${where}: updatedAt must be an ISO 8601 timestamp`,
        );
    return {
        id: r.id,
        text: r.text,
        notes: r.notes ?? null,
        tags: r.tags,
        frequency: r.frequency,
        interval: r.interval,
        daysOfWeek: r.daysOfWeek ?? null,
        dayOfMonth: r.dayOfMonth ?? null,
        startDate: r.startDate,
        endDate: r.endDate ?? null,
        rolloverEnabled: r.rolloverEnabled,
        times: Array.isArray(r['times']) ? (r['times'] as string[]) : [],
        endTime: typeof r['endTime'] === 'string' ? r['endTime'] : null,
        monthWeekOrdinal: MONTH_WEEK_ORDINALS.has(r['monthWeekOrdinal'] as string)
            ? (r['monthWeekOrdinal'] as MonthWeekOrdinal)
            : null,
        position: typeof r['position'] === 'number' ? r['position'] : 0,
        paused: r['paused'] === true,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
    };
}

function validateUserPreferences(prefs: unknown): UserPreferences {
    if (!isRecord(prefs)) {
        throw new ImportValidationError('Invalid snapshot: userPreferences must be an object');
    }
    const p = prefs as PreferencesRow;
    // The record view for dynamic reads (PreferencesRow's named keys
    // cannot take a string index).
    const row: Record<string, unknown> = prefs;
    const d = USER_PREFERENCES_DEFAULTS;
    const fail: (msg: string) => never = (msg: string) => {
        throw new ImportValidationError(`Invalid snapshot: userPreferences: ${msg}`);
    };

    // Checked reads: every captured local is narrowed by its guard, so
    // the constructed row carries only validated values -- no casts.
    // Wrong types are fatal (ADR-009: a restore rewrites the row; a
    // lie must not survive it).
    const str = (key: string): string => {
        const v = row[key];
        if (typeof v !== 'string') fail(`${key} must be a string`);
        return v;
    };
    const num = (key: string): number => {
        const v = row[key];
        if (typeof v !== 'number') fail(`${key} must be a number`);
        return v;
    };
    const bool = (key: string): boolean => {
        const v = row[key];
        if (typeof v !== 'boolean') fail(`${key} must be a boolean`);
        return v;
    };
    const obj = (key: string): Record<string, unknown> => {
        const v = row[key];
        if (!isRecord(v)) fail(`${key} must be an object`);
        return v;
    };
    const arr = (key: string): unknown[] => {
        const v = row[key];
        if (!Array.isArray(v)) fail(`${key} must be an array`);
        return v;
    };

    // Fields NEWER than some released snapshots: absent reads the
    // shipped default (an old backup keeps restoring on newer servers,
    // the same spirit as the activeFilters normalization); a present
    // value still passes through its guard.
    const orDefault = <T>(v: unknown, guard: (x: unknown) => x is T, fallback: T): T =>
        guard(v) ? v : fallback;

    // Snapshots exported before activeFilters grew sortMode/dateFrom/dateTo
    // restore with those fields defaulted (the same normalization the
    // repos apply), so an old backup keeps restoring on newer servers.
    const activeFilters = normalizeActiveFilters(obj('activeFilters'));

    return {
        id: 'default',
        theme: orDefault(str('theme'), isTheme, d.theme),
        accent: orDefault('accent' in p ? p['accent'] : undefined, isAccent, d.accent),
        locale: str('locale'),
        someDayPanelWidth: num('someDayPanelWidth'),
        someDayPanelCollapsed: bool('someDayPanelCollapsed'),
        someDayPanelLastOpenWidth: num('someDayPanelLastOpenWidth'),
        rolloverEnabled: bool('rolloverEnabled'),
        rolloverTriggerTime: orDefault(
            str('rolloverTriggerTime'),
            isRolloverTrigger,
            d.rolloverTriggerTime,
        ),
        showEmptyDays: bool('showEmptyDays'),
        deleteConfirmation: orDefault(
            str('deleteConfirmation'),
            isDeleteConfirmation,
            d.deleteConfirmation,
        ),
        activeFilters,
        // Collections sanitize member-by-member through the shared
        // sanitizers (ADR-030): presence is not validation, and the
        // definitions of valid live in one place now.
        tagKinds: sanitizeTagKinds(arr('tagKinds')),
        tagKindMap: sanitizeTagKindMap(obj('tagKindMap')),
        tagColors: sanitizeTagColors(
            orDefault('tagColors' in p ? obj('tagColors') : undefined, isRecord, {
                ...d.tagColors,
            }),
        ),
        timeFormat: orDefault(str('timeFormat'), isTimeFormat, d.timeFormat),
        timezone: 'timezone' in p ? orDefault(p['timezone'], optionalString, null) : null,
        fontSize: orDefault('fontSize' in p ? p['fontSize'] : undefined, isFontSize, d.fontSize),
        rowDensity: orDefault(
            'rowDensity' in p ? p['rowDensity'] : undefined,
            isRowDensity,
            d.rowDensity,
        ),
        completionAnimation: orDefault(
            'completionAnimation' in p ? p['completionAnimation'] : undefined,
            isCompletionAnimation,
            d.completionAnimation,
        ),
        persistActiveFilters: 'persistActiveFilters' in p ? bool('persistActiveFilters') : true,
        shortcutOverrides: sanitizeShortcutOverrides(
            orDefault(
                'shortcutOverrides' in p ? obj('shortcutOverrides') : undefined,
                isRecord,
                {},
            ),
        ),
        updatedAt: str('updatedAt'),
    };
}

/** Cross-entity references must resolve WITHIN the snapshot: after a
 *  restore there is no other data for them to point at. */
function validateReferences(snapshot: ExportSnapshot): void {
    const taskIds = new Set(snapshot.tasks.map(t => t.id));
    const tabIds = new Set(snapshot.somedayTabs.map(t => t.id));
    const listIds = new Set(snapshot.somedayLists.map(l => l.id));
    const routineIds = new Set(snapshot.routines.map(r => r.id));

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
        if (task.routineId !== null && !routineIds.has(task.routineId)) {
            throw new ImportValidationError(
                `Invalid snapshot: ${where}: routineId ${task.routineId} does not exist in the snapshot`,
            );
        }
        if (task.dependsOn !== null && !taskIds.has(task.dependsOn)) {
            throw new ImportValidationError(
                `Invalid snapshot: ${where}: dependsOn ${task.dependsOn} does not exist in the snapshot`,
            );
        }
    }
}

/** Map a pre-rename routine document forward onto the version-3
 *  model (ADR-012): `recurringTasks` becomes `routines` and task
 *  `recurringTaskId` reads as `routineId`. The rows themselves did not
 *  change shape -- only the collection key and the task field moved. */
function mapV2Forward(doc: Parsed & { recurringTasks?: unknown }): Parsed {
    if (!Array.isArray(doc.recurringTasks)) {
        throw new ImportValidationError('Invalid snapshot: recurringTasks must be an array');
    }
    return {
        ...doc,
        routines: (doc.recurringTasks as unknown[]).map(row => {
            const r = row as Record<string, unknown> & { startTime?: unknown };
            const { startTime, ...rest } = r;
            return { ...rest, times: typeof startTime === 'string' ? [startTime] : [] };
        }),
        tasks: (Array.isArray(doc.tasks) ? doc.tasks : []).map(task => {
            const t = task as Record<string, unknown> & { recurringTaskId?: unknown };
            const { recurringTaskId, ...rest } = t;
            return { ...rest, routineId: recurringTaskId ?? null };
        }),
    };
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

export class JsonRestoreImporter implements Importer<ExportSnapshot> {
    readonly format = 'json';

    /** Parse and validate an Erledigen export snapshot -- every
     *  released version: 1, 2, or 3 (older documents map forward
     *  first, ADR-026 then ADR-012). */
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
        if (doc.version !== 1 && doc.version !== 2 && doc.version !== 3) {
            throw new ImportValidationError(
                `Unsupported export version: ${String(doc.version)} (this server restores versions 1, 2 and 3)`,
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
        if (doc.version === 1 || doc.version === 2) {
            doc = mapV2Forward(doc);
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
        if (!Array.isArray(doc.routines)) {
            throw new ImportValidationError('Invalid snapshot: routines must be an array');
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
            version: 3,
            exportedAt,
            tasks: doc.tasks.map(validateTask),
            somedayTabs: doc.somedayTabs.map(validateSomedayTab),
            somedayLists: doc.somedayLists.map(validateSomedayList),
            projects: doc.projects.map(validateProject),
            routines: doc.routines.map(validateRoutine),
            holidays: (doc.holidays ?? []).map(validateHoliday),
            dayNotes: (doc.dayNotes ?? []).map(validateDayNote),
            userPreferences: validateUserPreferences(doc.userPreferences),
        };

        for (const [kind, ids] of [
            ['task', snapshot.tasks.map(t => t.id)],
            ['somedayTab', snapshot.somedayTabs.map(t => t.id)],
            ['somedayList', snapshot.somedayLists.map(l => l.id)],
            ['project', snapshot.projects.map(p => p.id)],
            ['routine', snapshot.routines.map(r => r.id)],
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
