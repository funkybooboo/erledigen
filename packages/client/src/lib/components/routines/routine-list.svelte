<script lang="ts">
    import { notificationStore, preferencesStore, routineStore, taskStore, uiStore } from '#lib/stores/index.ts';
    import { Icon } from 'svelte-icons-pack';
    import { LuArrowDown, LuArrowUp, LuFlame, LuGripVertical, LuPause, LuPencil, LuPlay, LuTrash2 } from 'svelte-icons-pack/lu';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import { describeRoutineSchedule } from '#lib/i18n/recurrence-phrases.ts';
    import { openProjectHomeByTag, projectByTag } from '#lib/projects/project-link.ts';
    import { container } from '#lib/app/container.ts';
    import type { Routine } from '@erledigen/shared';

    // The routine list (USER-23): one ORDERABLE card per routine -- drag
    // a card onto another to place it, or the announced Move up/down
    // buttons from the keyboard. Each card shows the name (opens the
    // detail view), the canonical schedule, the streak when there is
    // one, and the paused/ended state. The modal owns the view switch
    // and the form; this owns the rows.

    let {
        onopen,
        onedit,
        ondeleted,
        /** The empty state hides while the create form is open (the
         *  form itself answers "no routines yet"). */
        showEmpty = true,
    }: {
        onopen: (routine: Routine) => void;
        onedit: (routine: Routine) => void;
        /** After a settled delete, so the parent can release a selection
         *  that pointed at the removed routine. */
        ondeleted: (id: string) => void;
        showEmpty?: boolean;
    } = $props();

    let routines = $derived(routineStore.routines);

    /** Current streak count for the badge next to the flame icon. */
    function streakLabel(routineId: string): string {
        return String(routineStore.stats.get(routineId)?.currentStreak ?? 0);
    }

    // --- reorder: drag, and the announced keyboard path (ADR-022) ---

    // Same arm-on-grip discipline as TaskRow: a permanently draggable
    // card hijacks mousedown and breaks text selection. The grip arms
    // the card for the drag gesture; pointerup (a grip press without a
    // drag) disarms it.
    let dragArmedId = $state<string | null>(null);
    let dragOverId = $state<string | null>(null);

    function handleDragStart(e: DragEvent, routine: Routine): void {
        if (dragArmedId !== routine.id) {
            e.preventDefault();
            return;
        }
        if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', routine.id);
        }
    }

    function handleDrop(target: Routine): void {
        const draggedId = dragArmedId;
        dragArmedId = null;
        dragOverId = null;
        if (draggedId === null || draggedId === target.id) return;

        const ids = routines.map(r => r.id);
        const fromIndex = ids.indexOf(draggedId);
        const toIndex = ids.indexOf(target.id);
        if (fromIndex === -1 || toIndex === -1) return;
        ids.splice(toIndex, 0, ids.splice(fromIndex, 1)[0] ?? '');
        void routineStore.reorder(ids);
    }

    /** Move a card one slot by the announced buttons; the same reorder
     *  path the drop takes, so keyboard and mouse can never disagree. */
    function moveByOne(routine: Routine, delta: -1 | 1): void {
        const ids = routines.map(r => r.id);
        const index = ids.indexOf(routine.id);
        const target = index + delta;
        if (index === -1 || target < 0 || target >= ids.length) return;
        ids.splice(target, 0, ids.splice(index, 1)[0] ?? '');
        void routineStore.reorder(ids);
    }

    // --- the rest of the card's life ---------------------------------

    async function deleteRoutine(routine: Routine) {
        if (preferencesStore.deleteConfirmation === 'confirm') {
            if (!(await uiStore.confirm(i18nStore.t('routines.deleteConfirm', { name: routine.text })))) return;
        }
        await routineStore.remove(routine.id);
        ondeleted(routine.id);
        notificationStore.push(i18nStore.t('routines.deleted'), { kind: 'info' });
    }

    /** Pause or resume: generation stops; instances stay real tasks. */
    async function togglePause(routine: Routine) {
        await routineStore.setPaused(routine.id, !routine.paused);
    }

    /** Trimmed stats (USER-23): a routine with no completions yet shows
     *  no stat row at all -- no zero badges, no "no instances yet". */
    function hasHistory(routineId: string): boolean {
        const stats = routineStore.stats.get(routineId);
        return stats !== undefined && stats.totalCompletions > 0;
    }
</script>

{#if routines.length > 0}
    <div class="routine-cards" role="list">
        {#each routines as routine, index (routine.id)}
            {@const stats = routineStore.stats.get(routine.id)}
            <div
                class="routine-card"
                class:drag-over={dragOverId === routine.id}
                role="listitem"
                aria-label={i18nStore.t('routines.cardAria', { name: routine.text, schedule: describeRoutineSchedule(routine) })}
                draggable={dragArmedId === routine.id}
                ondragstart={(e) => handleDragStart(e, routine)}
                ondragover={(e) => {
                    e.preventDefault();
                    dragOverId = routine.id;
                }}
                ondragleave={() => (dragOverId = dragOverId === routine.id ? null : dragOverId)}
                ondrop={() => handleDrop(routine)}
                ondragend={() => {
                    dragArmedId = null;
                    dragOverId = null;
                }}
            >
                <div class="card-top">
                    <span
                        class="drag-grip"
                        aria-hidden="true"
                        onpointerdown={() => (dragArmedId = routine.id)}
                        onpointerup={() => (dragArmedId = dragArmedId === routine.id ? null : dragArmedId)}
                    >
                        <Icon src={LuGripVertical} />
                    </span>
                    <div class="move-buttons">
                        <button
                            type="button"
                            class="icon-btn small"
                            onclick={() => moveByOne(routine, -1)}
                            disabled={index === 0}
                            aria-label={i18nStore.t('routines.moveUp')}
                        >
                            <Icon src={LuArrowUp} />
                        </button>
                        <button
                            type="button"
                            class="icon-btn small"
                            onclick={() => moveByOne(routine, 1)}
                            disabled={index === routines.length - 1}
                            aria-label={i18nStore.t('routines.moveDown')}
                        >
                            <Icon src={LuArrowDown} />
                        </button>
                    </div>
                    <button
                        class="routine-name"
                        onclick={() => onopen(routine)}
                        aria-label={i18nStore.t('routines.viewDetail', { name: routine.text })}
                    >
                        {routine.text}
                        <span class="routine-freq">{describeRoutineSchedule(routine)}</span>
                    </button>
                    <div class="card-actions">
                        <button
                            class="icon-btn small"
                            onclick={() => togglePause(routine)}
                            aria-label={routine.paused ? i18nStore.t('routines.resume') : i18nStore.t('routines.pause')}
                        >
                            <Icon src={routine.paused ? LuPlay : LuPause} />
                        </button>
                        <button class="icon-btn small" onclick={() => onedit(routine)} aria-label={i18nStore.t('routines.edit')}>
                            <Icon src={LuPencil} />
                        </button>
                        <button class="icon-btn small danger" onclick={() => deleteRoutine(routine)} aria-label={i18nStore.t('routines.delete')}>
                            <Icon src={LuTrash2} />
                        </button>
                    </div>
                </div>
                {#if routine.tags.length > 0}
                    <div class="routine-tags">
                        {#each routine.tags as tag (tag)}
                            {@const project = projectByTag(tag)}
                            {#if project}
                                <button
                                    class="tag-chip tag-chip-link"
                                    onclick={(e) => {
                                        e.stopPropagation();
                                        openProjectHomeByTag(tag);
                                    }}
                                    aria-label={i18nStore.t('taskRow.projectChip', { name: project.name })}
                                >
                                    #{tag}
                                </button>
                            {:else}
                                <span class="tag-chip">#{tag}</span>
                            {/if}
                        {/each}
                    </div>
                {/if}
                <div class="routine-meta">
                    <span>{i18nStore.t('routines.starts', { date: routine.startDate })}</span>
                    {#if routine.endDate}
                        {#if routine.endDate < container.clock.today()}
                            <span class="state-badge ended">{i18nStore.t('routines.ended')}</span>
                        {:else}
                            <span class="state-badge ended">{i18nStore.t('routines.ends', { date: routine.endDate })}</span>
                        {/if}
                    {/if}
                    {#if routine.paused}
                        <span class="state-badge paused">{i18nStore.t('routines.paused')}</span>
                    {/if}
                    {#if routine.rolloverEnabled}
                        <span>{i18nStore.t('routines.rollover')}</span>
                    {/if}
                </div>
                {#if hasHistory(routine.id)}
                    <div class="routine-streak">
                        <span class="streak-badge" data-testid="routine-streak">
                            <Icon src={LuFlame} />
                            {streakLabel(routine.id)}
                        </span>
                        {#if stats}
                            <span class="meta-stat">{i18nStore.t('routines.best', { count: stats.longestStreak })}</span>
                            <span class="meta-stat">{i18nStore.t('routines.doneCount', { count: stats.totalCompletions })}</span>
                            {#if stats.lastCompletedDate}
                                <span class="meta-stat">{i18nStore.t('routines.lastDone', { date: stats.lastCompletedDate })}</span>
                            {/if}
                        {/if}
                    </div>
                {/if}
            </div>
        {/each}
    </div>
{:else if showEmpty}
    <p class="empty">{i18nStore.t('routines.empty')}</p>
{/if}

<style>
    .routine-cards {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .routine-card {
        padding: 12px;
        background: var(--color-surface-dim);
        border: 1px solid var(--color-border);
        border-radius: 10px;
    }

    .routine-card.drag-over {
        border-color: var(--color-accent);
    }

    .card-top {
        display: flex;
        align-items: center;
        gap: 4px;
        flex-wrap: nowrap;
    }

    .move-buttons {
        display: flex;
        gap: 0;
    }

    .drag-grip {
        color: var(--color-text-secondary);
        cursor: grab;
        display: inline-flex;
        padding: 2px;
    }

    .drag-grip :global(svg) {
        width: 14px;
        height: 14px;
    }

    .routine-name {
        font-weight: 600;
        font-size: 14px;
        display: flex;
        align-items: center;
        gap: 8px;
        flex: 1;
        min-width: 0;
        flex-wrap: wrap;
        background: none;
        border: none;
        padding: 0;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
    }

    .routine-name:hover {
        color: var(--color-accent);
    }

    .routine-freq {
        font-size: 11px;
        padding: 1px 8px;
        border-radius: 999px;
        background: var(--color-accent-light);
        color: var(--color-accent);
        font-weight: 600;
        white-space: nowrap;
    }

    .card-actions {
        display: flex;
        gap: 2px;
    }

    .routine-tags {
        display: flex;
        gap: 4px;
        flex-wrap: wrap;
        margin-top: 6px;
    }

    .tag-chip {
        font-size: 11px;
        padding: 1px 8px;
        border-radius: 999px;
        background: var(--color-surface);
        color: var(--color-text-secondary);
    }

    .tag-chip-link {
        border: none;
        cursor: pointer;
    }

    .tag-chip-link:hover {
        color: var(--color-accent);
    }

    .routine-meta {
        display: flex;
        gap: 10px;
        margin-top: 6px;
        font-size: 11px;
        color: var(--color-text-secondary);
        flex-wrap: wrap;
    }

    .state-badge {
        font-weight: 600;
        padding: 0 8px;
        border-radius: 999px;
    }

    .state-badge.paused {
        background: var(--color-warning-light, rgba(234, 179, 8, 0.15));
        color: var(--color-warning, #a16207);
    }

    .state-badge.ended {
        background: var(--color-surface);
        color: var(--color-text-secondary);
    }

    .routine-streak {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 6px;
        flex-wrap: wrap;
    }

    .streak-badge {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        font-size: 11px;
        padding: 2px 8px;
        border-radius: 999px;
        background: var(--color-success-light);
        color: var(--color-success);
        font-weight: 600;
    }

    .streak-badge :global(svg) {
        width: 11px;
        height: 11px;
    }

    .meta-stat {
        font-size: 11px;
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

    .empty {
        color: var(--color-text-secondary);
        font-size: 13px;
        margin: 8px 0;
    }
</style>
