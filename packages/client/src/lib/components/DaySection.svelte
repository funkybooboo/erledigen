<script lang="ts">
    import TaskRow from './TaskRow.svelte';
    import InlineAddTask from './InlineAddTask.svelte';
    import SectionHeader from './SectionHeader.svelte';
    import DayNoteField from './DayNoteField.svelte';
    import { createNewlyCreatedTracker } from '#lib/tasks/newly-created.svelte.ts';
    import { commitZoneDrop, zoneDragLeave, zoneDragOver } from '#lib/ui/nnd-zone.ts';
    import { snapInsertBeforeId } from '#lib/tasks/drag-reorder.ts';
    import { TASK_CONSTRAINTS } from '@erledigen/shared';
    import type { Task, UpdateTaskInput } from '@erledigen/shared';
    import { container } from '#lib/app/container.ts';
    import {
        dragStore,
        holidayStore,
        preferencesStore,
        projectStore,
        taskStore,
        uiStore,
    } from '#lib/stores/index.ts';
    import { dueNagOn, milestonesOn } from '#lib/projects/project-milestones.ts';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';

    let { id, dateStr, label, tasks }: { id: string; dateStr: string; label: string; tasks: Task[] } = $props();

    const todayStr = $derived(preferencesStore.today);
    let isToday = $derived(dateStr === todayStr);
    let taskCount = $derived(tasks.length);
    let completedCount = $derived(tasks.filter(t => t.completed).length);

    // Distinct from the section's own `id` (day-{dateStr}, used as the
    // scroll/navigation target) -- duplicate DOM ids break getElementById
    // and Playwright's strict locators.
    let sectionId = $derived(`day-${dateStr}-header`);
    let dateParts = $derived(container.clock.formatDateParts(dateStr));

    // Flash tracker for freshly created rows (shared helper: the SvelteSet
    // reactivity trap is documented in one place).
    let newlyCreated = createNewlyCreatedTracker();

    // Named dates on this day render as a banner strip above the
    // header (v0.9.0 holidays). Store read is reactive, so a Settings
    // add/import updates already-rendered sections immediately.
    let holidays = $derived(holidayStore.holidaysOn(dateStr));

    // Project milestones draw the same way (USER-19): the project's
    // start/due/completed dates as quiet banner chips, plus the nag --
    // an uncompleted project whose due date passed keeps its due note
    // on today until it is marked complete.
    const MILESTONE_LABELS = {
        starts: 'projects.startsBanner',
        due: 'projects.dueBanner',
        completed: 'projects.completedBanner',
    } as const;
    let milestones = $derived([
        ...milestonesOn(projectStore.projects, dateStr),
        ...dueNagOn(projectStore.projects, dateStr, todayStr),
    ]);

    // Instance of the section's InlineAddTask, for the store-driven focus
    // request below (bind:this, no DOM queries).
    let addInput: InlineAddTask;

    // The global add-task binding (n/a) asks through the store; the section
    // whose date matches claims the request and focuses its input.
    $effect(() => {
        if (uiStore.consumeAddInputFocus(dateStr)) {
            addInput?.focusInput();
        }
    });

    function handleTaskCreated(id: string) {
        newlyCreated.add(id);
    }

    // --- drop zone (native HTML5 DnD) -----------------------------------

    let zoneId = $derived(`day:${dateStr}`);
    let isOver = $derived(dragStore.draggingTask !== null && dragStore.overZone === zoneId);
    /** Insertion line snaps to block boundaries (sub-tasks render
     *  glued to their parent, so "before a sub-task" means after the
     *  parent's whole block). */
    let indicatorBeforeId = $derived(
        isOver ? snapInsertBeforeId(tasks, dragStore.insertBeforeId) : null,
    );

    let listEl = $state<HTMLDivElement | undefined>(undefined);

    function handleDragOver(e: DragEvent) {
        zoneDragOver(zoneId, e, listEl);
    }

    function handleDragLeave(e: DragEvent) {
        // currentTarget is the section the handler is bound to.
        zoneDragLeave(zoneId, e, e.currentTarget as HTMLElement);
    }

    function handleDrop(e: DragEvent) {
        e.preventDefault();
        const dragged = dragStore.draggingTask;
        if (!dragged || dragStore.overZone !== zoneId) return;
        // Moving between days rides along with the position rewrite;
        // same-zone drops only touch positions.
        const baseInput: UpdateTaskInput = {};
        if (dragged.date !== dateStr) baseInput.date = dateStr;
        commitZoneDrop(tasks, dragged, baseInput, (id, input) => void taskStore.update(id, input));
    }
    /** The section's own inline add (USER-27): creates a task placed
     *  directly after the heading -- one manual sequence, the task
     *  belongs to the section above it by position. */
    async function submitSectionAdd(e: SubmitEvent, heading: Task): Promise<void> {
        e.preventDefault();
        const form = e.currentTarget as HTMLFormElement | null;
        const input = form?.querySelector<HTMLInputElement>('input');
        const text = input?.value.trim() ?? '';
        if (!text) return;
        const created = await taskStore.create({
            text,
            date: dateStr,
            afterTaskId: heading.id,
        });
        if (created) {
            if (input) input.value = '';
            newlyCreated.add(created.id);
        }
    }
</script>

<section
    {id}
    class="day-section"
    class:today={isToday}
    class:drop-target={isOver}
    role="listitem"
    aria-label={label}
    ondragover={handleDragOver}
    ondragleave={handleDragLeave}
    ondrop={handleDrop}
>
    {#if holidays.length > 0}
        <div class="holiday-banner" aria-label={i18nStore.t('daySection.holidayBanner', { names: holidays.map(h => h.name).join(', ') })}>
            {holidays.map(h => h.name).join(' - ')}
        </div>
    {/if}
    {#if milestones.length > 0}
        <div class="milestone-banners">
            {#each milestones as milestone (milestone.project.id + milestone.kind)}
                <span class="milestone-banner" class:due={milestone.kind === 'due'}>
                    {i18nStore.t(MILESTONE_LABELS[milestone.kind], { name: milestone.project.name })}
                </span>
            {/each}
        </div>
    {/if}
    <SectionHeader
        {sectionId}
        title={label}
        {dateParts}
        {taskCount}
        {completedCount}
        {isToday}
    />
    <!-- The day's margin note (v0.10.0): part of the day, never a task,
         collapsed when empty. -->
    <DayNoteField {dateStr} {label} />
    <div class="task-list" bind:this={listEl} role="list">
        {#each tasks as task (task.id)}
            <div
                class="task-row-wrapper"
                class:sub-task={task.parentId !== null}
                class:drop-before={indicatorBeforeId === task.id}
                data-task-id={task.id}
            >
                <TaskRow {task} isNew={newlyCreated.has(task.id)} />
                {#if task.parentId === null && task.text.startsWith('# ')}
                    <form
                        class="section-add"
                        onsubmit={(e) => submitSectionAdd(e, task)}
                    >
                        <input
                            type="text"
                            class="section-add-input"
                            placeholder={i18nStore.t('daySection.sectionAddPlaceholder', {
                                name: task.text.slice(2).trim(),
                            })}
                            aria-label={i18nStore.t('daySection.sectionAddPlaceholder', {
                                name: task.text.slice(2).trim(),
                            })}
                            maxlength={TASK_CONSTRAINTS.MAX_TEXT_LENGTH}
                        />
                    </form>
                {/if}
            </div>
        {/each}
    </div>
    <InlineAddTask bind:this={addInput} date={dateStr} oncreated={handleTaskCreated} />
</section>

<style>
    .section-add {
        margin: 0 0 4px 4px;
    }

    .section-add-input {
        width: 100%;
        max-width: 420px;
        font-size: var(--fs-body);
        padding: 3px 8px;
        border: 1px solid var(--color-border);
        border-radius: 6px;
        background: var(--color-surface);
        color: var(--color-text);
    }

    .section-add-input:focus {
        outline: none;
        border-color: var(--color-border-focus);
    }

    .day-section {
        margin-bottom: 16px;
    }

    .day-section.today {
        background: var(--color-accent-light);
        margin: -8px -12px 16px -12px;
        padding: 8px 12px;
        border-radius: 8px;
    }

    /* Named-date banner above the header: a quiet accent strip that
       reads in both themes (token inversion, not a theme fork). */
    .holiday-banner {
        display: inline-block;
        margin-bottom: 4px;
        padding: 2px 10px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 600;
        color: var(--color-accent);
        background: color-mix(in oklab, var(--color-accent) 10%, transparent);
        border: 1px solid color-mix(in oklab, var(--color-accent) 25%, transparent);
    }

    /* Project milestones (USER-19): the same banner family as holidays
       -- quiet pills, visually distinct. Due (and the overdue nag)
       carries the danger tint; starts/completed stay neutral. */
    .milestone-banners {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-bottom: 4px;
    }

    .milestone-banner {
        display: inline-block;
        padding: 2px 10px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 600;
        color: var(--color-text-secondary);
        background: var(--color-surface-dim);
        border: 1px solid var(--color-border);
    }

    .milestone-banner.due {
        color: var(--color-danger);
        background: color-mix(in oklab, var(--color-danger) 8%, transparent);
        border-color: color-mix(in oklab, var(--color-danger) 25%, transparent);
    }

    /* Drop-zone highlight while a drag hovers this day, and the 2px
       insertion line above the row the task would land before. */
    .day-section.drop-target {
        background: color-mix(in oklab, var(--color-accent) 7%, transparent);
        border-radius: 8px;
    }

    .task-row-wrapper.drop-before {
        box-shadow: inset 0 2px 0 0 var(--color-accent);
    }

    .task-list {
        display: flex;
        flex-direction: column;
    }

    /* Logical inset: sub-tasks indent toward the reading start, so an
       RTL locale mirrors the whole hierarchy (USER-15). */
    .task-row-wrapper.sub-task {
        margin-inline-start: 24px;
    }
</style>