<script lang="ts">
    import InlineAddTask from '#lib/components/InlineAddTask.svelte';
    import TaskRow from '#lib/components/TaskRow.svelte';
    import HillProgress from '#lib/components/HillProgress.svelte';
    import {
        notificationStore,
        projectStore,
        recurringTaskStore,
        somedayListStore,
        somedayTabStore,
        taskStore,
        uiStore,
    } from '#lib/stores/index.ts';
    import { gatherProjectHome } from '#lib/projects/project-home.ts';
    import { container } from '#lib/app/container.ts';
    import { Icon } from 'svelte-icons-pack';
    import { LuArrowLeft, LuPencil, LuTrash2, LuCheck, LuListPlus } from 'svelte-icons-pack/lu';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import type { Project } from '@erledigen/shared';

    // The project home (USER-17, ADR-011): one project's gathered view.
    // The tag is the join key -- everything here already lives on days or
    // in someday lists. The home reads; it never moves or contains.

    let { project, onback, ondeleted }: { project: Project; onback: () => void; ondeleted: (id: string) => void } =
        $props();

    // -- the gathered home --------------------------------------------------

    let home = $derived(
        gatherProjectHome(
            project,
            taskStore.tasks,
            somedayListStore.items,
            recurringTaskStore.habits,
            recurringTaskStore.stats,
        ),
    );

    let projectTab = $derived(
        somedayTabStore.items.find(t => t.projectTag === project.tag) ?? null,
    );
    // New members park in the project tab's first list; without one they
    // land Unlisted (the default tab's catch-all) and still gather here.
    let projectListId = $derived(
        projectTab
            ? (somedayListStore.sortedLists.find(l => l.tabId === projectTab.id)?.id ?? null)
            : null,
    );

    // -- metadata: dates, hill, done ---------------------------------------

    let startValue = $state('');
    let dueValue = $state('');
    $effect(() => {
        startValue = project.startDate ?? '';
        dueValue = project.dueDate ?? '';
    });

    function patchDate(field: 'startDate' | 'dueDate', value: string): void {
        void projectStore.update(project.id, { [field]: value === '' ? null : value });
    }

    async function markComplete(): Promise<void> {
        const updated = await projectStore.update(project.id, {
            completedAt: container.clock.timestamp(),
        });
        if (!updated) {
            notificationStore.push(i18nStore.t('projects.markCompleteFailed'), { kind: 'error' });
        }
    }

    async function reopen(): Promise<void> {
        await projectStore.update(project.id, { completedAt: null });
    }

    // -- edit-in-detail ------------------------------------------------------

    let editing = $state(false);
    let editName = $state('');
    let editDesc = $state('');

    function startEdit() {
        editing = true;
        editName = project.name;
        editDesc = project.description ?? '';
    }

    function cancelEdit() {
        editing = false;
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
        if (!editName.trim()) return;
        await projectStore.update(project.id, {
            name: editName.trim(),
            description: editDesc.trim() || null,
        });
        editing = false;
    }

    async function deleteProject() {
        // A project is an umbrella, never a container (ADR-011): deleting
        // it leaves the work in place -- the tasks keep the project tag
        // -- so the confirm says so. Nothing destructive beyond the
        // umbrella itself.
        if (!(await uiStore.confirm(i18nStore.t('projects.deleteConfirm', { name: project.name })))) return;
        await projectStore.remove(project.id);
        ondeleted(project.id);
    }

    // -- add list from the project -------------------------------------------

    let showAddListForm = $state(false);
    let newListName = $state('');

    async function addProjectList(): Promise<void> {
        const name = newListName.trim();
        if (!name) return;
        let tab = projectTab;
        if (!tab) {
            // The auto-tab is missing (an older project, or the tab was
            // deleted): recreate it -- the tag is still the link.
            tab = await somedayTabStore.create({
                name: project.name,
                position: somedayTabStore.items.length,
                projectTag: project.tag,
            });
        }
        if (!tab) {
            notificationStore.push(i18nStore.t('someday.createTabFailed'), { kind: 'error' });
            return;
        }
        const created = await somedayListStore.create({
            tabId: tab.id,
            name,
            position: somedayListStore.items.length,
        });
        if (!created) {
            notificationStore.push(i18nStore.t('someday.createListFailed'), { kind: 'error' });
            return;
        }
        newListName = '';
        showAddListForm = false;
    }

    function cancelAddList() {
        newListName = '';
        showAddListForm = false;
    }

    function handleAddListKeydown(e: KeyboardEvent) {
        if (e.key === 'Enter') {
            e.preventDefault();
            void addProjectList();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            cancelAddList();
        }
    }
</script>

<div class="detail-view">
    <button class="back-btn" onclick={onback}>
        <Icon src={LuArrowLeft} />
        <span>{i18nStore.t('projects.backToList')}</span>
    </button>

    <div class="detail-header">
        <h3 class="detail-name">{project.name}</h3>
        <div class="detail-actions">
            {#if !editing}
                <button class="icon-btn" onclick={startEdit} aria-label={i18nStore.t('projects.editProject')}>
                    <Icon src={LuPencil} />
                </button>
            {/if}
            <button class="icon-btn danger" onclick={deleteProject} aria-label={i18nStore.t('projects.deleteProject')}>
                <Icon src={LuTrash2} />
            </button>
        </div>
    </div>

    {#if editing}
        <div class="inline-form">
            <input type="text" bind:value={editName} placeholder={i18nStore.t('projects.namePlaceholder')} aria-label={i18nStore.t('projects.nameAria')} onkeydown={handleEditKeydown} />
            <input type="text" bind:value={editDesc} placeholder={i18nStore.t('projects.descPlaceholder')} aria-label={i18nStore.t('projects.descAria')} onkeydown={handleEditKeydown} />
            <div class="form-actions">
                <button class="btn btn-primary" onclick={saveEdit}>{i18nStore.t('projects.save')}</button>
                <button class="btn btn-secondary" onclick={cancelEdit}>{i18nStore.t('common.cancel')}</button>
            </div>
        </div>
    {:else}
        {#if project.description}
            <p class="detail-desc">{project.description}</p>
        {/if}

        <div class="meta-row">
            <label class="meta-date">
                <span>{i18nStore.t('projects.startLabel')}</span>
                <input
                    type="date"
                    value={startValue}
                    onchange={(e) => patchDate('startDate', (e.currentTarget as HTMLInputElement).value)}
                    aria-label={i18nStore.t('projects.startAria')}
                />
            </label>
            <label class="meta-date">
                <span>{i18nStore.t('projects.dueLabel')}</span>
                <input
                    type="date"
                    value={dueValue}
                    onchange={(e) => patchDate('dueDate', (e.currentTarget as HTMLInputElement).value)}
                    aria-label={i18nStore.t('projects.dueAria')}
                />
            </label>
            <HillProgress projectId={project.id} position={project.hillPosition} />
            <div class="complete-box">
                {#if project.completedAt}
                    <span class="completed-at">{i18nStore.t('projects.completedOn', { date: project.completedAt.slice(0, 10) })}</span>
                    <button class="btn btn-secondary" onclick={reopen}>{i18nStore.t('projects.reopen')}</button>
                {:else}
                    <button class="btn btn-primary" onclick={markComplete}>{i18nStore.t('projects.markComplete')}</button>
                {/if}
            </div>
        </div>

        <!-- Create from the project: the grammar input (task, or a
             habit when a routine phrase is typed) auto-applies the
             project tag; + add list parks a new shelf under the
             project's tab. -->
        <InlineAddTask
            date=""
            somedayListId={projectListId}
            autoTag={project.tag}
            oncreated={() => {}}
        />
        {#if showAddListForm}
            <div class="add-list-form">
                <input
                    type="text"
                    bind:value={newListName}
                    placeholder={i18nStore.t('someday.listNamePlaceholder')}
                    aria-label={i18nStore.t('projects.newProjectListName')}
                    onkeydown={handleAddListKeydown}
                />
                <button class="icon-btn" onclick={addProjectList} aria-label={i18nStore.t('someday.createList')}>
                    <Icon src={LuCheck} size={14} />
                </button>
            </div>
        {:else}
            <button class="add-list-btn" onclick={() => (showAddListForm = true)}>
                <Icon src={LuListPlus} size={13} />
                {i18nStore.t('projects.addList')}
            </button>
        {/if}

        {#if home.backlog.length > 0}
            <section class="home-section" aria-labelledby="project-backlog-heading">
                <h4 id="project-backlog-heading" class="modal-section-heading">{i18nStore.t('projects.backlogHeading')}</h4>
                {#each home.backlog as group (group.listId ?? 'unlisted')}
                    <div class="home-group">
                        <div class="home-group-title">
                            {group.listId !== null ? group.listName : i18nStore.t('someday.unlisted')}
                        </div>
                        <div class="home-tasks">
                            {#each group.tasks as task (task.id)}
                                <TaskRow {task} dragEnabled={false} />
                            {/each}
                        </div>
                    </div>
                {/each}
            </section>
        {/if}

        {#if home.scheduled.length > 0}
            <section class="home-section" aria-labelledby="project-scheduled-heading">
                <h4 id="project-scheduled-heading" class="modal-section-heading">{i18nStore.t('projects.scheduledHeading')}</h4>
                {#each home.scheduled as day (day.date)}
                    <div class="home-group">
                        <div class="home-group-title">{container.clock.formatDate(day.date, 'full')}</div>
                        <div class="home-tasks">
                            {#each day.tasks as task (task.id)}
                                <TaskRow {task} dragEnabled={false} />
                            {/each}
                        </div>
                    </div>
                {/each}
            </section>
        {/if}

        {#if home.routines.length > 0}
            <section class="home-section" aria-labelledby="project-routines-heading">
                <h4 id="project-routines-heading" class="modal-section-heading">{i18nStore.t('projects.routinesHeading')}</h4>
                {#each home.routines as { habit, streak } (habit.id)}
                    <div class="routine-row">
                        <span class="routine-text">{habit.text}</span>
                        {#if streak > 0}
                            <span class="streak-badge">{i18nStore.t('projects.streakDays', { count: streak })}</span>
                        {/if}
                    </div>
                {/each}
            </section>
        {/if}

        <section class="home-section" aria-labelledby="project-done-heading">
            <h4 id="project-done-heading" class="modal-section-heading">{i18nStore.t('projects.doneHeading', { count: home.doneCount })}</h4>
            {#if home.doneRecent.length > 0}
                <div class="home-tasks">
                    {#each home.doneRecent as task (task.id)}
                        <TaskRow {task} dragEnabled={false} />
                    {/each}
                </div>
            {:else}
                <p class="home-empty">{i18nStore.t('projects.doneEmpty')}</p>
            {/if}
        </section>
    {/if}
</div>

<style>
    .detail-view {
        display: flex;
        flex-direction: column;
        gap: 16px;
    }

    .back-btn {
        display: flex;
        align-items: center;
        gap: 6px;
        background: none;
        border: none;
        color: var(--color-text-secondary);
        font-size: 13px;
        cursor: pointer;
        padding: 4px 0;
    }

    .back-btn:hover {
        color: var(--color-text);
    }

    .detail-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 8px;
    }

    .detail-actions {
        display: flex;
        gap: 4px;
    }

    .detail-name {
        font-size: 18px;
        font-weight: 700;
        margin: 0;
        color: var(--color-text);
    }

    .detail-desc {
        font-size: 14px;
        color: var(--color-text-secondary);
        margin: 0;
    }

    /* Metadata row: editable dates, the hill, and the explicit
       Mark complete (nothing stamps itself -- ADR-011). */
    .meta-row {
        display: flex;
        align-items: flex-end;
        gap: 16px;
        flex-wrap: wrap;
    }

    .meta-date {
        display: flex;
        flex-direction: column;
        gap: 2px;
        font-size: 12px;
        color: var(--color-text-secondary);
    }

    .meta-date input {
        font-size: 13px;
        padding: 2px 4px;
        border: 1px solid var(--color-border);
        border-radius: 4px;
        background: var(--color-surface);
        color: var(--color-text);
    }

    .complete-box {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-inline-start: auto;
    }

    .completed-at {
        font-size: 12px;
        color: var(--color-text-secondary);
    }

    .add-list-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        background: none;
        border: none;
        font-size: 12px;
        color: var(--color-text-secondary);
        cursor: pointer;
        padding: 2px 6px;
        border-radius: 4px;
        transition: color 0.15s, background-color 0.15s;
    }

    .add-list-btn:hover {
        color: var(--color-text);
        background: var(--color-surface-hover);
    }

    .add-list-form {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .add-list-form input {
        font-size: 12px;
        padding: 2px 6px;
        border: 1px solid var(--color-accent);
        border-radius: 4px;
        outline: none;
        background: var(--color-surface);
        color: var(--color-text);
        width: 160px;
    }

    .home-section {
        margin-top: 8px;
    }

    .home-group {
        margin-bottom: 10px;
    }

    .home-group-title {
        font-size: 12px;
        font-weight: 600;
        color: var(--color-text-secondary);
        margin-bottom: 4px;
    }

    .home-tasks {
        display: flex;
        flex-direction: column;
    }

    .routine-row {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 4px 2px;
        font-size: 14px;
    }

    .routine-text {
        flex: 1;
        min-width: 0;
    }

    .streak-badge {
        font-size: 12px;
        color: var(--color-accent);
        background: color-mix(in oklab, var(--color-accent) 12%, transparent);
        border-radius: 4px;
        padding: 1px 6px;
        flex-shrink: 0;
    }

    .home-empty {
        font-size: 13px;
        color: var(--color-text-secondary);
        margin: 4px 0;
    }

    .icon-btn :global(svg) {
        width: 16px;
        height: 16px;
    }

    .back-btn :global(svg) {
        width: 16px;
        height: 16px;
    }
</style>
