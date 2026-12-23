<script lang="ts">
    import RoutineHeatmap from '#lib/components/RoutineHeatmap.svelte';
    import { routineStore } from '#lib/stores/index.ts';
    import { Icon } from 'svelte-icons-pack';
    import { LuArrowLeft, LuFlame, LuPause, LuPlay } from 'svelte-icons-pack/lu';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import { describeRoutineSchedule } from '#lib/i18n/recurrence-phrases.ts';
    import { container } from '#lib/app/container.ts';
    import { taskStore, uiStore } from '#lib/stores/index.ts';
    import type { Routine } from '@erledigen/shared';

    // The routine detail view: the stats bar and the heatmap history,
    // plus the pause/resume toggle (USER-23 -- generation stops; the
    // instances stay real tasks). The parent refreshed this routine's
    // stats when opening and refreshes the routine on resume.

    let { routine, onback }: { routine: Routine; onback: () => void } = $props();

    let stats = $derived(routineStore.stats.get(routine.id) ?? null);

    function streakLabel(): string {
        return String(stats?.currentStreak ?? 0);
    }

    /** Trimmed stats (USER-23): a fresh routine shows no zero row. */
    const hasHistory = $derived(stats !== null && stats.totalCompletions > 0);

    async function togglePause(): Promise<void> {
        await routineStore.setPaused(routine.id, !routine.paused);
    }

    /** The routine's instances the day list holds (the visible window),
     *  most recent first -- each opens its task's detail (USER-25: the
     *  instances on days are reachable from here). */
    const instances = $derived(
        taskStore.tasks
            .filter(t => t.routineId === routine.id)
            .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
            .slice(0, 14),
    );

    /** Jump to one instance: focus it, open its detail. */
    function openInstance(taskId: string): void {
        uiStore.focusTask(taskId);
        uiStore.openModal('taskDetail');
    }
</script>

<div class="routine-detail" data-testid="routine-detail">
    <div class="detail-top">
        <button class="icon-btn small" onclick={onback} aria-label={i18nStore.t('routines.backToList')}>
            <Icon src={LuArrowLeft} />
        </button>
        <span class="detail-title">{routine.text}</span>
        <span class="routine-freq">{describeRoutineSchedule(routine)}</span>
        {#if routine.paused}
            <span class="state-badge paused">{i18nStore.t('routines.paused')}</span>
        {/if}
        {#if routine.endDate && routine.endDate < container.clock.today()}
            <span class="state-badge ended">{i18nStore.t('routines.ended')}</span>
        {/if}
        <button
            class="btn btn-secondary small"
            onclick={togglePause}
            aria-label={routine.paused ? i18nStore.t('routines.resume') : i18nStore.t('routines.pause')}
        >
            <Icon src={routine.paused ? LuPlay : LuPause} />
            {routine.paused ? i18nStore.t('routines.resume') : i18nStore.t('routines.pause')}
        </button>
    </div>

    <div class="detail-stats">
        {#if hasHistory}
            <span class="streak-badge" data-testid="routine-streak">
                <Icon src={LuFlame} />
                {streakLabel()}
            </span>
        {/if}
        {#if stats}
            <span class="meta-stat">{i18nStore.t('routines.best', { count: stats.longestStreak })}</span>
            <span class="meta-stat">{i18nStore.t('routines.doneCount', { count: stats.totalCompletions })}</span>
            {#if stats.lastCompletedDate}
                <span class="meta-stat">{i18nStore.t('routines.lastDone', { date: stats.lastCompletedDate })}</span>
            {/if}
        {/if}
    </div>

    {#if instances.length > 0}
        <div class="instance-strip">
            <span class="strip-label">{i18nStore.t('routines.instanceList')}</span>
            <div class="strip-items" role="list">
                {#each instances as instance (instance.id)}
                    <div role="listitem">
                        <button
                            type="button"
                            class="strip-item"
                            class:done={instance.completed}
                            onclick={() => openInstance(instance.id)}
                        >
                            {instance.date}
                        </button>
                    </div>
                {/each}
            </div>
        </div>
    {/if}

    {#if stats}
        <RoutineHeatmap completedDates={stats.completedDates} today={container.clock.today()} />
    {:else}
        <p class="empty">{i18nStore.t('routines.loadingStats')}</p>
    {/if}
</div>

<style>
    .routine-detail {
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

    .state-badge.ended {
        font-size: 11px;
        font-weight: 600;
        padding: 1px 8px;
        border-radius: 999px;
        background: var(--color-surface);
        color: var(--color-text-secondary);
    }

    .state-badge.paused {
        font-size: 11px;
        font-weight: 600;
        padding: 1px 8px;
        border-radius: 999px;
        background: var(--color-warning-light, rgba(234, 179, 8, 0.15));
        color: var(--color-warning, #a16207);
    }

    .btn.small {
        font-size: 12px;
        padding: 4px 10px;
        margin-left: auto;
    }

    .instance-strip {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .strip-label {
        font-size: 12px;
        color: var(--color-text-secondary);
    }

    .strip-items {
        display: flex;
        gap: 4px;
        flex-wrap: wrap;
    }

    .strip-item {
        font-size: 11px;
        padding: 2px 8px;
        border-radius: 999px;
        border: 1px solid var(--color-border);
        background: var(--color-surface);
        color: var(--color-text-secondary);
        cursor: pointer;
    }

    .strip-item:hover {
        color: var(--color-accent);
        border-color: var(--color-accent);
    }

    .strip-item.done {
        background: var(--color-success-light);
        color: var(--color-success);
        border-color: transparent;
    }

    .detail-stats {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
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
