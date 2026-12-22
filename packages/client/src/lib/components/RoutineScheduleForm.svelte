<script lang="ts">
    /**
     * The schedule half of a routine form: frequency, interval, weekday
     * chips, day-of-month, and start time. Extracted from RoutinesModal so
     * the task detail modal's "Make routine" disclosure renders the
     * exact same controls -- the two forms cannot drift.
     *
     * Every prop is bindable; the parent owns the state (and the
     * save/adopt call). Deliberately excludes the routine NAME, start/end
     * dates, and rollover: adopt derives the start from the task, and
     * rollover follows the task's existing setting.
     */
    import { type RoutineFrequency } from '@erledigen/shared';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import { weekdayShortName } from '#lib/i18n/recurrence-phrases.ts';

    let {
        frequency = $bindable('daily'),
        interval = $bindable(1),
        daysOfWeek = $bindable([]),
        dayOfMonth = $bindable<number | null>(null),
        startTime = $bindable(''),
    }: {
        frequency?: RoutineFrequency;
        interval?: number;
        /** Which weekdays the schedule lands on; empty = any day. */
        daysOfWeek?: number[];
        dayOfMonth?: number | null;
        startTime?: string;
    } = $props();

    /** Day chips apply to daily and weekly schedules. */
    const usesDaysOfWeek = $derived(frequency === 'daily' || frequency === 'weekly');

    function toggleDay(day: number): void {
        daysOfWeek = daysOfWeek.includes(day)
            ? daysOfWeek.filter(d => d !== day)
            : [...daysOfWeek, day].sort((a, b) => a - b);
    }
</script>

<div class="schedule-form">
    <div class="form-row">
        <label for="routine-frequency">{i18nStore.t('schedule.repeats')}</label>
        <select id="routine-frequency" bind:value={frequency}>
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
            <label for="routine-day-of-month">{i18nStore.t('schedule.onDayOfMonth')}</label>
            <input
                id="routine-day-of-month"
                type="number"
                min="1"
                max="31"
                bind:value={dayOfMonth}
            />
        </div>
    {/if}
    <div class="form-row">
        <label for="routine-time">{i18nStore.t('schedule.time')}</label>
        <input type="time" id="routine-time" bind:value={startTime} />
    </div>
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
        width: 76px;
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