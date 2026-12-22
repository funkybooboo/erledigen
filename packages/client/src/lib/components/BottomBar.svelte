<script lang="ts">
    import { onMount } from 'svelte';
    import { taskStore, preferencesStore, dateViewStore } from '#lib/stores/index.ts';
    import { container } from '#lib/app/container.ts';
    import { Icon } from 'svelte-icons-pack';
    import { LuX } from 'svelte-icons-pack/lu';
    import Logo from '#lib/components/Logo.svelte';
    import { tooltip } from '#lib/ui/tooltip.ts';
    import { tagChipStyle } from '#lib/tags/tag-colors.ts';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';

    let totalTasks = $derived(taskStore.tasks.length);
    let completedCount = $derived(taskStore.tasks.filter(t => t.completed).length);

    // Live clock + date label. Ticks once per second so the minute boundary and
    // local-midnight rollover update promptly. Both honor the user's timezone and
    // time-format preferences via the date provider, so they follow the chosen
    // zone even though the browser's Date cannot change its system timezone.
    // Reading preferencesStore.timezone/timeFormat here also makes these labels
    // reactive to settings changes without needing a reload.
    let now = $state(new Date());
    let clockLabel = $derived(
        container.dateProvider.formatTime(now, preferencesStore.timeFormat),
    );
    let dateLabel = $derived(
        container.dateProvider.formatDateTime(now, preferencesStore.timeFormat).split(' \u00b7 ')[0],
    );
    // Reactive to timezone changes through the preferences store's today
    // getter (it anchors on the timezone preference).
    let todayKey = $derived(preferencesStore.today);

    onMount(() => {
        const timer = setInterval(() => {
            now = new Date();
        }, 1000);
        return () => clearInterval(timer);
    });

    function handleHomeClick() {
        preferencesStore.clearAll();
        goToday();
    }

    // Route through the shared date-view store so DayList slides its window
    // to today (even if today is outside the currently-loaded range) and the
    // DateMinimap centers on today's month. This is a full view reset.
    function goToday() {
        dateViewStore.requestScroll(todayKey, true);
    }
</script>

<footer class="bottom-bar">
    <button class="logo-btn" onclick={handleHomeClick} use:tooltip={{ label: i18nStore.t('bottomBar.homeTooltip') }} aria-label={i18nStore.t('bottomBar.homeAria')}>
        <Logo size={18} />
        <strong>erledigen</strong>
    </button>

    <div class="filter-chips">
        {#each preferencesStore.activeFilters.tags ?? [] as tag (tag)}
            <span class="chip" style={tagChipStyle(tag) || undefined}>
                #{tag}
                <button class="chip-remove" onclick={() => preferencesStore.toggleTag(tag)} use:tooltip={{ label: i18nStore.t('bottomBar.removeFilter', { tag }) }} aria-label={i18nStore.t('bottomBar.removeFilter', { tag })}><Icon src={LuX} /></button>
            </span>
        {/each}
        {#if preferencesStore.activeFilterCount > 0}
            <button class="clear-all-btn" onclick={preferencesStore.clearAll} use:tooltip={{ label: i18nStore.t('bottomBar.clearAllTooltip') }}>{i18nStore.t('bottomBar.clearAll')}</button>
        {/if}
    </div>

    <div class="status">
        <button class="date-btn" onclick={goToday} use:tooltip={'goToday'} aria-label={i18nStore.t('bottomBar.scrollToToday')}>
            {dateLabel} &middot; {clockLabel}
        </button>
        <span class="task-stats">
            {i18nStore.t('bottomBar.stats', { count: totalTasks, done: completedCount })}
        </span>
    </div>
</footer>

<style>
    .bottom-bar {
        display: flex;
        align-items: center;
        height: 40px;
        min-height: 40px;
        padding: 0 12px;
        background: var(--color-surface);
        border-top: 1px solid var(--color-border);
        gap: 12px;
        font-size: 13px;
        color: var(--color-text-secondary);
    }

    .logo-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        background: none;
        border: none;
        font-size: 14px;
        cursor: pointer;
        padding: 4px 8px;
        border-radius: 4px;
        color: var(--color-text);
        transition: background-color 0.15s;
    }

    .logo-btn:hover {
        background: var(--color-surface-hover);
    }

    .filter-chips {
        display: flex;
        align-items: center;
        gap: 4px;
        flex: 1;
        min-width: 0;
        overflow-x: auto;
    }

    .chip {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        background: var(--color-accent-light);
        color: var(--color-accent);
        padding: 2px 8px;
        border-radius: 12px;
        font-size: 11px;
        white-space: nowrap;
        border: 1px solid transparent;
    }

    /* A colored filter chip (tagChipStyle inline) recolors
       background/color/border-color wholesale. */

    .chip-remove {
        background: none;
        border: none;
        cursor: pointer;
        color: var(--color-accent);
        padding: 0 2px;
        line-height: 1;
    }

    .chip-remove :global(svg) {
        width: 12px;
        height: 12px;
    }

    .chip-remove:hover {
        color: var(--color-danger);
    }

    .clear-all-btn {
        background: none;
        border: none;
        font-size: 11px;
        color: var(--color-text-secondary);
        cursor: pointer;
        text-decoration: underline;
    }

    .clear-all-btn:hover {
        color: var(--color-danger);
    }

    .status {
        display: flex;
        align-items: center;
        gap: 8px;
        white-space: nowrap;
    }

    .date-btn {
        background: none;
        border: none;
        cursor: pointer;
        font-size: 12px;
        color: var(--color-text-secondary);
        padding: 2px 6px;
        border-radius: 4px;
        transition: background-color 0.15s, color 0.15s;
    }

    .date-btn:hover {
        background: var(--color-surface-hover);
        color: var(--color-text);
    }

    .date-btn:focus-visible {
        outline: 2px solid var(--color-accent);
        outline-offset: 2px;
    }

    .task-stats {
        font-size: 12px;
        color: var(--color-text-secondary);
    }
</style>