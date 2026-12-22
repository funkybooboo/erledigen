<script lang="ts">
    import RoutineScheduleForm from '#lib/components/RoutineScheduleForm.svelte';
    import RecurrenceHint from '#lib/components/RecurrenceHint.svelte';
    import { notificationStore, routineStore, taskStore } from '#lib/stores/index.ts';
    import {
        GENERATE_HORIZON_DAYS,
        addDays,
        parseRecurrence,
        type MonthWeekOrdinal,
        type RoutineFrequency,
        type Routine,
    } from '@erledigen/shared';
    import { container } from '#lib/app/container.ts';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';

    // The routine form (new or edit): the schedule fields with the live
    // TeuxDeux-style parse prefill -- typing "Water plants every friday
    // at 9am" prefills the schedule and shows a hint. Mounting resets the
    // state (the parent conditionally mounts per open).

    interface RoutineForm {
        text: string;
        frequency: RoutineFrequency;
        interval: number;
        daysOfWeek: number[];
        dayOfMonth: number | null;
        startDate: string;
        endDate: string;
        startTime: string;
        endTime: string;
        monthWeekOrdinal: MonthWeekOrdinal | null;
        rolloverEnabled: boolean;
    }

    let {
        editing,
        onsaved,
        oncancel,
    }: { editing: Routine | null; onsaved: () => void; oncancel: () => void } = $props();

    function emptyForm(): RoutineForm {
        return {
            text: '',
            frequency: 'daily',
            interval: 1,
            daysOfWeek: [],
            dayOfMonth: null,
            startDate: container.clock.today(),
            endDate: '',
            startTime: '',
            endTime: '',
            monthWeekOrdinal: null,
            rolloverEnabled: false,
        };
    }

    function formFrom(routine: Routine): RoutineForm {
        return {
            text: routine.text,
            frequency: routine.frequency,
            interval: routine.interval,
            daysOfWeek: routine.daysOfWeek ?? [],
            dayOfMonth: routine.dayOfMonth,
            startDate: routine.startDate,
            endDate: routine.endDate ?? '',
            startTime: routine.times[0] ?? '',
            endTime: routine.endTime ?? '',
            monthWeekOrdinal: routine.monthWeekOrdinal,
            rolloverEnabled: routine.rolloverEnabled,
        };
    }

    // Seeded at MOUNT on purpose: the shell conditionally mounts this
    // form per open (new or edit), so the editing prop is a constructor
    // argument, not a live reference.
    // svelte-ignore state_referenced_locally
    let form = $state<RoutineForm>(editing ? formFrom(editing) : emptyForm());
    let saving = $state(false);

    /** Day chips apply to daily and weekly schedules. */
    const usesDaysOfWeek = $derived(form.frequency === 'daily' || form.frequency === 'weekly');

    let parsed = $derived(form.text.trim() ? parseRecurrence(form.text.trim()) : null);

    $effect(() => {
        if (parsed) {
            form.frequency = parsed.schedule.frequency;
            form.interval = parsed.schedule.interval;
            form.daysOfWeek = parsed.schedule.daysOfWeek ?? [];
            form.dayOfMonth = parsed.schedule.dayOfMonth;
            form.startTime = parsed.schedule.times[0] ?? '';
            form.endTime = parsed.schedule.endTime ?? '';
            form.monthWeekOrdinal = parsed.schedule.monthWeekOrdinal;
        }
    });

    function handleKeydown(e: KeyboardEvent) {
        if (e.key === 'Enter') {
            e.preventDefault();
            void save();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            oncancel();
        }
    }

    function horizonEnd(): string {
        // Pure key math: a local-midnight Date read back through
        // toISOString() lands the horizon a day early in positive UTC
        // offsets (see shared utils/dateKeys).
        return addDays(container.clock.today(), GENERATE_HORIZON_DAYS);
    }

    async function save() {
        // A trailing recurrence phrase wins: its clean text becomes the
        // routine name and its schedule is already prefilled into the form.
        const name = parsed ? parsed.cleanText : form.text.trim();
        if (!name || saving) return;
        saving = true;

        const input = {
            text: name,
            frequency: form.frequency,
            interval: Math.max(1, Number(form.interval) || 1),
            daysOfWeek: usesDaysOfWeek && form.daysOfWeek.length > 0 ? form.daysOfWeek : null,
            dayOfMonth:
                form.frequency === 'monthly' && form.dayOfMonth !== null
                    ? Math.min(31, Math.max(1, Number(form.dayOfMonth) || 1))
                    : null,
            startDate: form.startDate,
            endDate: form.endDate || null,
            times: form.startTime ? [form.startTime] : [],
            endTime: form.endTime || null,
            monthWeekOrdinal: form.monthWeekOrdinal,
            rolloverEnabled: form.rolloverEnabled,
        };

        const result = editing
            ? await routineStore.update(editing.id, input)
            : await routineStore.create(input);

        saving = false;
        if (!result) {
            // The form stays open with its contents; say why (USER-12:
            // errors are announced, not just silently dropped).
            notificationStore.push(i18nStore.t('routines.saveFailed'), { kind: 'error' });
            return;
        }

        // Materialize instances for the new/changed schedule right away.
        // Generation is idempotent, so existing instances are untouched.
        const tasks = await routineStore.ensureInstances(input.startDate, horizonEnd());
        if (tasks.length > 0) taskStore.ingest(tasks);

        onsaved();
    }
</script>

<div class="inline-form">
    <div class="form-row name-row">
        <input
            type="text"
            bind:value={form.text}
            placeholder={i18nStore.t('routines.namePlaceholder')}
            onkeydown={handleKeydown}
            aria-label={i18nStore.t('routines.nameAria')}
        />
        {#if parsed}
            <RecurrenceHint {parsed} />
        {/if}
    </div>
    <RoutineScheduleForm
        bind:frequency={form.frequency}
        bind:interval={form.interval}
        bind:daysOfWeek={form.daysOfWeek}
        bind:dayOfMonth={form.dayOfMonth}
        bind:startTime={form.startTime}
    />
    <div class="form-row">
        <label for="routine-start">{i18nStore.t('routines.startDate')}</label>
        <input type="date" id="routine-start" bind:value={form.startDate} />
        <label for="routine-end" class="inline-label">{i18nStore.t('routines.endDate')}</label>
        <input type="date" id="routine-end" bind:value={form.endDate} />
    </div>
    <div class="form-row">
        <label class="checkbox-label" for="routine-rollover">
            <input type="checkbox" id="routine-rollover" bind:checked={form.rolloverEnabled} />
            {i18nStore.t('routines.rolloverInstances')}
        </label>
    </div>
    <div class="form-actions">
        <button class="btn btn-primary" onclick={save} disabled={!form.text.trim() || saving}>
            {saving ? i18nStore.t('routines.saving') : (editing ? i18nStore.t('routines.save') : i18nStore.t('routines.create'))}
        </button>
        <button class="btn btn-secondary" onclick={oncancel}>{i18nStore.t('common.cancel')}</button>
    </div>
</div>

<style>
    .form-row {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
    }

    .name-row {
        flex-wrap: nowrap;
    }

    .form-row label {
        font-size: 13px;
        color: var(--color-text-secondary);
        min-width: 70px;
    }

    .form-row .inline-label {
        min-width: 0;
    }

    .form-row input[type='date'] {
        padding: 6px 10px;
        border: 1px solid var(--color-border);
        border-radius: 8px;
        background: var(--color-surface);
        color: var(--color-text);
        font-size: 13px;
        outline: none;
    }

    .form-row input:focus {
        border-color: var(--color-accent);
    }

    .name-row input[type='text'] {
        flex: 1;
        min-width: 0;
    }

    .checkbox-label {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 13px;
        color: var(--color-text-secondary);
        cursor: pointer;
        min-width: 0 !important;
    }
</style>
