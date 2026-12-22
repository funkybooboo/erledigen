<script lang="ts">
    import Modal from '#lib/components/Modal.svelte';
    import ProjectListPanel from '#lib/components/projects/project-list-panel.svelte';
    import ProjectDetailPanel from '#lib/components/projects/project-detail-panel.svelte';
    import { projectStore, recurringTaskStore, uiStore } from '#lib/stores/index.ts';
    import { onMount } from 'svelte';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';

    // The projects modal shell: the view switch and the selection. The
    // surfaces (list, gathered home) are panels under components/projects/
    // -- the SettingsModal discipline.

    let { onclose = () => {} }: { onclose?: () => void } = $props();

    onMount(() => {
        projectStore.fetchAll();
        // Routines + their streaks ride the gathered view (USER-17).
        void recurringTaskStore.fetchAll().then(() => {
            void recurringTaskStore.fetchStats(recurringTaskStore.habits.map(h => h.id));
        });
        // A cross-link can open the modal straight onto one project's
        // home (chips hop here).
        const target = uiStore.modalParams?.projectId;
        if (target) selectedProjectId = target;
    });

    let selectedProjectId = $state<string | null>(null);
    let selectedProject = $derived(projectStore.projects.find(p => p.id === selectedProjectId));

    // A deleted project releases the selection wherever the delete
    // came from (list card or the home's own header).
    function handleDeleted(id: string) {
        if (selectedProjectId === id) {
            selectedProjectId = null;
        }
    }
</script>

<Modal title={i18nStore.t('modal.projects')} onclose={onclose}>
    {#if selectedProject}
        <ProjectDetailPanel project={selectedProject} onback={() => (selectedProjectId = null)} ondeleted={handleDeleted} />
    {:else}
        <ProjectListPanel onselect={id => (selectedProjectId = id)} ondeleted={handleDeleted} />
    {/if}
</Modal>
