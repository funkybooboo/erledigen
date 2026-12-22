<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { Task, UpdateTaskInput } from '@erledigen/shared';

    import { dragStore, taskStore } from '#lib/stores/index.ts';
    import { commitZoneDrop, zoneDragLeave, zoneDragOver } from '#lib/ui/nnd-zone.ts';
    import { snapInsertBeforeId } from '#lib/tasks/drag-reorder.ts';
    import type { NewlyCreatedTracker } from '#lib/tasks/newly-created.svelte.ts';
    import TaskRow from '../TaskRow.svelte';
    import InlineAddTask from '../InlineAddTask.svelte';

    // One Someday group: a drop zone, its header (caller-authored via
    // the header snippet -- the rename row, the project chip, the
    // hover actions differ per section type), the task rows, and the
    // inline add form. The panel owns tabs and list CRUD; this owns
    // the per-section drag mechanics (the DEV-13 list-section extract
    // that DEV-14 finishes).

    interface Props {
        /** Stable drag-zone id (zoneDrag* bookkeeping + indicator state). */
        zone: string;
        /** The section's tasks in display order (indicator + reorder target). */
        tasks: Task[];
        /** What a drop assigns: the list id, or null for the unlisted zone. */
        dropListId: string | null;
        /** The header row (rename/editor/chip/actions) -- caller-authored. */
        header: Snippet;
        /** Called as the tasks-list element binds, so a zone shared with the
         *  caller (the unlisted section's padding fallback) can reuse it. */
        onElReady?: (el: HTMLDivElement | undefined) => void;
        /** Row-flash bookkeeping shared with the panel (SvelteSet-backed). */
        newlyCreated: NewlyCreatedTracker;
        /** InlineAddTask pass-through arguments (date is "" -- Someday is undated). */
        addDate: string;
        addSomedayListId?: string | null;
        autoTag?: string | null;
        onCreated: (id: string) => void;
    }

    let {
        zone,
        tasks,
        dropListId,
        header,
        onElReady,
        newlyCreated,
        addDate,
        addSomedayListId = null,
        autoTag = null,
        onCreated,
    }: Props = $props();

    let listEl: HTMLDivElement | undefined = $state();
    $effect(() => {
        onElReady?.(listEl);
    });

    let overZone = $derived(dragStore.overZone === zone && dragStore.draggingTask !== null);
    let indicator = $derived(
        dragStore.overZone === zone ? snapInsertBeforeId(tasks, dragStore.insertBeforeId) : null,
    );

    // A drop parks the dragged task in this section: date cleared (it
    // was a day task), the list id assigned. Same mechanics as the
    // panel owned before the extract, one implementation now.
    function drop(e: DragEvent) {
        e.preventDefault();
        e.stopPropagation();
        const dragged = dragStore.draggingTask;
        if (!dragged) return;
        const base: UpdateTaskInput = {};
        if (dragged.date !== null) base.date = null;
        if (dragged.somedayListId !== dropListId) base.somedayListId = dropListId;
        commitZoneDrop(tasks, dragged, base, (id, input) => void taskStore.update(id, input));
    }
</script>

<div
    class="someday-group"
    class:drop-target={overZone}
    role="listitem"
    ondragover={(e) => zoneDragOver(zone, e, listEl)}
    ondragleave={(e) => zoneDragLeave(zone, e, e.currentTarget)}
    ondrop={drop}
>
    {@render header()}
    <div class="group-tasks" role="list" bind:this={listEl}>
        {#each tasks as task (task.id)}
            <div
                class="task-row-wrapper"
                data-task-id={task.id}
                class:drop-before={indicator === task.id}
            >
                <TaskRow {task} isNew={newlyCreated.has(task.id)} />
            </div>
        {/each}
    </div>
    <InlineAddTask
        date={addDate}
        somedayListId={addSomedayListId}
        {autoTag}
        oncreated={onCreated}
    />
</div>

<style>
    .someday-group {
        margin-bottom: 16px;
        padding: 0 12px;
    }

    /* Drop-zone highlight + insertion line (same treatment as the day
       sections; see DaySection.svelte). */
    .someday-group.drop-target {
        background: color-mix(in oklab, var(--color-accent) 7%, transparent);
        border-radius: 8px;
    }

    .task-row-wrapper.drop-before {
        box-shadow: inset 0 2px 0 0 var(--color-accent);
    }

    .group-tasks {
        display: flex;
        flex-direction: column;
    }

    /* The header snippet's action row (caller-authored classes, hence
       :global) reveals on hover of THIS group root -- the reveal rule
       lives with the element it watches. Keyboard focus reveals it too
       (USER-9); the base styles live with the callers. */
    .someday-group:hover :global(.group-actions),
    :global(.group-actions:focus-within) {
        opacity: 1;
    }
</style>
