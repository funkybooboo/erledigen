<script lang="ts">
    import HabitHeatmap from '#lib/components/HabitHeatmap.svelte';
    import { recurringTaskStore } from '#lib/stores/index.ts';
    import { Icon } from 'svelte-icons-pack';
    import { LuArrowLeft, LuFlame } from 'svelte-icons-pack/lu';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import { describeHabitSchedule } from '#lib/i18n/recurrence-phrases.ts';
    import { container } from '#lib/app/container.ts';
    import type { RecurringTask } from '@erledigen/shared';

    // The habit detail view (read-only): the stats bar and the heatmap
    // history. The parent refreshed this habit's stats when opening.

    let { habit, onback }: { habit: RecurringTask; onback: () => void } = $props();

    let stats = $derived(recurringTaskStore.stats.get(habit.id) ?? null);

    function streakLabel(): string {
        return String(stats?.currentStreak ?? 0);
    }
</script>

<div class="habit-detail" data-testid="habit-detail">
    <div class="detail-top">
        <button class="icon-btn small" onclick={onback} aria-label={i18nStore.t('habits.backToList')}>
            <Icon src={LuArrowLeft} />
        </button>
        <span class="detail-title">{habit.text}</span>
        <span class="habit-freq">{describeHabitSchedule(habit)}</span>
    </div>

    <div class="detail-stats">
        <span class="streak-badge" data-testid="habit-streak">
            <Icon src={LuFlame} />
            {streakLabel()}
        </span>
        {#if stats}
            <span class="meta-stat">{i18nStore.t('habits.best', { count: stats.longestStreak })}</span>
            <span class="meta-stat">{i18nStore.t('habits.doneCount', { count: stats.totalCompletions })}</span>
            {#if stats.lastCompletedDate}
                <span class="meta-stat">{i18nStore.t('habits.lastDone', { date: stats.lastCompletedDate })}</span>
            {/if}
        {/if}
    </div>

    {#if stats}
        <HabitHeatmap completedDates={stats.completedDates} today={container.clock.today()} />
    {:else}
        <p class="empty">{i18nStore.t('habits.loadingStats')}</p>
    {/if}
</div>

<style>
    .habit-detail {
        display: flex;
        flex-direction: column;
        gap: 12px;
    }

    .detail-top {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
    }

    .detail-title {
        font-weight: 600;
        font-size: 14px;
    }

    .detail-stats {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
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

    .icon-btn :global(svg) {
        width: 16px;
        height: 16px;
    }

    .icon-btn.small :global(svg) {
        width: 14px;
        height: 14px;
    }
</style>
