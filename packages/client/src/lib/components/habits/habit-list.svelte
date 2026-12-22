<script lang="ts">
    import { notificationStore, preferencesStore, recurringTaskStore, taskStore, uiStore } from '#lib/stores/index.ts';
    import { Icon } from 'svelte-icons-pack';
    import { LuFlame, LuPencil, LuTrash2 } from 'svelte-icons-pack/lu';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import { describeHabitSchedule } from '#lib/i18n/recurrence-phrases.ts';
    import { openProjectHomeByTag, projectByTag } from '#lib/projects/project-link.ts';
    import type { RecurringTask } from '@erledigen/shared';

    // The habit list: one card per habit -- the name (opens the detail
    // view), edit, delete-with-confirm, the tags, the schedule meta,
    // and the streak stats. The modal owns the view switch and the
    // form; this owns the rows.

    let {
        onopen,
        onedit,
        ondeleted,
        /** The empty state hides while the create form is open (the
         *  form itself answers "no habits yet"). */
        showEmpty = true,
    }: {
        onopen: (habit: RecurringTask) => void;
        onedit: (habit: RecurringTask) => void;
        /** After a settled delete, so the parent can release a selection
         *  that pointed at the removed habit. */
        ondeleted: (id: string) => void;
        showEmpty?: boolean;
    } = $props();

    let habits = $derived(recurringTaskStore.habits);

    function getInstanceCount(habitId: string): number {
        return taskStore.tasks.filter(t => t.recurringTaskId === habitId).length;
    }

    /** Current streak count for the badge next to the flame icon. */
    function streakLabel(habitId: string): string {
        return String(recurringTaskStore.stats.get(habitId)?.currentStreak ?? 0);
    }

    async function deleteHabit(habit: RecurringTask) {
        if (preferencesStore.deleteConfirmation === 'confirm') {
            if (!(await uiStore.confirm(i18nStore.t('habits.deleteConfirm', { name: habit.text })))) return;
        }
        await recurringTaskStore.remove(habit.id);
        ondeleted(habit.id);
        notificationStore.push(i18nStore.t('habits.deleted'), { kind: 'info' });
    }
</script>

{#if habits.length > 0}
    {#each habits as habit (habit.id)}
        <div class="habit-card" aria-label={i18nStore.t('habits.cardAria', { name: habit.text, schedule: describeHabitSchedule(habit) })}>
            <div class="card-top">
                <button
                    class="habit-name"
                    onclick={() => onopen(habit)}
                    aria-label={i18nStore.t('habits.viewDetail', { name: habit.text })}
                >
                    {habit.text}
                    <span class="habit-freq">{describeHabitSchedule(habit)}</span>
                </button>
                <div class="card-actions">
                    <button class="icon-btn small" onclick={() => onedit(habit)} aria-label={i18nStore.t('habits.edit')}>
                        <Icon src={LuPencil} />
                    </button>
                    <button class="icon-btn small danger" onclick={() => deleteHabit(habit)} aria-label={i18nStore.t('habits.delete')}>
                        <Icon src={LuTrash2} />
                    </button>
                </div>
            </div>
            {#if habit.tags.length > 0}
                <div class="habit-tags">
                    {#each habit.tags as tag (tag)}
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
            <div class="habit-meta">
                <span>{i18nStore.t('habits.starts', { date: habit.startDate })}</span>
                {#if habit.endDate}
                    <span>{i18nStore.t('habits.ends', { date: habit.endDate })}</span>
                {/if}
                {#if habit.rolloverEnabled}
                    <span>{i18nStore.t('habits.rollover')}</span>
                {/if}
            </div>
            <div class="habit-streak">
                {#if getInstanceCount(habit.id) > 0}
                    <span class="streak-badge" data-testid="habit-streak">
                        <Icon src={LuFlame} />
                        {streakLabel(habit.id)}
                    </span>
                    <span class="meta-stat">{i18nStore.t('habits.instances', { count: getInstanceCount(habit.id) })}</span>
                    {@const stats = recurringTaskStore.stats.get(habit.id)}
                    {#if stats}
                        <span class="meta-stat">{i18nStore.t('habits.best', { count: stats.longestStreak })}</span>
                        <span class="meta-stat">{i18nStore.t('habits.doneCount', { count: stats.totalCompletions })}</span>
                        {#if stats.lastCompletedDate}
                            <span class="meta-stat">{i18nStore.t('habits.lastDone', { date: stats.lastCompletedDate })}</span>
                        {/if}
                    {/if}
                {:else}
                    <span class="streak-badge empty">{i18nStore.t('habits.noInstances')}</span>
                {/if}
            </div>
        </div>
    {/each}
{:else if showEmpty}
    <p class="empty">{i18nStore.t('habits.empty')}</p>
{/if}

<style>
    .habit-card {
        padding: 12px;
        background: var(--color-surface-dim);
        border: 1px solid var(--color-border);
        border-radius: 10px;
    }

    .habit-name {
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

    .habit-name:hover {
        color: var(--color-accent);
    }

    .habit-freq {
        font-size: 11px;
        padding: 1px 8px;
        border-radius: 999px;
        background: var(--color-accent-light);
        color: var(--color-accent);
        font-weight: 600;
        white-space: nowrap;
    }

    .habit-tags {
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

    .habit-meta {
        font-size: 12px;
        color: var(--color-text-secondary);
        margin-top: 6px;
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
    }

    .habit-streak {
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
