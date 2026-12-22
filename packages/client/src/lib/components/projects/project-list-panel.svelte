<script lang="ts">
    import {
        notificationStore,
        projectStore,
        somedayTabStore,
        taskStore,
        uiStore,
    } from '#lib/stores/index.ts';
    import { Icon } from 'svelte-icons-pack';
    import { LuPlus, LuPencil, LuTrash2 } from 'svelte-icons-pack/lu';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';

    // The projects list view: the cards, the new-project form, and
    // edit-in-card. The modal owns the view switch and the delete
    // confirm; this owns the list surface's own forms.

    let {
        onselect,
        ondeleted,
    }: { onselect: (id: string) => void; ondeleted: (id: string) => void } = $props();

    let projects = $derived(projectStore.projects);

    function getTaskCount(tag: string): number {
        return taskStore.tasks.filter(t => t.tags.includes(tag)).length;
    }

    // -- the new-project form ------------------------------------------------

    let showNewForm = $state(false);
    let newProjectName = $state('');
    let newProjectDesc = $state('');
    let creating = $state(false);

    function handleNewKeydown(e: KeyboardEvent) {
        if (e.key === 'Enter' && newProjectName.trim()) {
            void createProject();
        } else if (e.key === 'Escape') {
            cancelNew();
        }
    }

    async function createProject() {
        if (!newProjectName.trim()) return;
        creating = true;
        const result = await projectStore.create({
            name: newProjectName.trim(),
            description: newProjectDesc.trim() || null,
        });
        creating = false;
        if (result) {
            // Auto-tab (USER-16, ADR-011): the project's Someday tab is
            // born with it, carrying the project's tag -- the tab's lists
            // inherit it. The tag is the join key; nothing else links them.
            void somedayTabStore.create({
                name: result.name,
                position: somedayTabStore.items.length,
                projectTag: result.tag,
            });
            newProjectName = '';
            newProjectDesc = '';
            showNewForm = false;
        } else {
            // A failed create must be heard, not just silently kept (the
            // form stays open either way).
            notificationStore.push(i18nStore.t('projects.createFailed'), { kind: 'error' });
        }
    }

    function cancelNew() {
        showNewForm = false;
        newProjectName = '';
        newProjectDesc = '';
    }

    // -- edit-in-card ----------------------------------------------------------

    let editingProjectId = $state<string | null>(null);
    let editName = $state('');
    let editDesc = $state('');

    function startEdit(projectId: string, name: string, description: string | null) {
        editingProjectId = projectId;
        editName = name;
        editDesc = description ?? '';
    }

    function cancelEdit() {
        editingProjectId = null;
        editName = '';
        editDesc = '';
    }

    function handleEditKeydown(e: KeyboardEvent) {
        if (e.key === 'Enter' && editName.trim()) {
            void saveEdit();
        } else if (e.key === 'Escape') {
            cancelEdit();
        }
    }

    async function saveEdit() {
        if (!editingProjectId || !editName.trim()) return;
        await projectStore.update(editingProjectId, {
            name: editName.trim(),
            description: editDesc.trim() || null,
        });
        editingProjectId = null;
    }

    async function deleteProject(id: string) {
        const project = projects.find(p => p.id === id);
        if (!project) return;
        // A project is an umbrella, never a container (ADR-011): the
        // confirm says so; the modal clears any selection after the
        // removal (ondeleted).
        if (!(await uiStore.confirm(i18nStore.t('projects.deleteConfirm', { name: project.name })))) return;
        await projectStore.remove(id);
        ondeleted(id);
    }
</script>

<div class="projects">
    <div class="list-header">
        <h3>{i18nStore.t('modal.projects')}</h3>
        <button class="icon-btn" onclick={() => (showNewForm = true)} aria-label={i18nStore.t('projects.new')}>
            <Icon src={LuPlus} />
        </button>
    </div>

    {#if showNewForm}
        <div class="inline-form">
            <input type="text" bind:value={newProjectName} placeholder={i18nStore.t('projects.namePlaceholder')} aria-label={i18nStore.t('projects.nameAria')} onkeydown={handleNewKeydown} />
            <input type="text" bind:value={newProjectDesc} placeholder={i18nStore.t('projects.descPlaceholder')} aria-label={i18nStore.t('projects.descAria')} onkeydown={handleNewKeydown} />
            <div class="form-actions">
                <button class="btn btn-primary" onclick={createProject} disabled={!newProjectName.trim() || creating}>
                    {creating ? i18nStore.t('projects.creating') : i18nStore.t('projects.create')}
                </button>
                <button class="btn btn-secondary" onclick={cancelNew}>{i18nStore.t('common.cancel')}</button>
            </div>
        </div>
    {/if}

    {#each projects as project (project.id)}
        {#if editingProjectId === project.id}
            <div class="project-card editing">
                <input type="text" bind:value={editName} placeholder={i18nStore.t('projects.namePlaceholder')} aria-label={i18nStore.t('projects.nameAria')} onkeydown={handleEditKeydown} />
                <input type="text" bind:value={editDesc} placeholder={i18nStore.t('projects.descPlaceholder')} aria-label={i18nStore.t('projects.descAria')} onkeydown={handleEditKeydown} />
                <div class="form-actions">
                    <button class="btn btn-primary" onclick={saveEdit}>{i18nStore.t('projects.save')}</button>
                    <button class="btn btn-secondary" onclick={cancelEdit}>{i18nStore.t('common.cancel')}</button>
                </div>
            </div>
        {:else}
            <!-- The card is a plain container; the OPEN affordance is a
                 real button wrapping name/description/meta, so the edit
                 and delete actions nest as SIBLINGS, not inside another
                 interactive control (axe nested-interactive, USER-9).
                 Enter/Space come from the button itself. -->
            <div class="project-card">
                <div class="card-top">
                    <button
                        class="card-open"
                        onclick={() => onselect(project.id)}
                        aria-label={i18nStore.t('projects.open', { name: project.name })}
                    >
                        <div class="project-name">{project.name}</div>
                        {#if project.description}
                            <div class="project-desc">{project.description}</div>
                        {/if}
                        <div class="project-meta">
                            {#if project.startDate}
                                <span>{i18nStore.t('projects.start', { date: project.startDate })}</span>
                            {/if}
                            {#if project.dueDate}
                                <span>{i18nStore.t('projects.due', { date: project.dueDate })}</span>
                            {/if}
                            <span class="task-count">{i18nStore.t('projects.taskCount', { count: getTaskCount(project.tag) })}</span>
                        </div>
                    </button>
                    <div class="card-actions">
                        <button class="icon-btn small" onclick={() => startEdit(project.id, project.name, project.description)} aria-label={i18nStore.t('projects.editProject')}>
                            <Icon src={LuPencil} />
                        </button>
                        <button class="icon-btn small danger" onclick={() => deleteProject(project.id)} aria-label={i18nStore.t('projects.deleteProject')}>
                            <Icon src={LuTrash2} />
                        </button>
                    </div>
                </div>
            </div>
        {/if}
    {/each}

    {#if projectStore.projects.length === 0 && !showNewForm}
        <p class="empty">{i18nStore.t('projects.empty')}</p>
    {/if}
</div>

<style>
    .projects {
        display: flex;
        flex-direction: column;
        gap: 16px;
    }

    .project-card {
        padding: 12px;
        background: var(--color-surface-dim);
        border: 1px solid var(--color-border);
        border-radius: 8px;
        margin-bottom: 8px;
        cursor: pointer;
        transition: border-color 0.15s ease;
    }

    .project-card:hover {
        border-color: var(--color-accent);
    }

    /* The open affordance: a real button covering name/desc/meta, so the
       card body stays a plain (non-interactive) container. */
    .card-open {
        flex: 1;
        min-width: 0;
        background: none;
        border: none;
        padding: 0;
        text-align: start;
        cursor: pointer;
        color: var(--color-text);
        font: inherit;
    }

    .card-open:focus-visible {
        outline: 2px solid var(--color-accent);
        outline-offset: 2px;
        border-radius: 4px;
    }

    .project-card.editing {
        cursor: default;
    }

    .project-card.editing:hover {
        border-color: var(--color-border);
    }

    .project-name {
        font-weight: 600;
        font-size: 14px;
    }

    .project-desc {
        font-size: 13px;
        color: var(--color-text-secondary);
        margin-top: 4px;
    }

    .project-meta {
        font-size: 12px;
        color: var(--color-text-secondary);
        margin-top: 6px;
        display: flex;
        gap: 12px;
    }

    .task-count {
        color: var(--color-text-secondary);
    }

    .icon-btn :global(svg) {
        width: 16px;
        height: 16px;
    }

    .icon-btn.small :global(svg) {
        width: 14px;
        height: 14px;
    }
</style>
