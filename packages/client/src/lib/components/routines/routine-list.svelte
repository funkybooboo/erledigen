<script lang="ts">
    import { notificationStore, preferencesStore, routineStore, taskStore, uiStore } from '#lib/stores/index.ts';
    import { Icon } from 'svelte-icons-pack';
    import { LuFlame, LuPencil, LuTrash2 } from 'svelte-icons-pack/lu';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import { describeRoutineSchedule } from '#lib/i18n/recurrence-phrases.ts';
    import { openProjectHomeByTag, projectByTag } from '#lib/projects/project-link.ts';
    import type { Routine } from '@erledigen/shared';

    // The routine list: one card per routine -- the name (opens the detail
    // view), edit, delete-with-confirm, the tags, the schedule meta,
    // and the streak stats. The modal owns the view switch and the
    // form; this owns the rows.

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

    function getInstanceCount(routineId: string): number {
        return taskStore.tasks.filter(t => t.routineId === routineId).length;
    }

    /** Current streak count for the badge next to the flame icon. */
    function streakLabel(routineId: string): string {
        return String(routineStore.stats.get(routineId)?.currentStreak ?? 0);
    }

    async function deleteRoutine(routine: Routine) {
        if (preferencesStore.deleteConfirmation === 'confirm') {
            if (!(await uiStore.confirm(i18nStore.t('routines.deleteConfirm', { name: routine.text })))) return;
        }
        await routineStore.remove(routine.id);
        ondeleted(routine.id);
        notificationStore.push(i18nStore.t('routines.deleted'), { kind: 'info' });
    }
</script>

{#if routines.length > 0}
    {#each routines as routine (routine.id)}
        <div class="routine-card" aria-label={i18nStore.t('routines.cardAria', { name: routine.text, schedule: describeRoutineSchedule(routine) })}>
            <div class="card-top">
                <button
                    class="routine-name"
                    onclick={() => onopen(routine)}
                    aria-label={i18nStore.t('routines.viewDetail', { name: routine.text })}
                >
                    {routine.text}
                    <span class="routine-freq">{describeRoutineSchedule(routine)}</span>
                </button>
                <div class="card-actions">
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
                    <span>{i18nStore.t('routines.ends', { date: routine.endDate })}</span>
                {/if}
                {#if routine.rolloverEnabled}
                    <span>{i18nStore.t('routines.rollover')}</span>
                {/if}
            </div>
            <div class="routine-streak">
                {#if getInstanceCount(routine.id) > 0}
                    <span class="streak-badge" data-testid="routine-streak">
                        <Icon src={LuFlame} />
                        {streakLabel(routine.id)}
                    </span>
                    <span class="meta-stat">{i18nStore.t('routines.instances', { count: getInstanceCount(routine.id) })}</span>
                    {@const stats = routineStore.stats.get(routine.id)}
                    {#if stats}
                        <span class="meta-stat">{i18nStore.t('routines.best', { count: stats.longestStreak })}</span>
                        <span class="meta-stat">{i18nStore.t('routines.doneCount', { count: stats.totalCompletions })}</span>
                        {#if stats.lastCompletedDate}
                            <span class="meta-stat">{i18nStore.t('routines.lastDone', { date: stats.lastCompletedDate })}</span>
                        {/if}
                    {/if}
                {:else}
                    <span class="streak-badge empty">{i18nStore.t('routines.noInstances')}</span>
                {/if}
            </div>
        </div>
    {/each}
{:else if showEmpty}
    <p class="empty">{i18nStore.t('routines.empty')}</p>
{/if}

<style>
    .routine-card {
        padding: 12px;
        background: var(--color-surface-dim);
        border: 1px solid var(--color-border);
        border-radius: 10px;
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

    .routine-tags {
        display: flex;
        gap: 4px;
        margin-top: 6px;
    }

    button.tag-chip-link {
        font: inherit;
        cursor: pointer;
    }

    .tag-chip {
        font-size: 11px;
        padding: 1px 6px;
        border-radius: 999px;
        background: var(--color-surface-hover);
        color: var(--color-text-secondary);
    }

    .routine-meta {
        font-size: 12px;
        color: var(--color-text-secondary);
        margin-top: 6px;
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
    }

    .routine-streak {
        margin-top: 6px;
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
    }

    .meta-stat {
        font-size: 11px;
        color: var(--color-text-secondary);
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

    .streak-badge.empty {
        background: var(--color-surface-hover);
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
