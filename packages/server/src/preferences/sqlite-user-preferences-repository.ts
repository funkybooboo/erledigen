/**
 * SQLite-backed UserPreferences persistence (see ADR-001)
 *
 * Implements the UserPreferencesRepository contract with raw SQL via
 * bun:sqlite. Single-row entity (always id 'default'): when no row has been
 * persisted, defaults are served without writing (matching
 * InMemoryUserPreferencesRepository). Behavioral parity is enforced by the
 * shared contract test suite (see contracts/userPreferencesRepositoryContract.ts).
 */

import type { Database } from 'bun:sqlite';
import type { Clock, UpdateUserPreferencesInput, UserPreferences } from '@erledigen/shared';
import { normalizeActiveFilters } from '@erledigen/shared';
import { defaultPreferences } from '../platform/db/preferences-defaults';
import { parseJsonColumn, toBoolean, toInteger } from '../platform/db/sqlite-mapping';
import type { UserPreferencesRepository } from './user-preferences-repository';

interface PreferencesRow {
    id: string;
    theme: string;
    accent: string;
    locale: string;
    some_day_panel_width: number;
    some_day_panel_collapsed: number;
    some_day_panel_last_open_width: number;
    rollover_enabled: number;
    rollover_trigger_time: string;
    show_empty_days: number;
    delete_confirmation: string;
    active_filters: string;
    tag_kinds: string;
    tag_kind_map: string;
    tag_colors: string;
    time_format: string;
    font_size: string;
    row_density: string;
    completion_animation: string;
    persist_active_filters: number;
    shortcut_overrides: string;
    timezone: string | null;
    updated_at: string;
}

function mapPreferencesRow(row: PreferencesRow): UserPreferences {
    return {
        id: 'default',
        theme: row.theme as UserPreferences['theme'],
        accent: row.accent as UserPreferences['accent'],
        locale: row.locale,
        someDayPanelWidth: row.some_day_panel_width,
        someDayPanelCollapsed: toBoolean(row.some_day_panel_collapsed),
        someDayPanelLastOpenWidth: row.some_day_panel_last_open_width,
        rolloverEnabled: toBoolean(row.rollover_enabled),
        rolloverTriggerTime: row.rollover_trigger_time as UserPreferences['rolloverTriggerTime'],
        showEmptyDays: toBoolean(row.show_empty_days),
        deleteConfirmation: row.delete_confirmation as UserPreferences['deleteConfirmation'],
        activeFilters: normalizeActiveFilters(
            parseJsonColumn<UserPreferences['activeFilters']>(
                row.active_filters,
                normalizeActiveFilters(null),
            ),
        ),
        tagKinds: parseJsonColumn<UserPreferences['tagKinds']>(row.tag_kinds, []),
        tagKindMap: parseJsonColumn<UserPreferences['tagKindMap']>(row.tag_kind_map, {}),
        tagColors: parseJsonColumn<UserPreferences['tagColors']>(row.tag_colors, {}),
        timeFormat: row.time_format as UserPreferences['timeFormat'],
        fontSize: row.font_size as UserPreferences['fontSize'],
        rowDensity: row.row_density as UserPreferences['rowDensity'],
        completionAnimation: row.completion_animation as UserPreferences['completionAnimation'],
        persistActiveFilters: toBoolean(row.persist_active_filters),
        shortcutOverrides: parseJsonColumn<UserPreferences['shortcutOverrides']>(
            row.shortcut_overrides,
            {},
        ),
        timezone: row.timezone,
        updatedAt: row.updated_at,
    };
}

export class SqliteUserPreferencesRepository implements UserPreferencesRepository {
    constructor(
        private readonly db: Database,
        private readonly dateProvider: Clock,
    ) {}

    async get(): Promise<UserPreferences> {
        const row = this.db
            .prepare(
                `
                SELECT id, theme, accent, locale, some_day_panel_width,
                       some_day_panel_collapsed, some_day_panel_last_open_width,
                       rollover_enabled, rollover_trigger_time, show_empty_days,
                       delete_confirmation,
                       active_filters, tag_kinds, tag_kind_map, tag_colors, time_format,
                       font_size, row_density, completion_animation,
                       persist_active_filters, shortcut_overrides, timezone, updated_at
                FROM user_preferences
                WHERE id = 'default'
                `,
            )
            .get() as PreferencesRow | null;

        return row ? mapPreferencesRow(row) : defaultPreferences(this.dateProvider.timestamp());
    }

    async update(input: UpdateUserPreferencesInput): Promise<UserPreferences> {
        const current = await this.get();
        const merged: UserPreferences = {
            ...current,
            ...input,
            activeFilters: input.activeFilters
                ? { ...input.activeFilters }
                : { ...current.activeFilters },
            tagKinds: input.tagKinds ? [...input.tagKinds] : [...current.tagKinds],
            tagKindMap: input.tagKindMap ? { ...input.tagKindMap } : { ...current.tagKindMap },
            tagColors: input.tagColors ? { ...input.tagColors } : { ...current.tagColors },
            updatedAt: this.dateProvider.timestamp(),
        };
        this.write(merged);
        return this.get();
    }

    /** Upsert the 'default' preferences row verbatim (ADR-009 restore
     *  reuses this with the snapshot's updatedAt). */
    private write(prefs: UserPreferences): void {
        this.db
            .prepare(
                `
                INSERT INTO user_preferences
                    (id, theme, accent, locale, some_day_panel_width,
                     some_day_panel_collapsed, some_day_panel_last_open_width,
                     rollover_enabled, rollover_trigger_time, show_empty_days,
                     delete_confirmation,
                     active_filters, tag_kinds, tag_kind_map, tag_colors, time_format,
                     font_size, row_density, completion_animation,
                     persist_active_filters, shortcut_overrides, timezone, updated_at)
                VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    theme = excluded.theme,
                    accent = excluded.accent,
                    locale = excluded.locale,
                    some_day_panel_width = excluded.some_day_panel_width,
                    some_day_panel_collapsed = excluded.some_day_panel_collapsed,
                    some_day_panel_last_open_width = excluded.some_day_panel_last_open_width,
                    rollover_enabled = excluded.rollover_enabled,
                    rollover_trigger_time = excluded.rollover_trigger_time,
                    show_empty_days = excluded.show_empty_days,
                    delete_confirmation = excluded.delete_confirmation,
                    active_filters = excluded.active_filters,
                    tag_kinds = excluded.tag_kinds,
                    tag_kind_map = excluded.tag_kind_map,
                    tag_colors = excluded.tag_colors,
                    time_format = excluded.time_format,
                    font_size = excluded.font_size,
                    row_density = excluded.row_density,
                    completion_animation = excluded.completion_animation,
                    persist_active_filters = excluded.persist_active_filters,
                    shortcut_overrides = excluded.shortcut_overrides,
                    timezone = excluded.timezone,
                    updated_at = excluded.updated_at
                `,
            )
            .run(
                prefs.theme,
                prefs.accent,
                prefs.locale,
                prefs.someDayPanelWidth,
                toInteger(prefs.someDayPanelCollapsed),
                prefs.someDayPanelLastOpenWidth,
                toInteger(prefs.rolloverEnabled),
                prefs.rolloverTriggerTime,
                toInteger(prefs.showEmptyDays),
                prefs.deleteConfirmation,
                JSON.stringify(prefs.activeFilters),
                JSON.stringify(prefs.tagKinds),
                JSON.stringify(prefs.tagKindMap),
                JSON.stringify(prefs.tagColors),
                prefs.timeFormat,
                prefs.fontSize,
                prefs.rowDensity,
                prefs.completionAnimation,
                toInteger(prefs.persistActiveFilters),
                JSON.stringify(prefs.shortcutOverrides),
                prefs.timezone,
                prefs.updatedAt,
            );
    }

    async restore(prefs: UserPreferences): Promise<void> {
        this.restoreSync(prefs);
        return Promise.resolve();
    }

    /** Synchronous core, for composing multi-table restore transactions
     *  (ADR-009) -- see SqliteTaskRepository.replaceAllSync. */
    restoreSync(prefs: UserPreferences): void {
        // Verbatim write of the snapshot's preferences, updatedAt included
        // (update() stamps a fresh timestamp; a restore must not). The one
        // normalization: a pre-v0.11.0 snapshot has no accent field, and
        // the column is NOT NULL -- fill the default instead of writing
        // an SQL NULL (same idea as the activeFilters shape fill).
        this.write({
            ...prefs,
            accent: prefs.accent ?? 'blue',
            tagColors: prefs.tagColors ?? {},
            fontSize: prefs.fontSize ?? 'medium',
            rowDensity: prefs.rowDensity ?? 'comfortable',
            completionAnimation: prefs.completionAnimation ?? 'flash',
            persistActiveFilters: prefs.persistActiveFilters ?? true,
            shortcutOverrides: prefs.shortcutOverrides ? { ...prefs.shortcutOverrides } : {},
        });
    }

    async reset(): Promise<void> {
        // With no row persisted, get() serves defaults -- equivalent to the
        // in-memory reset() that swaps in a fresh defaults object.
        this.db.prepare("DELETE FROM user_preferences WHERE id = 'default'").run();
    }
}
