/**
 * Create a task -- or, when the text ends with a recurrence phrase, a routine --
 * from free-form text.
 *
 * Shared by the inline add inputs and the search/command palette's "/add"
 * command so both go through the same TeuxDeux-style parseRecurrence path.
 * Task text may also carry a natural-language date ("buy milk tomorrow")
 * and #tags ("#work #p1"); both are extracted and applied to the created
 * task. A typed date phrase overrides the surface's default date.
 */

import type { CreateTaskInput, RecurrenceSchedule, Routine, Task } from '@erledigen/shared';
import {
    addDays,
    describeRecurrence,
    extractDatePhrase,
    extractInlineTags,
    GENERATE_HORIZON_DAYS,
    parseRecurrence,
} from '@erledigen/shared';
import { container } from '#lib/app/container.ts';
import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
import { recurrencePhrases } from '#lib/i18n/recurrence-phrases.ts';
import { routineStore, taskStore } from '#lib/stores/index.ts';

interface CreateFromTextOptions {
    /** Schedule date for a plain task (empty string = Someday) and the
     *  start date fallback for a routine (defaults to today). */
    date?: string;
    /** Someday group for a plain task. */
    somedayListId?: string | null;
}

type CreatedFromText =
    | { kind: 'routine'; routine: Routine; tasks: Task[]; schedule: RecurrenceSchedule }
    | { kind: 'task'; task: Task };

/** The generation horizon end key: pure dateKeys math (no Date round-trip
 *  through toISOString, which shifts a day in positive UTC offsets). */
function horizonEnd(from: string): string {
    return addDays(from, GENERATE_HORIZON_DAYS);
}

/** Toast copy for a created routine, shared by both entry points so the
 *  wording (and its e2e assertions) can never drift apart. */
export function routineCreatedText(schedule: RecurrenceSchedule): string {
    return i18nStore.t('inlineAddTask.routineCreated', {
        schedule: describeRecurrence(schedule, recurrencePhrases()),
    });
}

/**
 * Parse and create from raw text. Returns null when the text is empty or
 * creation failed.
 */
export async function createFromText(
    rawText: string,
    options: CreateFromTextOptions = {},
): Promise<CreatedFromText | null> {
    const text = rawText.trim();
    if (!text) return null;

    const today = container.clock.today();
    const parsed = parseRecurrence(text, today);
    if (parsed) {
        // The phrase's own "starting <date>" bound wins over the typed
        // date; a Someday-typed routine starts today (USER-21).
        const startDate = parsed.schedule.startDate ?? options.date ?? today;
        // Routines wear #tags too (USER-17: a project's routines carry the
        // project tag) -- the same inline-tag extraction the plain-task
        // path applies.
        const inlineTags = extractInlineTags(parsed.cleanText);
        if (!inlineTags.text) return null; // only tags left -- no routine name
        const result = await routineStore.createAndGenerate(
            {
                text: inlineTags.text,
                tags: inlineTags.tags,
                frequency: parsed.schedule.frequency,
                interval: parsed.schedule.interval,
                daysOfWeek: parsed.schedule.daysOfWeek,
                dayOfMonth: parsed.schedule.dayOfMonth,
                monthWeekOrdinal: parsed.schedule.monthWeekOrdinal,
                times: parsed.schedule.times,
                endTime: parsed.schedule.endTime,
                ...(parsed.schedule.endDate !== null ? { endDate: parsed.schedule.endDate } : {}),
                startDate,
            },
            horizonEnd(startDate),
        );
        if (!result) return null;
        taskStore.ingest(result.tasks);
        return {
            kind: 'routine',
            routine: result.routine,
            tasks: result.tasks,
            schedule: parsed.schedule,
        };
    }

    // Natural-language date + #tags: "buy milk tomorrow #work #p1" becomes
    // text "buy milk", date tomorrow, tags [work, p1]. The typed phrase wins
    // over the surface's default date (the user typed it deliberately);
    // a Someday input (date: "") with a phrase schedules the task.
    const datePhrase = extractDatePhrase(text, container.clock.today());
    const stripped = datePhrase ? datePhrase.rest : text;
    const inlineTags = extractInlineTags(stripped);

    const input: CreateTaskInput = {
        text: inlineTags.text,
        date: datePhrase ? datePhrase.date : options.date || null,
    };
    if (inlineTags.tags.length > 0) input.tags = inlineTags.tags;
    if (options.somedayListId) input.somedayListId = options.somedayListId;
    const task = await taskStore.create(input);
    return task ? { kind: 'task', task } : null;
}
