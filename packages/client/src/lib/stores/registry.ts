/**
 * The store registry: every data store that speaks to the server,
 * in one array.
 *
 * The WS lifecycle (init/destroy per store) and the bulk refetch are
 * registry operations, not hand-listed lines in +layout -- a new store
 * registers here once and its lifecycle cannot be forgotten. The
 * registry preserves the two orderings that matter:
 *
 * - Tags fetch AFTER preferences land (the layout's onMount): tag
 *   color auto-assignment reads the persisted tagColors map, and
 *   fetching against defaults would race the user's saved colors.
 * - Everything else fetches immediately, in parallel.
 *
 * refetchAllStores (the ADR-009 restore path) keeps its own parallel
 * shape -- see refetch-all.ts.
 */

import { dayNoteStore } from './day-note-store.svelte';
import { holidayStore } from './holiday-store.svelte';
import { projectStore } from './project-store.svelte';
import { recurringTaskStore } from './recurring-task-store.svelte';
import { somedayListStore } from './someday-list-store.svelte';
import { somedayTabStore } from './someday-tab-store.svelte';
import { tagStore } from './tag-store.svelte';
import { taskStore } from './task-store.svelte';

/** Every store with a WebSocket subscription. All expose
 *  initWebSocket/destroyWebSocket; all but tagStore expose fetchAll
 *  (tags derive from tasks -- their refetch rides task events). */
const wsStores = [
    taskStore,
    tagStore,
    projectStore,
    somedayTabStore,
    somedayListStore,
    holidayStore,
    dayNoteStore,
    recurringTaskStore,
];

/** Subscribe every store to the server's broadcasts. */
export function initAllWebSockets(): void {
    for (const store of wsStores) store.initWebSocket();
}

/** Unsubscribe every store (layout teardown). */
export function destroyAllWebSockets(): void {
    for (const store of wsStores) store.destroyWebSocket();
}

/** Fetch every server-backed store except preferences and tags (the
 *  layout staggers those: preferences first, then tags -- see the
 *  module comment). Recurring templates stay unloaded at boot --
 *  the Habits modal fetches them on open -- so the boot fetch set
 *  matches the pre-registry behavior exactly. */
export function fetchDataStores(): void {
    for (const store of wsStores) {
        if (store === tagStore || store === recurringTaskStore) continue;
        void store.fetchAll();
    }
}
