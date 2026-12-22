<script lang="ts">
    import { onMount, onDestroy, tick, untrack } from 'svelte';
    import { taskStore, preferencesStore, dateViewStore, recurringTaskStore, uiStore, type TaskSection } from '#lib/stores/index.ts';
    import { addDays, dateRangeKeys, groupTasksByDate, SOMEDAY_KEY } from '@erledigen/shared';
    import { applyFilters, sortTasksForView } from '#lib/tasks/filters.ts';
    import { prefersReducedMotion } from '#lib/ui/motion.ts';
    import { container } from '#lib/app/container.ts';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import DaySection from './DaySection.svelte';

    // How many days to add each time the window extends.
    const CHUNK_DAYS = 30;
    // Max days kept in the DOM at once. Extension trims the far end so the
    // window slides -- genuinely unbounded scrolling with bounded memory.
    const MAX_RENDER_DAYS = 400;
    // Trigger extension slightly before the edge is reached.
    const ROOT_MARGIN_PX = 400;

    // All day-key arithmetic goes through the shared dateKeys helpers
    // (addDays / dateRangeKeys): pure Gregorian math with no Date objects.
    // The previous local implementations built a local-midnight Date and
    // read it back through toISOString() -- a UTC projection that shifted
    // every generated key one day into the past in positive-offset host
    // zones (UTC+ zones), exactly the trap dateKeys exists to prevent.

    function formatDateHeader(dateStr: string): string {
        // Delegate to the provider so the weekday/date are anchored to the
        // calendar date itself (UTC), immune to the host or user's timezone.
        return container.dateProvider.formatDate(dateStr, 'full');
    }

    // Reactive to timezone changes through the preferences store's today
    // getter (it anchors on the timezone preference).
    const todayStr = $derived(preferencesStore.today);

    let filteredTasks = $derived(applyFilters(taskStore.tasks, preferencesStore.activeFilters));
    let tasksByDate = $derived.by(() => {
        const grouped = groupTasksByDate(filteredTasks);
        // The priority sort applies within each day (block-aware: sub-tasks
        // stay under their parent); the default order keeps position order.
        if (preferencesStore.activeFilters.sortMode === 'priority') {
            for (const [key, dayTasks] of grouped) {
                grouped.set(key, sortTasksForView(dayTasks, 'priority'));
            }
        }
        return grouped;
    });
    let dateKeys = $derived([...tasksByDate.keys()].filter(k => k !== SOMEDAY_KEY).sort());

    // The initial window anchors to mount-time today ON PURPOSE: a
    // timezone preference loading later moves "today" without yanking
    // the view; navigation requests re-center the window on demand.
    // svelte-ignore state_referenced_locally
    let visibleStartDate = $state(addDays(todayStr, -CHUNK_DAYS));
    // svelte-ignore state_referenced_locally
    let visibleEndDate = $state(addDays(todayStr, CHUNK_DAYS));

    let displayDateKeys = $derived.by(() => {
        // The visible rail: every day in the loaded window -- empty days
        // always render unless the user hid them (USER-7), so the list is
        // a clean contiguous calendar rail by default. TODAY always
        // renders regardless: there must be a place to land and add.
        // An active date-range filter clamps the rail to [dateFrom, dateTo]
        // (intersected with the loaded window; the range narrows the view,
        // it never widens it beyond what has scrolled in).
        const filters = preferencesStore.activeFilters;
        let start = visibleStartDate;
        let end = visibleEndDate;
        if (filters.dateFrom !== null && filters.dateFrom > start) start = filters.dateFrom;
        if (filters.dateTo !== null && filters.dateTo < end) end = filters.dateTo;
        if (start > end) return [];
        let keys = dateRangeKeys(start, end);
        if (!preferencesStore.showEmptyDays) {
            // With empty days hidden, keep the days that hold tasks, TODAY
            // (the landing pad), and any pending navigation target (the
            // minimap/calendar may jump to an empty day; it must render
            // for the scroll to find it). Tracking the target keeps this
            // derivation honest to its inputs.
            const pendingTarget = dateViewStore.pendingScrollTarget;
            keys = keys.filter(
                k =>
                    (tasksByDate.get(k)?.length ?? 0) > 0 || k === todayStr || k === pendingTarget,
            );
        }
        return keys;
    });

    // --- infinite scroll state ---
    let containerEl: HTMLElement;
    let sentinelTopEl: HTMLElement;
    let sentinelBottomEl: HTMLElement;
    let scrollContainer: HTMLElement | null = null;
    let topObserver: IntersectionObserver | null = null;
    let bottomObserver: IntersectionObserver | null = null;
    let isExtendingUp = false;
    let isExtendingDown = false;

    // Publish the loaded window to the shared store so DateMinimap can draw
    // its viewport indicator. ``displayDateKeys`` is the rendered range.
    $effect(() => {
        const keys = displayDateKeys;
        if (keys.length > 0) {
            dateViewStore.setVisible(keys[0], keys[keys.length - 1]);
        }
    });

    // Publish the filtered day-ordered task ids so the global j/k keyboard
    // navigation (+layout.svelte) knows which task is "next"/"previous"
    // on screen. Mirrors the render order exactly (filters + window). The
    // section view (days that hold tasks, in order) drives the J/K jumps.
    $effect(() => {
        const ids: string[] = [];
        const sections: TaskSection[] = [];
        for (const k of dateKeys) {
            const sectionIds = (tasksByDate.get(k) ?? []).map(t => t.id);
            ids.push(...sectionIds);
            if (sectionIds.length > 0) sections.push({ key: k, taskIds: sectionIds });
        }
        uiStore.setVisibleTasks(ids);
        uiStore.setVisibleDaySections(sections);
    });

    // Pick a rendered day element near the viewport center to use as a scroll
    // anchor across re-renders (prepending/trimming shifts content).
    function pickAnchorEl(): HTMLElement | null {
        const el = scrollContainer;
        if (!el) return null;
        const center = el.scrollTop + el.clientHeight / 2;
        const days = el.querySelectorAll('[id^="day-"]');
        let best: HTMLElement | null = null;
        let bestDist = Infinity;
        for (const d of days) {
            const top = (d as HTMLElement).offsetTop;
            const bottom = top + (d as HTMLElement).offsetHeight;
            const dist = top <= center && bottom >= center ? 0
                : Math.min(Math.abs(top - center), Math.abs(bottom - center));
            if (dist < bestDist) { bestDist = dist; best = d as HTMLElement; }
        }
        return best;
    }

    /**
     * Materialize recurring-task instances for a date range (idempotent
     * server-side). Fire-and-forget: newly created instances are ingested
     * into the task store and render on their next reactive pass.
     */
    function ensureRecurringInstances(start: string, end: string) {
        if (start > end) return;
        void recurringTaskStore.ensureInstances(start, end).then(tasks => {
            if (tasks.length > 0) taskStore.ingest(tasks);
        });
    }

    function extendUp() {
        if (isExtendingUp) return;
        // A date-range filter bounds the rail: when the window already
        // reaches the range's start there is nothing earlier to load, and
        // the (short) clamped list keeps the sentinel visible -- without
        // this gate the observers would extend away forever, trimming
        // today out of the window.
        const rangeFrom = preferencesStore.activeFilters.dateFrom;
        if (rangeFrom !== null && visibleStartDate <= rangeFrom) return;

        isExtendingUp = true;
        const newStart = addDays(visibleStartDate, -CHUNK_DAYS);
        const chunkEnd = addDays(visibleStartDate, -1);
        const anchor = pickAnchorEl();
        const oldTop = anchor ? anchor.getBoundingClientRect().top : 0;
        visibleStartDate = newStart;
        // Slide: trim the bottom so the rendered span stays bounded.
        const desiredEnd = addDays(newStart, MAX_RENDER_DAYS);
        if (visibleEndDate > desiredEnd) visibleEndDate = desiredEnd;
        ensureRecurringInstances(newStart, chunkEnd);
        // Preserve scroll: prepend above + trim below both shift content;
        // re-anchor the pre-render element to its old screen position.
        tick().then(() => {
            if (scrollContainer && anchor) {
                const newTop = anchor.getBoundingClientRect().top;
                scrollContainer.scrollTop += newTop - oldTop;
            }
            isExtendingUp = false;
        });
    }

    function extendDown() {
        if (isExtendingDown) return;
        // Mirror of extendUp's gate: the range's end bounds the rail.
        const rangeTo = preferencesStore.activeFilters.dateTo;
        if (rangeTo !== null && visibleEndDate >= rangeTo) return;

        isExtendingDown = true;
        const chunkStart = addDays(visibleEndDate, 1);
        const newEnd = addDays(visibleEndDate, CHUNK_DAYS);
        // Slide: trim the top so the rendered span stays bounded.
        const desiredStart = addDays(newEnd, -MAX_RENDER_DAYS);
        const anchor = pickAnchorEl();
        const oldTop = anchor ? anchor.getBoundingClientRect().top : 0;
        if (desiredStart > visibleStartDate) visibleStartDate = desiredStart;
        visibleEndDate = newEnd;
        ensureRecurringInstances(chunkStart, newEnd);
        tick().then(() => {
            if (scrollContainer && anchor) {
                const newTop = anchor.getBoundingClientRect().top;
                scrollContainer.scrollTop += newTop - oldTop;
            }
            isExtendingDown = false;
        });
    }

    function scrollToToday(smooth = true) {
        scrollToDate(todayStr, smooth);
    }

    function scrollToDate(dateStr: string, smooth = true) {
        const el = document.getElementById(`day-${dateStr}`);
        if (!el) return;
        // Smooth scrolling is motion too: a reduced-motion OS setting
        // downgrades every requested smooth scroll to an instant one
        // (USER-6). The global CSS switch cannot reach the JS scrollTo API.
        const behavior: ScrollBehavior =
            smooth && !prefersReducedMotion() ? 'smooth' : 'instant';
        const scrollEl = scrollContainer ?? (document.querySelector('.day-list-area') as HTMLElement | null);
        if (scrollEl) {
            const elRect = el.getBoundingClientRect();
            const containerRect = scrollEl.getBoundingClientRect();
            const elCenter = elRect.top - containerRect.top + elRect.height / 2;
            const scrollTarget = Math.max(0, scrollEl.scrollTop + elCenter - containerRect.height / 2);
            scrollEl.scrollTo({ top: scrollTarget, behavior });
        } else {
            el.scrollIntoView({ behavior, block: 'center' });
        }
    }

    // Find which loaded day is nearest the vertical center of the viewport
    // and publish it so DateMinimap can highlight a single selected month.
    // Uses setTimeout instead of requestAnimationFrame -- in some headless
    // environments rAF callbacks don't fire for off-screen content, and
    // setTimeout(defer) is equally effective for throttling scroll handlers.
    let focusTimer: ReturnType<typeof setTimeout> | null = null;
    function updateFocusedDate() {
        if (focusTimer) clearTimeout(focusTimer);
        focusTimer = setTimeout(() => {
            focusTimer = null;
            const scrollEl = scrollContainer;
            if (!scrollEl) return;
            const center = scrollEl.scrollTop + scrollEl.clientHeight / 2;
            const days = scrollEl.querySelectorAll('section[id^="day-"]');
            let best: string | null = null;
            let bestDist = Infinity;
            for (const d of days) {
                const top = (d as HTMLElement).offsetTop;
                const bottom = top + (d as HTMLElement).offsetHeight;
                const dist = top <= center && bottom >= center
                    ? 0
                    : Math.min(Math.abs(top - center), Math.abs(bottom - center));
                if (dist < bestDist) {
                    bestDist = dist;
                    best = (d as HTMLElement).id.slice(4);
                }
            }
            dateViewStore.setFocusedDate(best);
        }, 16);
    }

    // Watch for navigation requests from the minimap, today button, etc.
    // Key on ``requestId`` (monotonic, always changes) rather than the target
    // string so repeated requests to the same date still re-fire. Window reads
    // happen under untrack so writing visibleStart/End here doesn't re-fire.
    $effect(() => {
        const id = dateViewStore.requestId;
        if (id === 0) return;
        const target = dateViewStore.pendingScrollTarget;
        if (!target) return;
        untrack(() => {
            const outOfWindow = target < visibleStartDate || target > visibleEndDate;
            if (outOfWindow) {
                // Slide the whole window to the target (bounded span) instead
                // of stretching one end, so a far jump never renders thousands
                // of days at once. Jump instantly since the DOM was replaced.
                const half = Math.floor(MAX_RENDER_DAYS / 2);
                visibleStartDate = addDays(target, -half);
                visibleEndDate = addDays(target, half);
                tick().then(() => scrollToDate(target, false));
            } else {
                scrollToDate(target, true);
            }
        });
    });

    onMount(() => {
        scrollContainer = containerEl?.closest('.day-list-area') as HTMLElement | null ?? containerEl?.parentElement ?? null;

        // Habits materialize automatically for the initially visible window.
        ensureRecurringInstances(visibleStartDate, visibleEndDate);

        scrollToToday(false);
        updateFocusedDate();
        scrollContainer?.addEventListener('scroll', updateFocusedDate, { passive: true });

        if (scrollContainer) {
            topObserver = new IntersectionObserver(
                ([entry]) => { if (entry.isIntersecting) extendUp(); },
                { root: scrollContainer, rootMargin: `${ROOT_MARGIN_PX}px 0px 0px 0px` },
            );
            bottomObserver = new IntersectionObserver(
                ([entry]) => { if (entry.isIntersecting) extendDown(); },
                { root: scrollContainer, rootMargin: `0px 0px ${ROOT_MARGIN_PX}px 0px` },
            );
            if (sentinelTopEl) topObserver.observe(sentinelTopEl);
            if (sentinelBottomEl) bottomObserver.observe(sentinelBottomEl);
        }
    });

    onDestroy(() => {
        topObserver?.disconnect();
        bottomObserver?.disconnect();
        scrollContainer?.removeEventListener('scroll', updateFocusedDate);
        if (focusTimer) clearTimeout(focusTimer);
    });
</script>

<div class="day-list" bind:this={containerEl} role="list" aria-label={i18nStore.t('dayList.ariaLabel')}>
    <div bind:this={sentinelTopEl} class="infinite-scroll-sentinel" aria-hidden="true"></div>
    {#each displayDateKeys as dateStr (dateStr)}
        <DaySection
            id="day-{dateStr}"
            dateStr={dateStr}
            label={formatDateHeader(dateStr)}
            tasks={tasksByDate.get(dateStr) ?? []}
        />
    {/each}
    <div bind:this={sentinelBottomEl} class="infinite-scroll-sentinel" aria-hidden="true"></div>
</div>

<style>
    .day-list {
        padding: 0 36px;
        position: relative;
    }

    /* Mobile (v0.6.0): tighter gutters so the full-width list breathes
       on a 375px screen. */
    @media (max-width: 767px) {
        .day-list {
            padding: 0 12px;
        }
    }

    .infinite-scroll-sentinel {
        height: 1px;
        width: 100%;
    }

</style>