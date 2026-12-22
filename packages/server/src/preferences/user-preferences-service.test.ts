import { describe, expect, test } from 'bun:test';
import type { UpdateUserPreferencesInput, UserPreferences } from '@erledigen/shared';

import type { UserPreferencesRepository } from './user-preferences-repository';
import { UserPreferencesService } from './user-preferences-service';

/** The delegation pin (ADR-029/DEV-14): the single row carries no
 *  cross-domain rules in the service; the suite pins the seam. */
describe('UserPreferencesService (thin by design: delegation pinned)', () => {
    const prefs: UserPreferences = {
        id: 'default',
        theme: 'dark',
        accent: 'blue',
        locale: 'en',
        someDayPanelWidth: 280,
        someDayPanelCollapsed: false,
        someDayPanelLastOpenWidth: 280,
        rolloverEnabled: true,
        rolloverTriggerTime: 'midnight',
        showEmptyDays: true,
        deleteConfirmation: 'instant',
        activeFilters: {
            tags: [],
            showCompleted: true,
            sortMode: 'manual',
            dateFrom: null,
            dateTo: null,
        },
        tagKinds: [],
        tagKindMap: {},
        tagColors: {},
        timeFormat: '12h',
        fontSize: 'medium',
        rowDensity: 'comfortable',
        completionAnimation: 'flash',
        persistActiveFilters: true,
        shortcutOverrides: {},
        timezone: null,
        updatedAt: 'now',
    };

    function makeRepo() {
        const calls: string[] = [];
        const repo: UserPreferencesRepository & { calls: string[] } = {
            calls,
            get: async () => {
                calls.push('get');
                return prefs;
            },
            update: async (input: UpdateUserPreferencesInput) => {
                calls.push(`update:${JSON.stringify(input)}`);
                return { ...prefs, ...input };
            },
            reset: async () => {
                calls.push('reset');
            },
            restore: async (p: UserPreferences) => {
                calls.push(`restore:${p.updatedAt}`);
            },
        };
        return repo;
    }

    test('get and update reach the repository exactly once, verbatim', async () => {
        const repo = makeRepo();
        const service = new UserPreferencesService(repo);

        expect(await service.get()).toBe(prefs);
        expect(await service.update({ theme: 'light' })).toMatchObject({ theme: 'light' });
        expect(repo.calls).toEqual(['get', 'update:{"theme":"light"}']);
    });
});
