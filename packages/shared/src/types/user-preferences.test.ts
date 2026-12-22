import { describe, expect, test } from 'bun:test';
import type { TagKind } from './user-preferences';
import {
    isTagColorId,
    normalizeActiveFilters,
    sanitizeShortcutOverrides,
    sanitizeTagColors,
    sanitizeTagKindMap,
    sanitizeTagKinds,
    sanitizeUserPreferences,
    USER_PREFERENCES_DEFAULTS,
} from './user-preferences';

const NOW = '2026-12-23T00:00:00.000Z';

const validKind: TagKind = {
    id: 'p1',
    name: 'Priority 1',
    behavior: 'single',
    prefix: 'p1',
    sortOrder: 0,
    color: null,
};

describe('sanitizeUserPreferences (ADR-030: the DB row edge validates)', () => {
    test('a non-record reads back as pure defaults', () => {
        const out = sanitizeUserPreferences('junk', NOW);
        expect(out.theme).toBe(USER_PREFERENCES_DEFAULTS.theme);
        expect(out.tagKinds).toEqual([...USER_PREFERENCES_DEFAULTS.tagKinds]);
        expect(out.updatedAt).toBe(NOW);
        expect(out.id).toBe('default');
    });

    test('junk enum strings fall back per field; valid ones pass through', () => {
        const out = sanitizeUserPreferences(
            { theme: 'banana', accent: 'coral', timeFormat: '25h', fontSize: 'medium' },
            NOW,
        );
        expect(out.theme).toBe(USER_PREFERENCES_DEFAULTS.theme);
        expect(out.accent).toBe('coral');
        expect(out.timeFormat).toBe(USER_PREFERENCES_DEFAULTS.timeFormat);
        expect(out.fontSize).toBe('medium');
    });

    test('junk numbers and booleans fall back; finite numbers pass', () => {
        const out = sanitizeUserPreferences(
            {
                someDayPanelWidth: 'wide',
                someDayPanelLastOpenWidth: 320,
                rolloverEnabled: 'yes',
                showEmptyDays: false,
            },
            NOW,
        );
        expect(out.someDayPanelWidth).toBe(USER_PREFERENCES_DEFAULTS.someDayPanelWidth);
        expect(out.someDayPanelLastOpenWidth).toBe(320);
        expect(out.rolloverEnabled).toBe(USER_PREFERENCES_DEFAULTS.rolloverEnabled);
        expect(out.showEmptyDays).toBe(false);
    });

    test('an invalid timezone reads back as null; a valid IANA zone passes', () => {
        expect(sanitizeUserPreferences({ timezone: 'Mars/Olympus' }, NOW).timezone).toBeNull();
        expect(sanitizeUserPreferences({ timezone: 'America/Denver' }, NOW).timezone).toBe(
            'America/Denver',
        );
    });

    test('junk collection members are dropped, valid members survive', () => {
        const out = sanitizeUserPreferences(
            {
                tagKinds: [validKind, { id: 7 }, 'junk'],
                tagKindMap: { p1: 'p1', broken: 9 },
                tagColors: { errands: 'sky', junk: 'neon-pink' },
                shortcutOverrides: { 'task.new': ['ctrl+k'], broken: 'ctrl' },
            },
            NOW,
        );
        expect(out.tagKinds).toEqual([validKind]);
        expect(out.tagKindMap).toEqual({ p1: 'p1' });
        expect(out.tagColors).toEqual({ errands: 'sky' });
        expect(out.shortcutOverrides).toEqual({ 'task.new': ['ctrl+k'] });
    });

    test('a non-array tagKinds falls back to the default kinds', () => {
        const out = sanitizeUserPreferences({ tagKinds: 'nope' }, NOW);
        expect(out.tagKinds).toEqual([...USER_PREFERENCES_DEFAULTS.tagKinds]);
    });

    test('junk activeFilters fields normalize (the widened unknown contract)', () => {
        const out = sanitizeUserPreferences(
            { activeFilters: { tags: [1, 'errands'], showCompleted: 'sure', sortMode: 'chaos' } },
            NOW,
        );
        expect(out.activeFilters.tags).toEqual([]);
        expect(out.activeFilters.showCompleted).toBe(true);
        expect(out.activeFilters.sortMode).toBe('manual');
    });

    test('an empty locale falls back to the default', () => {
        expect(sanitizeUserPreferences({ locale: '' }, NOW).locale).toBe(
            USER_PREFERENCES_DEFAULTS.locale,
        );
    });
});

describe('normalizeActiveFilters (unknown-widened)', () => {
    test('accepts absolute junk without throwing', () => {
        const out = normalizeActiveFilters(42);
        expect(out).toEqual(USER_PREFERENCES_DEFAULTS.activeFilters);
    });

    test('showCompleted junk string does not slip through the ?? trap', () => {
        expect(normalizeActiveFilters({ showCompleted: 'banana' }).showCompleted).toBe(true);
    });
});

describe('the collection sanitizers stand alone (the importer shares them)', () => {
    test('sanitizeTagKinds drops junk members one by one', () => {
        expect(sanitizeTagKinds([validKind, null])).toEqual([validKind]);
        expect(sanitizeTagKinds('nope')).toEqual([...USER_PREFERENCES_DEFAULTS.tagKinds]);
    });

    test('sanitizeTagKindMap keeps only string-to-string entries', () => {
        expect(sanitizeTagKindMap({ a: 'b', c: 3 })).toEqual({ a: 'b' });
    });

    test('sanitizeTagColors keeps only valid palette ids', () => {
        expect(sanitizeTagColors({ t: 'rose', u: 'ultraviolet' })).toEqual({ t: 'rose' });
    });

    test('sanitizeShortcutOverrides keeps only string-array values', () => {
        expect(sanitizeShortcutOverrides({ k: ['a+b'], j: 5 })).toEqual({ k: ['a+b'] });
    });

    test('isTagColorId is the palette union', () => {
        expect(isTagColorId('sky')).toBe(true);
        expect(isTagColorId('not-a-color')).toBe(false);
    });
});
