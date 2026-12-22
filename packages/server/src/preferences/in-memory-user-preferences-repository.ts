import type { Clock, UpdateUserPreferencesInput, UserPreferences } from '@erledigen/shared';
import { normalizeActiveFilters } from '@erledigen/shared';
import { defaultPreferences } from '../platform/db/preferences-defaults';
import type { UserPreferencesRepository } from './user-preferences-repository';

export class InMemoryUserPreferencesRepository implements UserPreferencesRepository {
    private preferences: UserPreferences;

    constructor(private dateProvider: Clock) {
        this.preferences = defaultPreferences(this.dateProvider.timestamp());
    }

    async get(): Promise<UserPreferences> {
        return {
            ...this.preferences,
            activeFilters: { ...this.preferences.activeFilters },
            tagKinds: [...this.preferences.tagKinds],
            tagKindMap: { ...this.preferences.tagKindMap },
            tagColors: { ...this.preferences.tagColors },
        };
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
            updatedAt: this.dateProvider.timestamp(),
        };
        return this.get();
    }

    async reset(): Promise<void> {
        this.preferences = defaultPreferences(this.dateProvider.timestamp());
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
