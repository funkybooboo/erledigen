<script lang="ts">
    /**
     * The schedule half of a routine form: frequency, interval, weekday
     * chips, day-of-month, the monthly ordinal rule, times (one chip per
     * time, USER-21's grammar), and a range end. Extracted from
     * RoutinesModal so the task detail modal's "Make routine"
     * disclosure renders the exact same controls -- the two forms
     * cannot drift.
     *
     * Every prop is bindable; the parent owns the state (and the
     * save/adopt call). `ontouch` fires on every control interaction --
     * the blend form (USER-22) rewrites the text from the canonical
     * phrase in response. Deliberately excludes the routine NAME,
     * start/end dates, and rollover: adopt derives the start from the
     * task, and rollover follows the task's existing setting.
     */
    import { ROUTINE_MAX_TIMES, type MonthWeekOrdinal, type RoutineFrequency } from '@erledigen/shared';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import { weekdayShortName } from '#lib/i18n/recurrence-phrases.ts';

    let {
        frequency = $bindable('daily'),
        interval = $bindable(1),
        daysOfWeek = $bindable([]),
        dayOfMonth = $bindable<number | null>(null),
        times = $bindable([]),
        endTime = $bindable(''),
        monthWeekOrdinal = $bindable<MonthWeekOrdinal | null>(null),
        ontouch,
    }: {
        frequency?: RoutineFrequency;
        interval?: number;
        /** Which weekdays the schedule lands on; empty = any day. */
        daysOfWeek?: number[];
        dayOfMonth?: number | null;
        /** Times of day (24h HH:MM); empty = untimed; one chip per time. */
        times?: string[];
        /** A range's end (24h HH:MM); empty = no end. */
        endTime?: string;
        /** The monthly ordinal-weekday rule; null = calendar-day rules. */
        monthWeekOrdinal?: MonthWeekOrdinal | null;
        /** Fires on every control interaction (the blend's rewrite cue). */
        ontouch?: () => void;
    } = $props();

    /** Day chips apply to daily and weekly schedules. */
    const usesDaysOfWeek = $derived(frequency === 'daily' || frequency === 'weekly');

    /** The ordinal select shows for monthly schedules on one weekday. */
    const usesOrdinal = $derived(frequency === 'monthly' && daysOfWeek.length === 1);

    /** The draft time being added to the list. */
    let draftTime = $state('');

    function toggleDay(day: number): void {
        daysOfWeek = daysOfWeek.includes(day)
            ? daysOfWeek.filter(d => d !== day)
            : [...daysOfWeek, day].sort((a, b) => a - b);
        ontouch?.();
    }

    function addDraftTime(): void {
        if (!draftTime) return;
        if (times.includes(draftTime)) return;
        if (times.length >= ROUTINE_MAX_TIMES) return;
        times = [...times, draftTime];
        draftTime = '';
        ontouch?.();
    }

    function removeTime(time: string): void {
        times = times.filter(t => t !== time);
        // A range needs its single start; two goes means no end.
        if (times.length !== 1) endTime = '';
        ontouch?.();
    }

    function clearOrdinal(): void {
        monthWeekOrdinal = null;
        ontouch?.();
    }

    const ordinalOptions = $derived(
        [
            ['first', i18nStore.t('schedule.ordinalFirst')],
            ['second', i18nStore.t('schedule.ordinalSecond')],
            ['third', i18nStore.t('schedule.ordinalThird')],
            ['fourth', i18nStore.t('schedule.ordinalFourth')],
            ['last', i18nStore.t('schedule.ordinalLast')],
        ] as const,
    );
</script>

<div class="schedule-form">
    <div class="form-row">
        <label for="routine-frequency">{i18nStore.t('schedule.repeats')}</label>
        <select
            id="routine-frequency"
            bind:value={frequency}
            onchange={() => ontouch?.()}
        >
            <option value="daily">{i18nStore.t('schedule.daily')}</option>
            <option value="weekly">{i18nStore.t('schedule.weekly')}</option>
            <option value="monthly">{i18nStore.t('schedule.monthly')}</option>
            <option value="yearly">{i18nStore.t('schedule.yearly')}</option>
        </select>
        {#if interval > 1 || frequency !== 'daily'}
            <label for="routine-interval" class="inline-label">{i18nStore.t('schedule.every')}</label>
            <input
                id="routine-interval"
                type="number"
                min="1"
                max="365"
                bind:value={interval}
                aria-label={i18nStore.t('schedule.interval')}
                onchange={() => ontouch?.()}
            />
        {/if}
    </div>
    {#if usesDaysOfWeek}
        <div class="form-row">
            <span class="chip-label">{i18nStore.t('schedule.onDays')}</span>
            <div class="day-chips" role="group" aria-label={i18nStore.t('schedule.daysOfWeekAria')}>
                {#each Array(7) as _, i (i)}
                    <button
                        type="button"
                        class="day-chip"
                        class:active={daysOfWeek.includes(i)}
                        onclick={() => toggleDay(i)}
                        aria-pressed={daysOfWeek.includes(i)}
                    >
                        {weekdayShortName(i)}
                    </button>
                {/each}
            </div>
            {#if daysOfWeek.length === 0}
                <span class="chip-hint">{i18nStore.t('schedule.anyDay')}</span>
            {/if}
        </div>
    {/if}
    {#if frequency === 'monthly'}
        <div class="form-row">
            {#if usesOrdinal}
                <label for="routine-ordinal">{i18nStore.t('schedule.onThe')}</label>
                <select
                    id="routine-ordinal"
                    bind:value={monthWeekOrdinal}
                    onchange={() => ontouch?.()}
                >
                    {#each ordinalOptions as [value, label] (value)}
                        <option value={value}>{label}</option>
                    {/each}
                </select>
                <button type="button" class="day-chip active" onclick={clearOrdinal}>
                    {i18nStore.t('schedule.ordinalNone')}
                </button>
            {:else}
                <label for="routine-day-of-month">{i18nStore.t('schedule.onDayOfMonth')}</label>
                <input
                    id="routine-day-of-month"
                    type="number"
                    min="1"
                    max="31"
                    bind:value={dayOfMonth}
                    onchange={() => ontouch?.()}
                />
                <span class="chip-hint">{i18nStore.t('schedule.anyDay')}</span>
            {/if}
        </div>
    {/if}
    <div class="form-row">
        <label for="routine-time">{i18nStore.t('schedule.time')}</label>
        <input
            type="time"
            id="routine-time"
            bind:value={draftTime}
            onkeydown={e => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    addDraftTime();
                }
            }}
        />
        <button
            type="button"
            class="day-chip"
            onclick={addDraftTime}
            aria-label={i18nStore.t('schedule.addTime')}
        >
            {i18nStore.t('schedule.addTime')}
        </button>
        {#if times.length > 0}
            <div class="day-chips" role="group" aria-label={i18nStore.t('schedule.timesAria')}>
                {#each times as time (time)}
                    <button
                        type="button"
                        class="day-chip active"
                        aria-label={i18nStore.t('common.delete') + ' ' + time}
                        onclick={() => removeTime(time)}
                    >
                        {time}
                    </button>
                {/each}
            </div>
        {/if}
    </div>
    {#if times.length === 1}
        <div class="form-row">
            <label for="routine-end-time">{i18nStore.t('schedule.until')}</label>
            <input
                type="time"
                id="routine-end-time"
                bind:value={endTime}
                onchange={() => ontouch?.()}
            />
        </div>
    {/if}
</div>

<style>
    .schedule-form {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .form-row {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
    }

    .form-row label {
        font-size: 12px;
        color: var(--color-text-secondary);
        min-width: 64px;
    }

    .form-row .inline-label {
        min-width: 0;
    }

    .form-row select,
    .form-row input[type='number'],
    .form-row input[type='time'] {
        padding: 4px 8px;
        border: 1px solid var(--color-border);
        border-radius: 6px;
        background: var(--color-surface);
        color: var(--color-text);
        font-size: 13px;
    }

    .form-row select:focus,
    .form-row input:focus {
        outline: none;
        border-color: var(--color-border-focus);
    }

    .form-row input[type='number'],
    .form-row input[type='time'] {
        width: 92px;
    }

    .day-chips {
        display: flex;
        gap: 4px;
        flex-wrap: wrap;
    }

    .day-chip {
        font-size: 11px;
        font-weight: 600;
        padding: 2px 8px;
        border-radius: 999px;
        border: 1px solid var(--color-border);
        background: var(--color-surface);
        color: var(--color-text-secondary);
        cursor: pointer;
        transition: background-color 0.1s, color 0.1s, border-color 0.1s;
    }

    .day-chip:hover {
        background: var(--color-surface-hover);
        color: var(--color-text);
    }

    .day-chip.active {
        background: var(--color-accent-light);
        color: var(--color-accent);
        border-color: var(--color-accent);
    }

    .chip-label {
        font-size: 12px;
        color: var(--color-text-secondary);
        min-width: 64px;
    }

    .chip-hint {
        font-size: 11px;
        color: var(--color-text-secondary);
    }
</style>
