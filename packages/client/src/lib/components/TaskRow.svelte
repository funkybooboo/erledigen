<script lang="ts">
    import { notificationStore, preferencesStore, dragStore, taskStore, uiStore } from '#lib/stores/index.ts';
    import { openProjectHomeByTag, projectByTag } from '#lib/projects/project-link.ts';
    import { deleteTaskWithUndo } from '#lib/tasks/task-actions.ts';
    import { container } from '#lib/app/container.ts';
    import {
        TASK_CONSTRAINTS,
        formatTags,
        parseTags,
        renderInlineMarkdown,
        resolveDatePhrase,
        type Task,
    } from '@erledigen/shared';
    import { Icon } from 'svelte-icons-pack';
    import {
        LuCheck,
        LuCircle,
        LuGripVertical,
        LuRepeat,
        LuFileText,
        LuStickyNote,
        LuX,
    } from 'svelte-icons-pack/lu';
    import { createCompletionFlash } from '#lib/tasks/completion-flash.svelte.ts';
    import RowEditor from '#lib/components/tasks/row-editor.svelte';
    import { tooltip } from '#lib/ui/tooltip.ts';
    import { tagChipStyle } from '#lib/tags/tag-colors.ts';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';

    let {
        task,
        isNew = false,
        dragEnabled = true,
    }: { task: Task; isNew?: boolean; dragEnabled?: boolean } = $props();

    let isEditing = $derived(uiStore.editingTaskId === task.id);
    let isFocused = $derived(uiStore.focusedTaskId === task.id);
    let hasStartTime = $derived(task.startTime !== null);
    let titleHtml = $derived(renderInlineMarkdown(task.text));
    let hasNotes = $derived(task.notes !== null && task.notes.trim() !== '');

    /** Subtle left-border accent per priority, only while the priority
     *  sort mode is active (Filter modal) -- the roadmap's visual cue. */
    let priorityAccent = $derived.by(() => {
        if (preferencesStore.activeFilters.sortMode !== 'priority') return null;
        if (task.tags.includes('p1')) return 'prio-1';
        if (task.tags.includes('p2')) return 'prio-2';
        if (task.tags.includes('p3')) return 'prio-3';
        return null;
    });

    // The r/m/t keyboard actions open row-level sub-editors through the
    // same store-driven pattern as the text edit (editingTaskId).
    let rowEditor = $derived(
        uiStore.rowEditor?.taskId === task.id ? uiStore.rowEditor : null,
    );
    let isEditingDate = $derived(rowEditor?.kind === 'date');
    let isEditingTags = $derived(rowEditor?.kind === 'tags');

    // --- completion flash (USER-6): the extracted flip tracker
    // (tasks/completion-flash.svelte.ts) owns the previous-value seeding
    // and the motion-preference gate.
    const flash = createCompletionFlash(
        () => task.completed,
        () => preferencesStore.completionAnimation === 'flash',
    );
    let justCompleted = $derived(flash.flashing);

    // Acting on a row (checkbox, edit, delete, details) also makes it the
    // focused task so follow-up keyboard shortcuts (Space, d, 1-3, Enter)
    // target the row the user just touched with the mouse.
    function handleCheckboxChange() {
        uiStore.focusTask(task.id);
        taskStore.update(task.id, { completed: !task.completed });
    }

    function startEdit(e: MouseEvent) {
        // A rendered link inside the title follows the link; every other
        // click opens the raw-syntax edit (the live model: the line
        // under the caret shows source).
        if (e.target instanceof HTMLAnchorElement) return;
        uiStore.focusTask(task.id);
        uiStore.startEditing(task.id);
    }

    // The editors' shared machinery (seed/focus/keydown/blur) lives in
    // tasks/row-editor.svelte; each surface keeps only its commit
    // semantics, below.

    function commitTextEdit(value: string) {
        const text = value.trim();
        if (text && text !== task.text) {
            taskStore.update(task.id, { text });
        }
        uiStore.startEditing(null);
    }

    // "someday" clears the date (Someday panel); anything else must
    // parse as a date phrase ("tomorrow", "next monday", ...).
    function commitDateEdit(value: string) {
        const raw = value.trim();
        uiStore.closeRowEditor();
        if (!raw || raw === (task.date ?? '')) return;
        if (raw.toLowerCase() === 'someday') {
            void taskStore.update(task.id, { date: null });
            return;
        }
        const date = resolveDatePhrase(raw, container.clock.today());
        if (!date) {
            notificationStore.push(i18nStore.t('task.dateParseError', { value: raw }), {
                kind: 'error',
            });
            return;
        }
        void taskStore.update(task.id, { date });
    }

    function commitTagsEdit(value: string) {
        const tags = parseTags(value);
        if (tags.join(',') !== task.tags.join(',')) {
            void taskStore.update(task.id, { tags });
        }
        uiStore.closeRowEditor();
    }

    function openDetail() {
        uiStore.focusTask(task.id);
        uiStore.openModal('taskDetail');
    }

    async function handleDelete() {
        uiStore.focusTask(task.id);
        await deleteTaskWithUndo(task);
    }

    // --- drag to move (native HTML5 DnD, v0.6.0 reactivated design) ----

    // The row is draggable only while the grip is held: a permanently
    // draggable row hijacks mousedown and breaks text selection. The
    // grip's pointerdown arms the row before the drag gesture can
    // start, and pointerup (a grip press without a drag) disarms it.
    // Sub-tasks never drag: they render glued to their parent, so a
    // cross-day sub-task move would have no visible effect -- the
    // keyboard alternatives (r/m inline editors) stay the move path.
    let dragArmed = $state(false);
    let isDraggable = $derived(dragEnabled && dragArmed && task.parentId === null);

    function handleDragStart(e: DragEvent) {
        if (!isDraggable) {
            e.preventDefault();
            return;
        }
        dragStore.start(task);
        e.dataTransfer?.setData('text/plain', task.id);
        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    }

    function handleDragEnd() {
        dragArmed = false;
        dragStore.clear();
    }
</script>

<div
    class="task-row"
    class:completed={task.completed}
    class:just-completed={justCompleted}
    class:task-new={isNew}
    class:focused={isFocused}
    class:is-routine={Boolean(task.routineId)}
    class:prio-1={priorityAccent === 'prio-1'}
    class:prio-2={priorityAccent === 'prio-2'}
    class:prio-3={priorityAccent === 'prio-3'}
    class:dragging={dragStore.isDragging(task.id)}
    id="task-{task.id}"
    draggable={isDraggable}
    role="listitem"
    ondragstart={handleDragStart}
    ondragend={handleDragEnd}
    aria-label={i18nStore.t(task.completed ? 'taskRow.ariaLabelCompleted' : 'taskRow.ariaLabel', { text: task.text })}
>
    {#if dragEnabled && task.parentId === null && !isEditing}
        <!-- Mouse-only by design: keyboard users move tasks with the
             r/m inline editors (v0.5.0), so the grip needs no key path. -->
        <span
            class="drag-grip"
            aria-hidden="true"
            onpointerdown={() => (dragArmed = true)}
            onpointerup={() => (dragArmed = false)}
            use:tooltip={{ label: i18nStore.t('common.dragToMove') }}
        >
            <Icon src={LuGripVertical} />
        </span>
    {/if}
    <button
        class="checkbox"
        class:checked={task.completed}
        onclick={handleCheckboxChange}
        use:tooltip={{ label: i18nStore.t(task.completed ? 'taskRow.markIncomplete' : 'taskRow.markComplete'), shortcut: 'toggleComplete' }}
        aria-label={i18nStore.t(task.completed ? 'taskRow.markIncomplete' : 'taskRow.markComplete')}
        aria-pressed={task.completed}
    >
        {#if task.completed}
            <Icon src={LuCheck} />
        {:else}
            <Icon src={LuCircle} />
        {/if}
    </button>

    {#if isEditing || isEditingDate || isEditingTags}
        <RowEditor
            active={isEditing}
            seed={task.text}
            maxlength={TASK_CONSTRAINTS.MAX_TEXT_LENGTH}
            ariaLabel={i18nStore.t('taskRow.editTextInput')}
            commit={commitTextEdit}
            close={() => uiStore.startEditing(null)}
        />
        <RowEditor
            active={isEditingDate}
            seed={task.date ?? ''}
            placeholder={i18nStore.t('taskRow.datePlaceholder')}
            ariaLabel={i18nStore.t('taskRow.dateInput')}
            commit={commitDateEdit}
            close={() => uiStore.closeRowEditor()}
        />
        <RowEditor
            active={isEditingTags}
            seed={formatTags(task.tags)}
            placeholder={i18nStore.t('taskRow.tagsPlaceholder')}
            ariaLabel={i18nStore.t('taskRow.tagsInput')}
            commit={commitTagsEdit}
            close={() => uiStore.closeRowEditor()}
        />
    {:else}
        <button class="task-text" aria-label={task.text} onclick={startEdit} use:tooltip={'editTask'}>
            {#if hasStartTime}
                <span class="time-badge">{task.startTime}</span>
            {/if}
            <span class="md-root title-markdown">{@html titleHtml}</span>
        </button>
    {/if}

    <div class="task-meta">
        {#if hasNotes}
            <span class="has-notes" use:tooltip={{ label: i18nStore.t('taskRow.hasNotes') }}>
                <Icon src={LuStickyNote} />
            </span>
        {/if}
        {#if task.routineId}
            <button
                class="routine-icon"
                use:tooltip={{ label: i18nStore.t('taskRow.routineInstance') }}
                aria-label={i18nStore.t('taskRow.routineInstance')}
                onclick={(e) => {
                    e.stopPropagation();
                    const routineId = task.routineId;
                    if (routineId === null) return;
                    uiStore.openModal('routines', { routineId });
                }}
            >
                <Icon src={LuRepeat} />
            </button>
        {/if}

        {#each task.tags as tag (tag)}
            {@const project = projectByTag(tag)}
            {#if project}
                <button
                    class="tag-chip tag-chip-link"
                    style={tagChipStyle(tag)}
                    onclick={(e) => {
                        e.stopPropagation();
                        openProjectHomeByTag(tag);
                    }}
                    aria-label={i18nStore.t('taskRow.projectChip', { name: project.name })}
                >
                    #{tag}
                </button>
            {:else}
                <span class="tag-chip" style={tagChipStyle(tag)}>#{tag}</span>
            {/if}
        {/each}
    </div>

    <div class="task-actions">
        <button class="action-btn" onclick={openDetail} use:tooltip={'taskDetail'} aria-label={i18nStore.t('taskRow.details')}>
            <Icon src={LuFileText} />
        </button>
        <button class="action-btn danger" onclick={handleDelete} use:tooltip={'deleteTask'} aria-label={i18nStore.t('taskRow.delete')}>
            <Icon src={LuX} />
        </button>
    </div>
</div>

<style>
    .task-row {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: var(--row-pad-y) 4px;
        border-radius: 6px;
        transition: background-color 0.1s;
        min-height: var(--row-min-h);
    }

    .task-row:hover {
        background: var(--color-surface-hover);
    }

    .task-row.dragging {
        opacity: 0.45;
    }

    .drag-grip {
        display: flex;
        align-items: center;
        padding: 2px;
        flex-shrink: 0;
        color: var(--color-text-secondary);
        cursor: grab;
        opacity: 0;
        transition: opacity 0.15s, color 0.15s;
    }

    .task-row:hover .drag-grip,
    .task-row.dragging .drag-grip {
        opacity: 1;
    }

    .drag-grip:hover {
        color: var(--color-text);
    }

    .drag-grip:active {
        cursor: grabbing;
    }

    .drag-grip :global(svg) {
        width: 14px;
        height: 14px;
    }

    /* Keyboard-focused task (j/k navigation): accent tint so it is visibly
       the target of the next single-key action (Space, d, e, 1-3...). */
    .task-row.focused {
        background: var(--color-accent-light);
    }

    .task-row.focused:hover {
        background: var(--color-accent-light);
    }

    /* Routine instances carry their template's accent as a hairline left
       bar, echoing the repeat icon: visible linkage beyond the icon alone,
       but quiet enough to stay out of the way. */
    /* USER-25: no left-edge coloring for routine rows -- the icon
       (shape + accent, a real button) is the only marker. */
    .task-row.is-routine .routine-icon {
        color: var(--color-accent);
    }

    /* Priority accents (Filter modal's Priority sort mode): the same
       hairline treatment as the routine bar, keyed by urgency. */
    .task-row.prio-1 {
        box-shadow: inset 2px 0 0 color-mix(in oklab, var(--color-danger) 65%, transparent);
    }

    .task-row.prio-2 {
        box-shadow: inset 2px 0 0 color-mix(in oklab, var(--color-warning) 65%, transparent);
    }

    .task-row.prio-3 {
        box-shadow: inset 2px 0 0 color-mix(in oklab, var(--color-accent) 65%, transparent);
    }

    .task-row.completed .task-text {
        text-decoration: line-through;
        color: var(--color-text-secondary);
    }

    .task-new {
        animation: task-flash 500ms ease-out;
    }

    @keyframes task-flash {
        from { background: var(--color-accent-light); }
        to { background: transparent; }
    }

    /* Completion flash (USER-6): a success-tinted pulse when the task's
       completed flag flips on. The prefers-reduced-motion block in
       app.css collapses it to a no-op when the OS asks for stillness. */
    .task-row.just-completed {
        animation: complete-flash 600ms ease-out;
    }

    @keyframes complete-flash {
        from { background: var(--color-success-light); }
        to { background: transparent; }
    }

    .checkbox {
        background: none;
        border: none;
        cursor: pointer;
        padding: 2px;
        line-height: 1;
        color: var(--color-text-secondary);
        transition: color 0.15s;
        flex-shrink: 0;
    }

    .checkbox :global(svg) {
        width: 16px;
        height: 16px;
    }

    .checkbox:hover {
        color: var(--color-accent);
    }

    .checkbox.checked {
        color: var(--color-success);
    }

    .checkbox:focus-visible {
        outline: 2px solid var(--color-accent);
        outline-offset: 2px;
        border-radius: 2px;
    }

    .task-text {
        flex: 1;
        font-size: var(--fs-body);
        color: var(--color-text);
        cursor: text;
        min-width: 0;
        text-align: start;
    }

    /* Live-markdown titles (v0.10.0): the md-root wrapper carries the
       shared inline styles; headings read as bold section titles --
       the groundwork for the v0.17.0 "# Morning" section tasks. */
    .title-markdown {
        font-size: var(--fs-body);
        line-height: inherit;
    }

    .title-markdown :global(h1),
    .title-markdown :global(h2),
    .title-markdown :global(h3),
    .title-markdown :global(h4),
    .title-markdown :global(h5),
    .title-markdown :global(h6) {
        display: inline;
        font-size: calc(var(--fs-body) + 0.5px);
        font-weight: 650;
        margin: 0;
    }

    .time-badge {
        font-size: var(--fs-micro);
        font-family: monospace;
        color: var(--color-text-secondary);
        margin-inline-end: 6px;
        background: var(--color-surface-hover);
        padding: 1px 4px;
        border-radius: 3px;
    }

    .task-meta {
        display: flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
    }

    .routine-icon {
        padding: 0;
        border: none;
        background: none;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
    }

    .routine-icon :global(svg) {
        width: 13px;
        height: 13px;
    }

    /* Has-notes marker (UX-audit finding, v0.10.0): a quiet sticky note
       so a task's notes are discoverable without opening the detail. */
    .has-notes {
        display: flex;
        color: var(--color-text-secondary);
    }

    .has-notes :global(svg) {
        width: 12px;
        height: 12px;
    }

    /* A project tag chip is a link to the project home (USER-17); the
       inline chip style carries the colors, this resets the native
       button chrome so it renders identically to the span chips. */
    button.tag-chip-link {
        font: inherit;
        cursor: pointer;
    }

    .tag-chip {
        font-size: var(--fs-chip);
        padding: 1px 6px;
        border-radius: 10px;
        background: var(--color-surface-hover);
        color: var(--color-text-secondary);
        border: 1px solid transparent;
    }

    /* A colored chip (tagChipStyle inline) keeps its token colors; the
       inline style overrides background/color/border-color wholesale. */

    .task-actions {
        display: flex;
        gap: 2px;
        opacity: 0;
        transition: opacity 0.15s;
        flex-shrink: 0;
    }

    /* Keyboard focus reveals the row actions too -- opacity alone must
       never hide the focused control (USER-9: every action reachable,
       and visible, without a mouse). */
    .task-row:hover .task-actions,
    .task-actions:focus-within {
        opacity: 1;
    }

    .action-btn {
        background: none;
        border: none;
        cursor: pointer;
        padding: 2px 4px;
        border-radius: 6px;
        color: var(--color-text-secondary);
        transition: background-color 0.15s, color 0.15s;
    }

    .action-btn :global(svg) {
        width: 14px;
        height: 14px;
    }

    .action-btn:hover {
        background: var(--color-surface-hover);
        color: var(--color-text);
    }

    .action-btn.danger:hover {
        background: var(--color-danger-light);
        color: var(--color-danger);
    }

    .action-btn:focus-visible {
        outline: 2px solid var(--color-accent);
        outline-offset: -2px;
    }
</style>