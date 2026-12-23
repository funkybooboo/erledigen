<script lang="ts">
    import RoutineScheduleForm from '#lib/components/RoutineScheduleForm.svelte';
    import RecurrenceHint from '#lib/components/RecurrenceHint.svelte';
    import { notificationStore, routineStore, taskStore, uiStore } from '#lib/stores/index.ts';
    import {
        GENERATE_HORIZON_DAYS,
        addDays,
        canonicalSchedulePhrase,
        describeRecurrence,
        parseRecurrence,
        type MonthWeekOrdinal,
        type RecurrenceSchedule,
        type RoutineFrequency,
        type Routine,
    } from '@erledigen/shared';
    import { container } from '#lib/app/container.ts';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import { recurrencePhrases } from '#lib/i18n/recurrence-phrases.ts';

    // The routine form (new or edit): the schedule fields with the live
    // TeuxDeux-style parse prefill -- typing "Water plants every friday
    // at 9am" prefills the schedule and shows a hint. Mounting resets the
    // state (the parent conditionally mounts per open).

    interface RoutineForm {
        /** The text field: the name, plus the typed or rewritten phrase. */
        text: string;
        /** The routine's name alone -- the rewrite anchor (USER-22). */
        name: string;
        frequency: RoutineFrequency;
        interval: number;
        daysOfWeek: number[];
        dayOfMonth: number | null;
        startDate: string;
        endDate: string;
        times: string[];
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
            name: '',
            frequency: 'daily',
            interval: 1,
            daysOfWeek: [],
            dayOfMonth: null,
            startDate: container.clock.today(),
            endDate: '',
            times: [],
            endTime: '',
            monthWeekOrdinal: null,
            rolloverEnabled: false,
        };
    }

    function formFrom(routine: Routine): RoutineForm {
        return {
            text: routine.text,
            name: routine.text,
            frequency: routine.frequency,
            interval: routine.interval,
            daysOfWeek: routine.daysOfWeek ?? [],
            dayOfMonth: routine.dayOfMonth,
            startDate: routine.startDate,
            endDate: routine.endDate ?? '',
            times: [...routine.times],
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

    // The blend (USER-22): the text and the controls are two views of
    // one schedule, and they can never disagree. `origin` records which
    // view the user last touched -- typing seeds the controls; touching
    // a control rewrites the text from the canonical phrase. Effects
    // only ever sync the view the user did NOT just touch, so the
    // two directions cannot loop.
    let origin: 'text' | 'controls' = $state('text');

    let parsed = $derived(
        origin === 'text' && form.text.trim() ? parseRecurrence(form.text.trim(), container.clock.today()) : null,
    );

    // Typed words -> controls: every parse seeds the fields, and the
    // name becomes the phrase-free clean text.
    $effect(() => {
        if (origin !== 'text' || !parsed) return;
        form.name = parsed.cleanText;
        form.frequency = parsed.schedule.frequency;
        form.interval = parsed.schedule.interval;
        form.daysOfWeek = parsed.schedule.daysOfWeek ?? [];
        form.dayOfMonth = parsed.schedule.dayOfMonth;
        form.times = [...parsed.schedule.times];
        form.endTime = parsed.schedule.endTime ?? '';
        form.monthWeekOrdinal = parsed.schedule.monthWeekOrdinal;
        if (parsed.schedule.startDate !== null) form.startDate = parsed.schedule.startDate;
        if (parsed.schedule.endDate !== null) form.endDate = parsed.schedule.endDate;
    });

    /** The schedule the form's fields currently express. */
    function formSchedule(): RecurrenceSchedule {
        return {
            frequency: form.frequency,
            interval: form.interval,
            daysOfWeek: form.daysOfWeek.length > 0 ? form.daysOfWeek : null,
            dayOfMonth: form.frequency === 'monthly' ? form.dayOfMonth : null,
            monthWeekOrdinal:
                form.frequency === 'monthly' && form.daysOfWeek.length === 1
                    ? form.monthWeekOrdinal
                    : null,
            times: [...form.times],
            endTime: form.endTime || null,
            startDate: null,
            endDate: form.endDate || null,
        };
    }

    // Controls -> words: a touched control rewrites the text as the
    // name plus the canonical phrase -- the phrase the parser reads
    // back to exactly these fields.
    function touchSchedule(): void {
        origin = 'controls';
        const phrase = canonicalSchedulePhrase(formSchedule());
        form.text = phrase ? [form.name, phrase].filter(Boolean).join(' ') : form.name;
    }

    /** Typing resumes the text direction. */
    function handleTextInput(): void {
        if (origin !== 'text') {
            origin = 'text';
            // The phrase stays in the text; the name re-anchors on the
            // next successful parse.
        }
    }

    /** The live hint always shows the understood schedule (USER-22). */
    const understood = $derived(describeRecurrence(formSchedule(), recurrencePhrases()));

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

    /** Did the edit change the schedule (vs the saved template)? Only
     *  schedule fields count -- a renamed routine never reshapes. */
    function scheduleChanged(
        before: Routine,
        after: { frequency: RoutineFrequency; interval: number; daysOfWeek: number[] | null; dayOfMonth: number | null; monthWeekOrdinal: MonthWeekOrdinal | null; times: string[]; endTime: string | null; startDate: string; endDate: string | null },
    ): boolean {
        return (
            before.frequency !== after.frequency ||
            before.interval !== after.interval ||
            (before.daysOfWeek ?? []).join() !== (after.daysOfWeek ?? []).join() ||
            before.dayOfMonth !== after.dayOfMonth ||
            before.monthWeekOrdinal !== after.monthWeekOrdinal ||
            before.times.join() !== after.times.join() ||
            before.endTime !== (after.endTime || null) ||
            before.startDate !== after.startDate ||
            (before.endDate ?? '') !== (after.endDate || '')
        );
    }

    async function save() {
        // The name never carries the phrase: a typed phrase contributes
        // its clean text, a touched control leaves the tracked name
        // (the rewrite put the phrase back into the TEXT, not the name).
        const name = parsed ? parsed.cleanText : origin === 'controls' ? form.name : form.text.trim();
        if (!name || saving) return;
        saving = true;

        const input = {
            text: name,
            frequency: form.frequency,
            interval: Math.max(1, Number(form.interval) || 1),
            daysOfWeek:
                (form.frequency === 'daily' || form.frequency === 'weekly') &&
                form.daysOfWeek.length > 0
                    ? form.daysOfWeek
                    : null,
            dayOfMonth:
                form.frequency === 'monthly' &&
                form.monthWeekOrdinal === null &&
                form.dayOfMonth !== null
                    ? Math.min(31, Math.max(1, Number(form.dayOfMonth) || 1))
                    : null,
            startDate: form.startDate,
            endDate: form.endDate || null,
            times: [...form.times],
            endTime: form.endTime || null,
            monthWeekOrdinal:
                form.frequency === 'monthly' && form.daysOfWeek.length === 1
                    ? form.monthWeekOrdinal
                    : null,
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

        if (editing) {
            // A changed schedule offers to reshape the future (USER-24):
            // uncompleted instances from the new start go, and the saved
            // schedule regenerates them. Completed history is never
            // touched. Declining keeps the existing instances exactly
            // as they are -- no new-schedule generation alongside them.
            if (scheduleChanged(editing, input)) {
                const ok = await uiStore.confirm(
                    i18nStore.t('routines.reshapeConfirm', { date: input.startDate }),
                    i18nStore.t('routines.reshape'),
                );
                if (ok) {
                    const reshaped = await routineStore.reshape(editing.id, input.startDate);
                    if (reshaped) {
                        taskStore.discardMany(reshaped.removed.map(t => t.id));
                        if (reshaped.created.length > 0) taskStore.ingest(reshaped.created);
                        notificationStore.push(i18nStore.t('routines.reshaped'), { kind: 'info' });
                    }
                    onsaved();
                    return;
                }
                // Declined: the future stays hand-written.
                onsaved();
                return;
            }
        }

        // Materialize instances for the new/unchanged schedule right away.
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
            oninput={handleTextInput}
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
        bind:times={form.times}
        bind:endTime={form.endTime}
        bind:monthWeekOrdinal={form.monthWeekOrdinal}
        ontouch={touchSchedule}
    />
    <div class="form-row">
        <label for="routine-start">{i18nStore.t('routines.startDate')}</label>
        <input
            type="date"
            id="routine-start"
            bind:value={form.startDate}
            onchange={touchSchedule}
        />
        <label for="routine-end" class="inline-label">{i18nStore.t('routines.endDate')}</label>
        <input type="date" id="routine-end" bind:value={form.endDate} onchange={touchSchedule} />
    </div>
    <div class="understood" aria-live="polite">
        <span class="understood-label">{i18nStore.t('schedule.understood')}:</span>
        {understood}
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

    .understood {
        font-size: 12px;
        color: var(--color-text-secondary);
        display: flex;
        gap: 6px;
        align-items: baseline;
    }

    .understood-label {
        font-weight: 600;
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
