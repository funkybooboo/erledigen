/**
 * Refetch every store from the server -- used after a JSON restore
 * (ADR-009), where the response replaced all application data at once
 * and no per-row event can describe the change.
 *
 * The restore broadcast (data:restored) covers OTHER connected clients;
 * this covers the restoring client itself, which the server skips for
 * its own events (the realtime double-skip).
 */

import { dayNoteStore } from './day-note-store.svelte';
import { holidayStore } from './holiday-store.svelte';
import { preferencesStore } from './preferences-store.svelte';
import { projectStore } from './project-store.svelte';
import { recurringTaskStore } from './recurring-task-store.svelte';
import { somedayListStore } from './someday-list-store.svelte';
import { somedayTabStore } from './someday-tab-store.svelte';
import { tagStore } from './tag-store.svelte';
import { taskStore } from './task-store.svelte';

export async function refetchAllStores(): Promise<void> {
    // Preferences too: a restore includes the snapshot's preferences,
    // so the theme may legitimately flip on this client.
    await Promise.all([
        preferencesStore.load(),
        taskStore.fetchAll(),
        tagStore.fetchAll(),
        projectStore.fetchAll(),
        somedayTabStore.fetchAll(),
        somedayListStore.fetchAll(),
        holidayStore.fetchAll(),
        dayNoteStore.fetchAll(),
        recurringTaskStore.fetchAll(),
    ]);
}
