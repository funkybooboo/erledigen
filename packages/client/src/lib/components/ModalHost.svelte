<script lang="ts">
    import { uiStore } from '#lib/stores/index.ts';
    import SummaryModal from './modals/SummaryModal.svelte';
    import ProjectsModal from './modals/ProjectsModal.svelte';
    import RoutinesModal from './modals/RoutinesModal.svelte';
    import CalendarModal from './modals/CalendarModal.svelte';
    import SearchModal from './modals/SearchModal.svelte';
    import NotesModal from './modals/NotesModal.svelte';
    import FilterModal from './modals/FilterModal.svelte';
    import TrashModal from './modals/TrashModal.svelte';
    import ThemeModal from './modals/ThemeModal.svelte';
    import SettingsModal from './modals/SettingsModal.svelte';
    import HelpModal from './modals/HelpModal.svelte';
    import TaskDetailModal from './modals/TaskDetailModal.svelte';
    import ConfirmModal from './modals/ConfirmModal.svelte';

    let activeModal = $derived(uiStore.activeModal);

    function close() {
        uiStore.closeModal();
    }
</script>

{#if activeModal === 'summary'}
    <SummaryModal onclose={close} />
{:else if activeModal === 'projects'}
    <ProjectsModal onclose={close} />
{:else if activeModal === 'routines'}
    <RoutinesModal onclose={close} />
{:else if activeModal === 'calendar'}
    <CalendarModal onclose={close} />
{:else if activeModal === 'search'}
    <SearchModal onclose={close} />
{:else if activeModal === 'notes'}
    <NotesModal onclose={close} />
{:else if activeModal === 'filter'}
    <FilterModal onclose={close} />
{:else if activeModal === 'trash'}
    <TrashModal onclose={close} />
{:else if activeModal === 'theme'}
    <ThemeModal onclose={close} />
{:else if activeModal === 'settings'}
    <SettingsModal onclose={close} />
{:else if activeModal === 'help'}
    <HelpModal onclose={close} />
{:else if activeModal === 'taskDetail'}
    <TaskDetailModal onclose={close} />
{/if}

<!-- Destructive-action confirmations layer on top of any modal (or on the
     bare app when triggered by the keyboard delete binding). -->
{#if uiStore.confirmRequest}
    <ConfirmModal
        message={uiStore.confirmRequest.message}
        confirmLabel={uiStore.confirmRequest.confirmLabel}
    />
{/if}