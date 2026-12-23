import type { Clock, UpdateUserPreferencesInput, UserPreferences } from '@erledigen/shared';
import { normalizeActiveFilters, sanitizeUserPreferences } from '@erledigen/shared';
import { defaultPreferences } from '../platform/db/preferences-defaults';
import type { UserPreferencesRepository } from './user-preferences-repository';

export class InMemoryUserPreferencesRepository implements UserPreferencesRepository {
    private preferences: UserPreferences;

    constructor(private clock: Clock) {
        this.preferences = defaultPreferences(this.clock.timestamp());
    }

    async get(): Promise<UserPreferences> {
        // The read edge sanitizes (ADR-030 parity with the sqlite repo):
        // junk written through the in-memory door reads back as the
        // shipped defaults, never a typed lie.
        return sanitizeUserPreferences(
            {
                ...this.preferences,
                activeFilters: { ...this.preferences.activeFilters },
                tagKinds: [...this.preferences.tagKinds],
                tagKindMap: { ...this.preferences.tagKindMap },
                tagColors: { ...this.preferences.tagColors },
            },
            this.preferences.updatedAt,
        );
    }

    async update(input: UpdateUserPreferencesInput): Promise<UserPreferences> {
        this.preferences = {
            ...this.preferences,
            ...input,
            activeFilters: input.activeFilters
                ? { ...input.activeFilters }
                : { ...this.preferences.activeFilters },
            tagKinds: input.tagKinds ? [...input.tagKinds] : [...this.preferences.tagKinds],
            tagKindMap: input.tagKindMap
                ? { ...input.tagKindMap }
                : { ...this.preferences.tagKindMap },
            tagColors: input.tagColors ? { ...input.tagColors } : { ...this.preferences.tagColors },
            updatedAt: this.clock.timestamp(),
        };
        return this.get();
    }

    async reset(): Promise<void> {
        this.preferences = defaultPreferences(this.clock.timestamp());
    }

    async restore(prefs: UserPreferences): Promise<void> {
        this.preferences = {
            ...prefs,
            // Snapshots restored from older exports can predate the later
            // fields; normalize so the stored shape is always full.
            accent: prefs.accent ?? 'blue',
            activeFilters: normalizeActiveFilters(prefs.activeFilters),
            tagKinds: [...prefs.tagKinds],
            tagKindMap: { ...prefs.tagKindMap },
            tagColors: prefs.tagColors ? { ...prefs.tagColors } : {},
            fontSize: prefs.fontSize ?? 'medium',
            rowDensity: prefs.rowDensity ?? 'comfortable',
            completionAnimation: prefs.completionAnimation ?? 'flash',
            persistActiveFilters: prefs.persistActiveFilters ?? true,
            shortcutOverrides: prefs.shortcutOverrides ? { ...prefs.shortcutOverrides } : {},
        };
    }
}
