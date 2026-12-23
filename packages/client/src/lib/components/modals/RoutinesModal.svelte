<script lang="ts">
    import Modal from '#lib/components/Modal.svelte';
    import RoutineForm from '#lib/components/routines/routine-form.svelte';
    import RoutineList from '#lib/components/routines/routine-list.svelte';
    import RoutineDetail from '#lib/components/routines/routine-detail.svelte';
    import { routineStore, uiStore } from '#lib/stores/index.ts';
    import { Icon } from 'svelte-icons-pack';
    import { LuPlus } from 'svelte-icons-pack/lu';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import { onMount } from 'svelte';
    import type { Routine } from '@erledigen/shared';

    // The routines modal shell: the view switch (list or one routine's
    // detail) and the form open state (new or editing). The surfaces are
    // panels under components/routines/.

    let { onclose = () => {} }: { onclose?: () => void } = $props();

    onMount(() => {
        // A caller may name the routine to open at (USER-25: the row
        // icon's jump); the detail opens the moment the list lands.
        const wanted = uiStore.modalParams?.routineId ?? null;
        routineStore.fetchAll().then(() => {
            routineStore.fetchStats(routineStore.routines.map(h => h.id));
            if (wanted !== null && routineStore.routines.some(h => h.id === wanted)) {
                closeForm();
                selectedRoutineId = wanted;
            }
        });
    });

    // -- the form (new or edit; only one visible at a time) -----------

    /** The routine being edited, or null for a new one. */
    let editingRoutine = $state<Routine | null>(null);
    let showForm = $state(false);

    function startNew() {
        closeDetail();
        editingRoutine = null;
        showForm = true;
    }

    function startEdit(routine: Routine) {
        closeDetail();
        editingRoutine = routine;
        showForm = true;
    }

    function closeForm() {
        showForm = false;
        editingRoutine = null;
    }

    // -- the detail view ------------------------------------------------

    let selectedRoutineId = $state<string | null>(null);

    const selectedRoutine = $derived(
        selectedRoutineId === null
            ? null
            : (routineStore.routines.find(h => h.id === selectedRoutineId) ?? null),
    );

    function openDetail(routine: Routine): void {
        closeForm();
        selectedRoutineId = routine.id;
        // Refresh this routine's stats so the heatmap history is current.
        void routineStore.fetchStats([routine.id]);
    }

    function closeDetail(): void {
        selectedRoutineId = null;
    }

    // A deleted routine releases a detail selection that pointed at it
    // (the derived selectedRoutine already went null).
    function handleDeleted(id: string) {
        if (id === selectedRoutineId) closeDetail();
    }
</script>

<Modal title={i18nStore.t('modal.routines')} onclose={onclose}>
    <div class="routines">
        {#if selectedRoutine}
            <RoutineDetail routine={selectedRoutine} onback={closeDetail} />
        {:else}
            <div class="list-header">
                <h3>{i18nStore.t('routines.routines')}</h3>
                <button class="icon-btn" onclick={startNew} aria-label={i18nStore.t('routines.new')}>
                    <Icon src={LuPlus} />
                </button>
            </div>

            {#if showForm}
                <RoutineForm editing={editingRoutine} onsaved={closeForm} oncancel={closeForm} />
            {/if}

            <RoutineList onopen={openDetail} onedit={startEdit} ondeleted={handleDeleted} showEmpty={!showForm} />
        {/if}
    </div>
</Modal>

<style>
    .routines {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }
</style>
