/**
 * Test fixtures for the export adapters.
 *
 * Test-only helpers -- NOT exported from the package index. The adapter
 * test files import these directly; the server-side ExportService tests
 * build snapshots through the real in-memory repositories instead (real
 * dependencies over fixtures).
 */

import type { ExportSnapshot } from '../../types/export';
import type { Routine } from '../../types/routine';
import type { Task } from '../../types/task';
import type { UserPreferences } from '../../types/user-preferences';

/** A minimal valid Task with every field overridable. */
export function makeTask(overrides: Partial<Task> & Pick<Task, 'id' | 'text'>): Task {
    return {
        notes: null,
        completed: false,
        date: '2026-01-15',
        createdAt: '2026-01-10T09:00:00.000Z',
        updatedAt: '2026-01-10T09:00:00.000Z',
        tags: [],
        parentId: null,
        rolloverEnabled: true,
        somedayListId: null,
        position: null,
        state: null,
        routineId: null,
        instanceDate: null,
        originalScheduledDate: null,
        daysLate: 0,
        dependsOn: null,
        startTime: null,
        endTime: null,
        reminder: null,
        deletedAt: null,
        ...overrides,
    };
}

function makeUserPreferences(): UserPreferences {
    return {
        id: 'default',
        theme: 'system',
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
        updatedAt: '2026-01-10T09:00:00.000Z',
    };
}

/** A minimal valid Routine with every field overridable. */
export function makeRoutine(overrides: Partial<Routine> = {}): Routine {
    return {
        id: 'r1',
        text: 'Water the plants',
        notes: null,
        tags: [],
        frequency: 'weekly',
        interval: 1,
        daysOfWeek: [1, 3],
        dayOfMonth: null,
        startDate: '2026-01-01',
        endDate: null,
        rolloverEnabled: false,
        times: [],
        endTime: null,
        monthWeekOrdinal: null,
        position: 0,
        paused: false,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        ...overrides,
    };
}

/** A minimal valid ExportSnapshot with every field overridable. */
export function makeSnapshot(overrides: Partial<ExportSnapshot> = {}): ExportSnapshot {
    return {
        format: 'erledigen-export',
        version: 3,
        exportedAt: '2026-01-15T12:00:00.000Z',
        tasks: [],
        somedayTabs: [],
        somedayLists: [],
        projects: [],
        routines: [],
        holidays: [],
        dayNotes: [],
        userPreferences: makeUserPreferences(),
        ...overrides,
    };
}
