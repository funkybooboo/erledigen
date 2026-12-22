<script lang="ts">
    import Modal from '#lib/components/Modal.svelte';
    import HabitForm from '#lib/components/habits/habit-form.svelte';
    import HabitList from '#lib/components/habits/habit-list.svelte';
    import HabitDetail from '#lib/components/habits/habit-detail.svelte';
    import { recurringTaskStore } from '#lib/stores/index.ts';
    import { Icon } from 'svelte-icons-pack';
    import { LuPlus } from 'svelte-icons-pack/lu';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import { onMount } from 'svelte';
    import type { RecurringTask } from '@erledigen/shared';

    // The habits modal shell: the view switch (list or one habit's
    // detail) and the form open state (new or editing). The surfaces are
    // panels under components/habits/.

    let { onclose = () => {} }: { onclose?: () => void } = $props();

    onMount(() => {
        recurringTaskStore.fetchAll().then(() => {
            recurringTaskStore.fetchStats(recurringTaskStore.habits.map(h => h.id));
        });
    });

    // -- the form (new or edit; only one visible at a time) -----------

    /** The habit being edited, or null for a new one. */
    let editingHabit = $state<RecurringTask | null>(null);
    let showForm = $state(false);

    function startNew() {
        closeDetail();
        editingHabit = null;
        showForm = true;
    }

    function startEdit(habit: RecurringTask) {
        closeDetail();
        editingHabit = habit;
        showForm = true;
    }

    function closeForm() {
        showForm = false;
        editingHabit = null;
    }

    // -- the detail view ------------------------------------------------

    let selectedHabitId = $state<string | null>(null);

    const selectedHabit = $derived(
        selectedHabitId === null
            ? null
            : (recurringTaskStore.habits.find(h => h.id === selectedHabitId) ?? null),
    );

    function openDetail(habit: RecurringTask): void {
        closeForm();
        selectedHabitId = habit.id;
        // Refresh this habit's stats so the heatmap history is current.
        void recurringTaskStore.fetchStats([habit.id]);
    }

    function closeDetail(): void {
        selectedHabitId = null;
    }

    // A deleted habit releases a detail selection that pointed at it
    // (the derived selectedHabit already went null).
    function handleDeleted(id: string) {
        if (id === selectedHabitId) closeDetail();
    }
</script>

<Modal title={i18nStore.t('modal.habits')} onclose={onclose}>
    <div class="habits">
        {#if selectedHabit}
            <HabitDetail habit={selectedHabit} onback={closeDetail} />
        {:else}
            <div class="list-header">
                <h3>{i18nStore.t('habits.recurringTasks')}</h3>
                <button class="icon-btn" onclick={startNew} aria-label={i18nStore.t('habits.new')}>
                    <Icon src={LuPlus} />
                </button>
            </div>

            {#if showForm}
                <HabitForm editing={editingHabit} onsaved={closeForm} oncancel={closeForm} />
            {/if}

            <HabitList onopen={openDetail} onedit={startEdit} ondeleted={handleDeleted} showEmpty={!showForm} />
        {/if}
    </div>
</Modal>

<style>
    .habits {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }
</style>
