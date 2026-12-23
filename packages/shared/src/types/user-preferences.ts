import { DEFAULT_TAG_KIND_MAP, DEFAULT_TAG_KINDS } from '../tags/tag-palette';
export type ThemeType = 'light' | 'dark' | 'system';
export type DeleteConfirmationType = 'instant' | 'confirm';
export type TimeFormatType = '12h' | '24h';

/** The accent scheme ids. Each is an accent palette drawn from the
 *  logo's pill colors (see ACCENT_SCHEMES in constants.ts): 'blue' is
 *  the default and stays the :root token set; 'coral' and 'amber' take
 *  their hues from the logo's red and yellow pills. */
export type AccentSchemeId = 'blue' | 'coral' | 'amber';

/** The tag color palette ids (USER-4). Each id maps to a --tag-<id> CSS
 *  token (light + dark variants in app.css); values of the tagColors
 *  map on UserPreferences are exactly these ids. */
export type TagColorId = 'coral' | 'amber' | 'lime' | 'sage' | 'sky' | 'violet' | 'rose' | 'slate';

/** The app's reading sizes (USER-7): 'medium' is the shipped default.
 *  Drives the --fs-* CSS tokens via [data-font-size] on the root. */
export type FontSize = 'small' | 'medium' | 'large';

/** Task row spacing (USER-7): 'comfortable' is the shipped default.
 *  Drives the --row-* CSS tokens via [data-row-density] on the root. */
export type RowDensity = 'compact' | 'comfortable';

/** The completion pulse preference (USER-6/USER-7): 'flash' is the default
 *  motion; 'none' turns the completion animation off entirely. */
export type CompletionAnimation = 'flash' | 'none';

/** When the daily rollover job runs (server timezone). 'manual' = no
 *  daily schedule; stale tasks are only caught up at server startup. */
export type RolloverTriggerTime = 'midnight' | '9am' | 'manual';

/** Validates that a string is a known IANA timezone via Intl. */
export function isValidTimeZone(timeZone: string): boolean {
    try {
        new Intl.DateTimeFormat('en-US', { timeZone });
        return true;
    } catch {
        return false;
    }
}

export type TagKindBehavior = 'single' | 'multiple';

export interface TagKind {
    id: string;
    name: string;
    behavior: TagKindBehavior;
    prefix: string | null;
    sortOrder: number;
    color: string | null;
}

export interface ActiveFilters {
    tags: string[];
    showCompleted: boolean;
    /** How tasks order within a day section: 'manual' = the default
     *  position/creation order; 'priority' = p1 -> p2 -> p3 -> untagged. */
    /** The priority sort mode retired in v0.17.0 (ADR-013: a
     *  continuous sort rewrites handwriting); the field stays for
     *  snapshot stability, 'manual' is the only mode, and a
     *  pre-retirement 'priority' reads as 'manual' on restore. */
    sortMode: 'manual';
    /** Inclusive date-range filter bounds (YYYY-MM-DD). null = open end.
     *  Tasks without a date (Someday) are never hidden by the range. */
    dateFrom: string | null;
    dateTo: string | null;
}

/** Fill missing/invalid filter fields with defaults. Older persisted
 *  preferences (and older snapshots) predate the later fields -- this
 *  normalizes ANY stored shape (ADR-030: the edge validates) into a
 *  well-formed ActiveFilters. */
export function normalizeActiveFilters(raw: unknown): ActiveFilters {
    const rec = isRecord(raw) ? raw : null;
    return {
        tags: isStringArray(rec?.['tags']) ? rec['tags'] : [],
        showCompleted: typeof rec?.['showCompleted'] === 'boolean' ? rec['showCompleted'] : true,
        sortMode: 'manual',
        dateFrom: typeof rec?.['dateFrom'] === 'string' ? rec['dateFrom'] : null,
        dateTo: typeof rec?.['dateTo'] === 'string' ? rec['dateTo'] : null,
    };
}

export interface UserPreferences {
    id: 'default';
    theme: ThemeType;
    /** Accent palette id (ACCENT_SCHEMES) -- 'blue' is the default. */
    accent: AccentSchemeId;
    locale: string;
    someDayPanelWidth: number;
    someDayPanelCollapsed: boolean;
    someDayPanelLastOpenWidth: number;
    rolloverEnabled: boolean;
    rolloverTriggerTime: RolloverTriggerTime;
    showEmptyDays: boolean;
    deleteConfirmation: DeleteConfirmationType;
    activeFilters: ActiveFilters;
    tagKinds: TagKind[];
    tagKindMap: Record<string, string>;
    /** Per-tag color overrides (USER-4): tag name -> palette id
     *  (TagColorId). Tags absent from the map get the auto-assigned or
     *  priority-semantic color; the map only ever holds explicit choices
     *  plus the client's auto-assignments, both persisted here. */
    tagColors: Record<string, TagColorId>;
    timeFormat: TimeFormatType;
    /** Reading size of the day-list surfaces ('medium' default). */
    fontSize: FontSize;
    /** Task-row spacing ('comfortable' default). */
    rowDensity: RowDensity;
    /** The completion pulse ('flash' default; 'none' disables). */
    completionAnimation: CompletionAnimation;
    /** False = every session starts with no filters (the saved set is
     *  cleared on load); true keeps the last session's filters (default). */
    persistActiveFilters: boolean;
    /** Shortcut remaps (USER-7): ShortcutId -> binding strings, stored
     *  verbatim. Only entries that DIFFER from the defaults belong here;
     *  the client sanitizes on load (unknown ids and invalid grammar are
     *  dropped -- the registry lives client-side, so the server can only
     *  validate the shape). */
    shortcutOverrides: Record<string, string[]>;
    /** IANA timezone (e.g. 'America/Denver') or null to follow the device zone. */
    timezone: string | null;
    updatedAt: string;
}

export type UpdateUserPreferencesInput = Partial<Omit<UserPreferences, 'id' | 'updatedAt'>>;

/** The selectable accent schemes (USER-3): each is a full accent palette
 *  drawn from the logo's pill colors -- blue is the Fizzy link blue the
 *  app has always shipped (sibling of the logo's blue pill), coral takes
 *  the red pill's hue, amber the yellow pill's. The ids are the API
 *  values and the CSS [data-accent] keys; `label` is what the Theme
 *  modal shows. */
export const ACCENT_SCHEMES: ReadonlyArray<{
    id: AccentSchemeId;
    label: string;
}> = [
    { id: 'blue', label: 'Blue' },
    { id: 'coral', label: 'Coral' },
    { id: 'amber', label: 'Amber' },
];

export const USER_PREFERENCES_DEFAULTS = {
    theme: 'system' as const,
    accent: 'blue' as const,
    locale: 'en',
    someDayPanelWidth: 280,
    someDayPanelCollapsed: false,
    someDayPanelLastOpenWidth: 280,
    rolloverEnabled: true,
    rolloverTriggerTime: 'midnight' as const,
    showEmptyDays: true,
    deleteConfirmation: 'instant' as const,
    activeFilters: {
        tags: [] as string[],
        showCompleted: true,
        sortMode: 'manual' as const,
        dateFrom: null as string | null,
        dateTo: null as string | null,
    },
    tagKinds: DEFAULT_TAG_KINDS,
    tagKindMap: { ...DEFAULT_TAG_KIND_MAP },
    tagColors: {} as Record<string, TagColorId>,
    timeFormat: '12h' as const,
    timezone: null as string | null,
    fontSize: 'medium' as const,
    rowDensity: 'comfortable' as const,
    completionAnimation: 'flash' as const,
    persistActiveFilters: true,
    shortcutOverrides: {} as Record<string, string[]>,
} as const;

// ---------------------------------------------------------------------------
// Edge validators (ADR-030): the union guards and collection sanitizers
// every inbound edge shares -- the DB row reader, the restore importer,
// and any future importer all sanitize through these, so validation
// cannot drift per consumer (the DEV-13 lesson applied to guards).
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
    return Array.isArray(value) && value.every(v => typeof v === 'string');
}

export function isTheme(value: unknown): value is ThemeType {
    return value === 'light' || value === 'dark' || value === 'system';
}

export function isAccent(value: unknown): value is AccentSchemeId {
    return value === 'blue' || value === 'coral' || value === 'amber';
}

export function isRolloverTrigger(value: unknown): value is RolloverTriggerTime {
    return value === 'midnight' || value === '9am' || value === 'manual';
}

export function isDeleteConfirmation(value: unknown): value is DeleteConfirmationType {
    return value === 'instant' || value === 'confirm';
}

export function isTimeFormat(value: unknown): value is TimeFormatType {
    return value === '12h' || value === '24h';
}

export function isFontSize(value: unknown): value is FontSize {
    return value === 'small' || value === 'medium' || value === 'large';
}

export function isRowDensity(value: unknown): value is RowDensity {
    return value === 'compact' || value === 'comfortable';
}

export function isCompletionAnimation(value: unknown): value is CompletionAnimation {
    return value === 'flash' || value === 'none';
}

export function isTagColorId(value: unknown): value is TagColorId {
    return (
        value === 'coral' ||
        value === 'amber' ||
        value === 'lime' ||
        value === 'sage' ||
        value === 'sky' ||
        value === 'violet' ||
        value === 'rose' ||
        value === 'slate'
    );
}

function isTagKindBehavior(value: unknown): value is TagKindBehavior {
    return value === 'single' || value === 'multiple';
}

function isTagKind(value: unknown): value is TagKind {
    if (!isRecord(value)) return false;
    return (
        typeof value['id'] === 'string' &&
        typeof value['name'] === 'string' &&
        isTagKindBehavior(value['behavior']) &&
        (value['prefix'] === null || typeof value['prefix'] === 'string') &&
        typeof value['sortOrder'] === 'number' &&
        (value['color'] === null || typeof value['color'] === 'string')
    );
}

/** Valid members pass through; junk members are dropped; a non-array
 *  falls back to the default kinds. An array whose members were all
 *  junk sanitizes to [] -- junk in, junk mitigated out, never a lie. */
export function sanitizeTagKinds(raw: unknown): TagKind[] {
    if (!Array.isArray(raw)) return [...USER_PREFERENCES_DEFAULTS.tagKinds];
    return raw.filter(isTagKind);
}

/** String-to-string entries kept; everything else dropped. */
export function sanitizeTagKindMap(raw: unknown): Record<string, string> {
    if (!isRecord(raw)) return { ...USER_PREFERENCES_DEFAULTS.tagKindMap };
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(raw)) {
        if (typeof value === 'string') out[key] = value;
    }
    return out;
}

/** Tag-name -> palette-id overrides: only entries with a valid palette
 *  id survive. */
export function sanitizeTagColors(raw: unknown): Record<string, TagColorId> {
    if (!isRecord(raw)) return {};
    const out: Record<string, TagColorId> = {};
    for (const [key, value] of Object.entries(raw)) {
        if (isTagColorId(value)) out[key] = value;
    }
    return out;
}

/** ShortcutId -> binding strings, stored verbatim. Only entries with a
 *  string-array value survive -- the shortcut registry lives
 *  client-side, so shape is all a server edge can honestly check. */
export function sanitizeShortcutOverrides(raw: unknown): Record<string, string[]> {
    if (!isRecord(raw)) return {};
    const out: Record<string, string[]> = {};
    for (const [key, value] of Object.entries(raw)) {
        if (isStringArray(value)) out[key] = value;
    }
    return out;
}

/** Convert ANY stored preferences shape into a well-formed
 *  UserPreferences (ADR-030): invalid fields fall back to the shipped
 *  defaults one by one, so a poisoned DB row or a hand-edited file
 *  reads back as defaults, never as lies. The caller supplies
 *  `updatedAt` (the DB column or the snapshot field it already holds);
 *  row identity is the caller's fact, not the sanitizer's.
 *
 *  Policy differs from the restore importer's, on purpose: the importer
 *  FAILS a restore on missing required fields (a snapshot must be
 *  complete); the sanitizer keeps the app running on junk (a stored
 *  row must not crash the reader). Both share the guards so the
 *  definitions of valid never drift. */
export function sanitizeUserPreferences(raw: unknown, updatedAt: string): UserPreferences {
    const d = USER_PREFERENCES_DEFAULTS;
    const rec = isRecord(raw) ? raw : {};
    const number = (key: 'someDayPanelWidth' | 'someDayPanelLastOpenWidth'): number => {
        const v = rec[key];
        return typeof v === 'number' && Number.isFinite(v) ? v : d[key];
    };
    const boolean = (
        key: 'someDayPanelCollapsed' | 'rolloverEnabled' | 'showEmptyDays' | 'persistActiveFilters',
    ): boolean => {
        const v = rec[key];
        return typeof v === 'boolean' ? v : d[key];
    };
    const locale =
        typeof rec['locale'] === 'string' && rec['locale'] !== '' ? rec['locale'] : d.locale;
    const timezone =
        typeof rec['timezone'] === 'string' && isValidTimeZone(rec['timezone'])
            ? rec['timezone']
            : null;
    return {
        id: 'default',
        theme: isTheme(rec['theme']) ? rec['theme'] : d.theme,
        accent: isAccent(rec['accent']) ? rec['accent'] : d.accent,
        locale,
        someDayPanelWidth: number('someDayPanelWidth'),
        someDayPanelCollapsed: boolean('someDayPanelCollapsed'),
        someDayPanelLastOpenWidth: number('someDayPanelLastOpenWidth'),
        rolloverEnabled: boolean('rolloverEnabled'),
        rolloverTriggerTime: isRolloverTrigger(rec['rolloverTriggerTime'])
            ? rec['rolloverTriggerTime']
            : d.rolloverTriggerTime,
        showEmptyDays: boolean('showEmptyDays'),
        deleteConfirmation: isDeleteConfirmation(rec['deleteConfirmation'])
            ? rec['deleteConfirmation']
            : d.deleteConfirmation,
        activeFilters: normalizeActiveFilters(rec['activeFilters']),
        tagKinds: sanitizeTagKinds(rec['tagKinds']),
        tagKindMap: sanitizeTagKindMap(rec['tagKindMap']),
        tagColors: sanitizeTagColors(rec['tagColors']),
        timeFormat: isTimeFormat(rec['timeFormat']) ? rec['timeFormat'] : d.timeFormat,
        fontSize: isFontSize(rec['fontSize']) ? rec['fontSize'] : d.fontSize,
        rowDensity: isRowDensity(rec['rowDensity']) ? rec['rowDensity'] : d.rowDensity,
        completionAnimation: isCompletionAnimation(rec['completionAnimation'])
            ? rec['completionAnimation']
            : d.completionAnimation,
        persistActiveFilters: boolean('persistActiveFilters'),
        shortcutOverrides: sanitizeShortcutOverrides(rec['shortcutOverrides']),
        timezone,
        updatedAt,
    };
}
