import { describe, expect, test } from 'bun:test';
import { NativeClock, USER_PREFERENCES_DEFAULTS } from '@erledigen/shared';
import { SqliteConnection } from '../platform/db/sqlite-connection';
import { SqliteUserPreferencesRepository } from './sqlite-user-preferences-repository';
import { runUserPreferencesRepositoryContractTests } from './user-preferences-repository-contract';

// Fresh :memory: database per test -- full isolation, no file cleanup needed.
function makeRepo() {
    const connection = new SqliteConnection(':memory:');
    return new SqliteUserPreferencesRepository(connection.db, new NativeClock());
}

describe('sqlite-user-preferences-repository', () => {
    runUserPreferencesRepositoryContractTests(makeRepo);
});

// ---------------------------------------------------------------------------
// ADR-030: the DB row edge validates. A poisoned row (hand-edited DB,
// older schema) reads back as shipped defaults -- never as typed lies.
// ---------------------------------------------------------------------------

describe('sqlite-user-preferences-repository (poisoned rows, ADR-030)', () => {
    function makePoisonedDb() {
        const connection = new SqliteConnection(':memory:');
        connection.db
            .prepare(
                `
                INSERT INTO user_preferences
                    (id, theme, accent, locale, some_day_panel_width,
                     some_day_panel_collapsed, some_day_panel_last_open_width,
                     rollover_enabled, rollover_trigger_time, show_empty_days,
                     delete_confirmation, active_filters, tag_kinds, tag_kind_map,
                     tag_colors, time_format, font_size, row_density,
                     completion_animation, persist_active_filters, shortcut_overrides,
                     timezone, updated_at)
                VALUES ('default', 'banana', 'neon-pink', 'xx', 'wide', 2, 'y',
                        'sure', 'whenever', 'maybe', 'ask-first',
                        '{"tags": [1, "errands"], "showCompleted": "sure"}',
                        '[{"id": 7}, "junk"]',
                        '{"p1": "p1", "broken": 9}',
                        '{"errands": "sky", "junk": "ultraviolet"}',
                        '25h', 'huge', 'cramped', 'sparkle', 'nope',
                        '{"k": ["a+b"], "j": 5}',
                        'Mars/Olympus', '2026-01-01T00:00:00.000Z')
                `,
            )
            .run();
        return connection.db;
    }

    test('a fully poisoned row reads back as defaults with valid members kept', async () => {
        const repo = new SqliteUserPreferencesRepository(makePoisonedDb(), new NativeClock());
        const prefs = await repo.get();

        // Enum strings: junk falls back per field.
        expect(prefs.theme).toBe('system');
        expect(prefs.accent).toBe('blue');
        expect(prefs.timeFormat).toBe('12h');
        expect(prefs.fontSize).toBe('medium');
        expect(prefs.rowDensity).toBe('comfortable');
        expect(prefs.completionAnimation).toBe('flash');
        expect(prefs.deleteConfirmation).toBe('instant');
        expect(prefs.rolloverTriggerTime).toBe('midnight');

        // Numbers: junk types fall back. Booleans: the column is an
        // int; 2 is not a lie SQLite rejects, and toBoolean coerces it
        // to true -- the honest read of a junk-but-int column.
        expect(prefs.someDayPanelWidth).toBe(280);
        expect(prefs.someDayPanelCollapsed).toBe(true);
        expect(prefs.showEmptyDays).toBe(true);

        // Collections: junk members dropped, valid ones survive --
        // except activeFilters.tags, whose documented policy is
        // all-or-nothing (one junk member discards the list).
        expect(prefs.activeFilters.tags).toEqual([]);
        expect(prefs.activeFilters.showCompleted).toBe(true);
        expect(prefs.tagKinds).toEqual([]); // both members were junk
        expect(prefs.tagKindMap).toEqual({ p1: 'p1' });
        expect(prefs.tagColors).toEqual({ errands: 'sky' });
        expect(prefs.shortcutOverrides).toEqual({ k: ['a+b'] });

        // Timezone: invalid IANA reads back as the device-zone null.
        expect(prefs.timezone).toBeNull();

        // Row identity stays the caller's fact.
        expect(prefs.updatedAt).toBe('2026-01-01T00:00:00.000Z');
    });

    test('an unparseable JSON column reads back as defaults, not a crash', async () => {
        const db = makePoisonedDb();
        db.prepare(
            `UPDATE user_preferences SET tag_kinds = 'not json', tag_colors = '{oops'
             WHERE id = 'default'`,
        ).run();
        const repo = new SqliteUserPreferencesRepository(db, new NativeClock());
        const prefs = await repo.get();
        // Parse failed -> null -> non-array/non-record -> the
        // sanitizer's documented defaults (the default tag kinds, not
        // an empty list -- an empty UI is worse than the defaults).
        expect(prefs.tagKindMap).toEqual({ p1: 'p1' }); // other columns still sanitize
        expect(prefs.tagKinds).toEqual([...USER_PREFERENCES_DEFAULTS.tagKinds]);
        expect(prefs.tagColors).toEqual({});
    });
});
