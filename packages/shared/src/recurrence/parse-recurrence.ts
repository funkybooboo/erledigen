/**
 * Natural-language recurrence parsing
 *
 * Detects a trailing recurrence phrase in task text, TeuxDeux-style:
 * typing "Meditate every day at 4:00pm" at the inline add box creates a
 * routine named "Meditate" instead of a one-off task.
 *
 * The phrase must appear at the END of the text, so "Buy milk daily"
 * recurs but "Daily standup notes" does not. Trailing #tags are
 * tolerated after the phrase ("water plants every mon #home" ==
 * "water plants #home every mon", USER-21): they peel off first and
 * re-attach to the clean text, so both orders produce one routine.
 *
 * Supported frequency forms (case-insensitive):
 *   every day / everyday / daily
 *   every other day / every N days
 *   every week / weekly / weekly on friday / biweekly
 *   every N weeks (on friday) / every fortnight
 *   every month / monthly / monthly on the 15th / quarterly
 *   every N months (on the Nth)
 *   every year / yearly / annually / every N years
 *   every friday / every fridays (full names or 3-letter abbreviations)
 *   every weekday / weekdays (Mon-Fri)
 *   every weekend / weekends (Sat-Sun)
 *   every monday, wednesday, friday (comma/"and"/slash-separated day list)
 *   the first/second/third/fourth/last <weekday> of the month
 *   twice a day / N times a day (complete only with a time list)
 *
 * Optional trailing bounds (any order, USER-21):
 *   starting <date> / beginning <date>   -> startDate
 *   until <date>                         -> endDate
 *   date forms: "jan 5" / "january 5th" / "jan 5, 2027" / "2027-01-05"
 *
 * Optional trailing time (after or between the bounds):
 *   at 4:00pm / at 4pm / at 16:00 / at noon / at midnight
 *   at 9am and 5pm / at 9am, 4pm, and 10pm   (one instance per time)
 *   at 4 to 5pm / at 4:00pm to 5:30pm        (a range, sets endTime)
 *
 * Pure functions, no I/O -- fully unit testable. Per the Bun
 * backtracking rule (code-standards): an ordered array of small
 * ANCHORED regexes, never one large alternation.
 */

import {
    MONTH_ABBREVIATIONS,
    MONTH_NAMES,
    WEEKDAY_ABBREVIATIONS,
    WEEKDAY_NAMES,
} from '../dates/calendar-names';
import type { MonthWeekOrdinal, RoutineFrequency } from '../types/routine';

/** How many times a day a routine may land (bounded input, USER-21). */
export const ROUTINE_MAX_TIMES = 8;

export interface RecurrenceSchedule {
    frequency: RoutineFrequency;
    /** 1 = every period, 2 = every other, 3 = every third, ... */
    interval: number;
    /** Which weekdays (0-6, 0 = Sunday) occurrences land on. null = any
     *  day. Sorted unique values; [1..5] = weekdays, [0,6] = weekends.
     *  With monthly frequency + monthWeekOrdinal, holds the ONE
     *  weekday the ordinal rule names. */
    daysOfWeek: number[] | null;
    /** 1-31 for monthly recurrence, null when not monthly-on-a-day */
    dayOfMonth: number | null;
    /** The ordinal-weekday monthly rule ("first friday of the
     *  month"); null when the rule is not in play. */
    monthWeekOrdinal: MonthWeekOrdinal | null;
    /** Times of day (24h "HH:MM") instances land at, in the order
     *  typed; empty = untimed. */
    times: string[];
    /** A range's end (24h "HH:MM"); null unless the phrase named one. */
    endTime: string | null;
    /** The phrase's "starting <date>" bound, when given. */
    startDate: string | null;
    /** The phrase's "until <date>" bound, when given. */
    endDate: string | null;
}

export interface ParsedRecurrence {
    /** Task text with the recurrence phrase stripped, trimmed (any
     *  trailing #tags re-attached, so tag extraction sees one shape). */
    cleanText: string;
    /** The matched phrase, e.g. "every day at 4:00pm" (for UI hints). */
    phrase: string;
    schedule: RecurrenceSchedule;
}

const WEEKDAY_LOOKUP: Record<string, number> = {};
WEEKDAY_NAMES.forEach((name, i) => {
    WEEKDAY_LOOKUP[name.toLowerCase()] = i;
});
WEEKDAY_ABBREVIATIONS.forEach((abbr, i) => {
    WEEKDAY_LOOKUP[abbr.toLowerCase()] = i;
});

const MONTH_LOOKUP: Record<string, number> = {};
MONTH_NAMES.forEach((name, i) => {
    MONTH_LOOKUP[name.toLowerCase()] = i + 1;
});
MONTH_ABBREVIATIONS.forEach((abbr, i) => {
    MONTH_LOOKUP[abbr.toLowerCase()] = i + 1;
});

const MAX_INTERVAL = 365;

// Full names before abbreviations so "sunday" is preferred over "sun".
const WEEKDAY_WORDS = [...WEEKDAY_NAMES, ...WEEKDAY_ABBREVIATIONS].map(w => w.toLowerCase());
const MONTH_WORDS = [...MONTH_NAMES, ...MONTH_ABBREVIATIONS].map(w => w.toLowerCase());

const ORDINAL_WORDS: Record<string, MonthWeekOrdinal> = {
    first: 'first',
    second: 'second',
    third: 'third',
    fourth: 'fourth',
    last: 'last',
};

// -- trailing tags -------------------------------------------------------

/** A trailing #tag word ("#home", "#deep-work/two"). Loop-peeled before
 *  phrase matching so tags may follow the phrase (USER-21). */
const TRAILING_TAG_RE = /\s+#[\w/-]+\s*$/;

// -- bounds: starting / until + dates ------------------------------------

const ISO_DATE_RE = /(\d{4})-(\d{2})-(\d{2})/;
const MONTH_DAY_YEAR_RE = new RegExp(
    `(${MONTH_WORDS.join('|')})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*,?\\s*((?:\\d{4})))?`,
    'i',
);

/** Parse one bound date. Returns ISO YYYY-MM-DD or null when invalid.
 *  A year-less date resolves to the nearest FUTURE occurrence of that
 *  month/day from `todayIso` (no clock, no resolution -- null). */
function parseBoundDate(raw: string, todayIso: string | undefined): string | null {
    const text = raw.trim();
    const iso = ISO_DATE_RE.exec(text);
    if (iso) {
        const y = iso[1];
        const m = iso[2];
        const d = iso[3];
        if (y === undefined || m === undefined || d === undefined) return null;
        return validIso(y, m, d) ? `${y}-${m}-${d}` : null;
    }
    const md = MONTH_DAY_YEAR_RE.exec(text);
    if (md) {
        const month = MONTH_LOOKUP[(md[1] ?? '').toLowerCase()];
        const day = Number.parseInt(md[2] ?? '', 10);
        if (month === undefined || !Number.isInteger(day) || day < 1 || day > 31) return null;
        if (md[3]) {
            const year = md[3];
            return validIso(year, String(month).padStart(2, '0'), String(day).padStart(2, '0'))
                ? `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                : null;
        }
        if (!todayIso) return null; // year-less needs a clock to resolve
        const todayYear = Number.parseInt(todayIso.slice(0, 4), 10);
        for (const year of [todayYear, todayYear + 1]) {
            const key = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            if (
                validIso(
                    String(year),
                    String(month).padStart(2, '0'),
                    String(day).padStart(2, '0'),
                ) &&
                key >= todayIso
            ) {
                return key;
            }
        }
        return null;
    }
    return null;
}

/** A real calendar date (rejects "feb 31"): Date.UTC normalizes
 *  overflow, so the parts must survive the roundtrip. */
function validIso(y: string, m: string, d: string): boolean {
    const year = Number.parseInt(y, 10);
    const month = Number.parseInt(m, 10);
    const day = Number.parseInt(d, 10);
    const check = new Date(Date.UTC(year, month - 1, day));
    return (
        check.getUTCFullYear() === year &&
        check.getUTCMonth() === month - 1 &&
        check.getUTCDate() === day
    );
}

// Tempered captures: a clause's date never runs past the next clause
// keyword ("until jan 31 starting feb 1" peels in two passes). One
// lookahead level, no nested optionals -- safe under the Bun
// backtracking rule.
const CLAUSE_WORDS = 'starting|beginning|until|through|at';
const STARTING_BOUND_RE = new RegExp(
    `\\s+(?:starting|beginning)\\s+((?:(?!\\b(?:${CLAUSE_WORDS})\\b).)+?)\\s*$`,
    'i',
);
const UNTIL_BOUND_RE = new RegExp(
    `\\s+(?:until|through)\\s+((?:(?!\\b(?:${CLAUSE_WORDS})\\b).)+?)\\s*$`,
    'i',
);

// -- trailing times: a point, a range, or a list -------------------------

/** One clock time: noon/midnight, H:MM with optional meridiem, or
 *  bare H with REQUIRED meridiem. Groups:
 *  1=whole time, 2/3/4 = H:MM + optional meridiem, 5/6 = H + meridiem. */
const TIME_AT_END_RE =
    /\s+at\s+(noon|midnight|(\d{1,2}):(\d{2})(?:\s*(am|pm))?|(\d{1,2})\s*(am|pm))\s*$/i;

/** A list of at least two times: "at 9am and 5pm", "at 9am, 4pm, and 10".
 *  1 = the whole comma/and-separated body. */
const TIME_LIST_AT_END_RE = /\s+at\s+((?:[^,;]+?)(?:\s*(?:,|and)\s*[^,;]+?)+)\s*$/i;

/** A range: "at 4 to 5pm" -- a start, "to", an end. 1 = start, 2 = end. */
const TIME_RANGE_AT_END_RE = /\s+at\s+(.+?)\s+to\s+(.+?)\s*$/i;

interface TimeTail {
    rest: string;
    times: string[];
    endTime: string | null;
}

/** Peel the trailing time clause, if any. Returns undefined when the
 *  clause is present but invalid (the caller rejects the parse). */
function parseTrailingTime(text: string): TimeTail | undefined {
    const range = TIME_RANGE_AT_END_RE.exec(text);
    if (range) {
        // A range must stand alone: "at 4 to 5pm", never inside a list.
        const start = timeFromString(range[1] ?? '', range[2] ?? '');
        const end = timeFromString(range[2] ?? '');
        if (start === undefined || end === undefined) return undefined;
        return { rest: text.slice(0, range.index), times: [start], endTime: end };
    }

    const single = TIME_AT_END_RE.exec(text);
    if (single) {
        const start = toStartTime(single);
        if (start === undefined) return undefined; // e.g. "at 13pm"
        return { rest: text.slice(0, single.index), times: [start], endTime: null };
    }

    const list = TIME_LIST_AT_END_RE.exec(text);
    if (list) {
        const items = (list[1] ?? '').split(/\s*(?:,|and)\s*/i).filter(w => w.length > 0);
        const times: string[] = [];
        for (const item of items) {
            const t = timeFromString(item);
            if (t === undefined) return undefined;
            times.push(t);
        }
        if (times.length < 2) return undefined; // a lone "at X" is not a list
        if (times.length > ROUTINE_MAX_TIMES) return undefined; // bounded
        return { rest: text.slice(0, list.index), times, endTime: null };
    }

    return { rest: text, times: [], endTime: null };
}

/** One clock time as a bare string (no "at"): resolves meridiem from
 *  the string itself, or inherits `meridiemFrom` when absent ("4" in
 *  "4 to 5pm"). Undefined when invalid. */
function timeFromString(raw: string, meridiemFrom?: string): string | undefined {
    const text = raw.trim();
    if (/^noon$/i.test(text)) return '12:00';
    if (/^midnight$/i.test(text)) return '00:00';

    const hmm = /^(\d{1,2}):(\d{2})(?:\s*(am|pm))?$/i.exec(text);
    if (hmm) {
        return resolveClock(
            Number.parseInt(hmm[1] ?? '', 10),
            Number.parseInt(hmm[2] ?? '', 10),
            (hmm[3] ?? inheritMeridiem(meridiemFrom))?.toLowerCase(),
        );
    }
    const hm = /^(\d{1,2})(?:\s*(am|pm))?$/i.exec(text);
    if (hm) {
        const meridiem = hm[2] ?? inheritMeridiem(meridiemFrom);
        if (!meridiem) return undefined; // bare hour needs a meridiem
        return resolveClock(Number.parseInt(hm[1] ?? '', 10), 0, meridiem.toLowerCase());
    }
    return undefined;
}

/** The tail's meridiem ("5pm" -> "pm"), for a bare-hour range start. */
function inheritMeridiem(from: string | undefined): string | undefined {
    if (from === undefined) return undefined;
    const m = /(am|pm)\s*$/i.exec(from);
    return m ? m[1] : undefined;
}

/** Validated clock arithmetic; undefined when out of range. */
function resolveClock(
    hours: number,
    minutes: number,
    meridiem: string | undefined,
): string | undefined {
    if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return undefined;
    if (minutes < 0 || minutes > 59) return undefined;
    if (meridiem) {
        if (hours < 1 || hours > 12) return undefined;
        let h = hours % 12;
        if (meridiem === 'pm') h += 12;
        return `${String(h).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    }
    if (hours < 0 || hours > 23) return undefined;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function toStartTime(m: RegExpExecArray): string | undefined {
    if (m[1] === 'noon') return '12:00';
    if (m[1] === 'midnight') return '00:00';
    const rawH = m[2];
    if (rawH !== undefined) {
        return resolveClock(
            Number.parseInt(rawH, 10),
            m[3] === undefined ? 0 : Number.parseInt(m[3], 10),
            m[4]?.toLowerCase(),
        );
    }
    return resolveClock(
        m[5] === undefined ? Number.NaN : Number.parseInt(m[5], 10),
        0,
        m[6]?.toLowerCase(),
    );
}

// -- frequency candidates -------------------------------------------------

/**
 * A candidate phrase pattern: matches a phrase at the very end of the
 * (stack-stripped) text. `(?:^|\\s)` keeps the phrase word-aligned; the
 * builders turn capture groups into a schedule.
 */
interface Candidate {
    re: RegExp;
    build: (m: RegExpExecArray) => RecurrenceSchedule | null;
    /** "N times a day" forms: complete only with a time list. */
    requiresTimes?: boolean;
}

const base = (): RecurrenceSchedule => ({
    frequency: 'daily',
    interval: 1,
    daysOfWeek: null,
    dayOfMonth: null,
    monthWeekOrdinal: null,
    times: [],
    endTime: null,
    startDate: null,
    endDate: null,
});

const intervalOf = (raw: string | undefined): number | null => {
    if (raw === undefined) return null;
    const n = Number.parseInt(raw, 10);
    return Number.isInteger(n) && n >= 1 && n <= MAX_INTERVAL ? n : null;
};

const dayOfMonthOf = (raw: string | undefined): number | null => {
    if (raw === undefined) return null;
    const n = Number.parseInt(raw, 10);
    return Number.isInteger(n) && n >= 1 && n <= 31 ? n : null;
};

const weekdayOf = (word: string | undefined): number | null => {
    if (word === undefined) return null;
    const index = WEEKDAY_LOOKUP[word.toLowerCase()];
    return index === undefined ? null : index;
};

const dayWords = WEEKDAY_WORDS.join('|');

/** Weekday list tail: at least two day names separated by ",", "and",
 *  "/" or "&" (single days are handled by the candidates below).
 *  1 = the whole list. */
const DAY_LIST_RE = new RegExp(
    `(?:^|\\s)(?:every\\s+)?((?:${dayWords})s?` +
        `(?:\\s*(?:,|and|/|&)\\s*(?:${dayWords})s?)+)\\s*$`,
    'i',
);

/** Parse a weekday list like "monday, wednesday and friday" into
 *  sorted unique 0-6 indices; null when any word is not a weekday. */
function weekdayListOf(raw: string): number[] | null {
    const words = raw.split(/\s*(?:,|and|\/|&)\s*/i);
    const days = new Set<number>();
    for (const word of words) {
        const day = weekdayOf(word.replace(/s$/i, ''));
        if (day === null) return null;
        days.add(day);
    }
    return [...days].sort((a, b) => a - b);
}

const CANDIDATES: Candidate[] = [
    {
        re: /(?:^|\s)(?:every )?weekdays?$/i,
        build: () => ({ ...base(), daysOfWeek: [1, 2, 3, 4, 5] }),
    },
    {
        re: /(?:^|\s)(?:every )?weekends?$/i,
        build: () => ({ ...base(), daysOfWeek: [0, 6] }),
    },
    {
        // "twice a day", "three times a day", "4 times a day", "2x daily"
        re: /(?:^|\s)(?:twice|three times|four times|five times|six times|(\d{1,2}) times|(\d{1,2})x) (?:a |per )?day(?:ly)?$/i,
        build: () => ({ ...base(), frequency: 'daily' }),
        requiresTimes: true,
    },
    {
        re: DAY_LIST_RE,
        build: m => {
            const days = weekdayListOf(m[1] ?? '');
            return days === null ? null : { ...base(), daysOfWeek: days };
        },
    },
    {
        re: /(?:^|\s)every other day$/i,
        build: () => ({ ...base(), frequency: 'daily', interval: 2 }),
    },
    {
        re: /(?:^|\s)every (\d{1,3}) days?$/i,
        build: m => {
            const interval = intervalOf(m[1]);
            return interval === null ? null : { ...base(), frequency: 'daily', interval };
        },
    },
    {
        re: /(?:^|\s)(?:every day|everyday|daily)$/i,
        build: () => ({ ...base(), frequency: 'daily' }),
    },
    {
        // "the first friday of the month", "last saturday of each month"
        re: new RegExp(
            `(?:^|\\s)(?:the )?(first|second|third|fourth|last) (${dayWords}) (?:of|in) (?:the |each |every )?month$`,
            'i',
        ),
        build: m => {
            const ordinal = ORDINAL_WORDS[(m[1] ?? '').toLowerCase()];
            const day = weekdayOf(m[2]);
            return ordinal === undefined || day === null
                ? null
                : { ...base(), frequency: 'monthly', daysOfWeek: [day], monthWeekOrdinal: ordinal };
        },
    },
    {
        re: /(?:^|\\s)(?:every )?fortnights?$/i,
        build: () => ({ ...base(), frequency: 'weekly', interval: 2 }),
    },
    {
        re: /(?:^|\s)(?:biweekly|bi-weekly|fortnightly)$/i,
        build: () => ({ ...base(), frequency: 'weekly', interval: 2 }),
    },
    {
        re: /(?:^|\s)quarterly$/i,
        build: () => ({ ...base(), frequency: 'monthly', interval: 3 }),
    },
    {
        re: new RegExp(`(?:^|\\s)every (\\d{1,3}) weeks? on (${dayWords})$`, 'i'),
        build: m => {
            const interval = intervalOf(m[1]);
            const day = weekdayOf(m[2]);
            return interval === null || day === null
                ? null
                : { ...base(), frequency: 'weekly', interval, daysOfWeek: [day] };
        },
    },
    {
        re: /(?:^|\s)every (\d{1,3}) weeks?$/i,
        build: m => {
            const interval = intervalOf(m[1]);
            return interval === null ? null : { ...base(), frequency: 'weekly', interval };
        },
    },
    {
        re: new RegExp(`(?:^|\\s)(?:every week|weekly) on (${dayWords})$`, 'i'),
        build: m => {
            const day = weekdayOf(m[1]);
            return day === null ? null : { ...base(), frequency: 'weekly', daysOfWeek: [day] };
        },
    },
    {
        re: /(?:^|\s)(?:every week|weekly)$/i,
        build: () => ({ ...base(), frequency: 'weekly' }),
    },
    {
        re: /(?:^|\s)every (?:month on the|(\d{1,3}) months? on the) (\d{1,2})(?:st|nd|rd|th)?$/i,
        build: m => {
            const dom = dayOfMonthOf(m[2]);
            if (dom === null) return null;
            if (m[1]) {
                const interval = intervalOf(m[1]);
                return interval === null
                    ? null
                    : { ...base(), frequency: 'monthly', interval, dayOfMonth: dom };
            }
            return { ...base(), frequency: 'monthly', dayOfMonth: dom };
        },
    },
    {
        re: /(?:^|\s)every (\d{1,3}) months?$/i,
        build: m => {
            const interval = intervalOf(m[1]);
            return interval === null ? null : { ...base(), frequency: 'monthly', interval };
        },
    },
    {
        re: /(?:^|\s)monthly on (?:the (\d{1,2})(?:st|nd|rd|th)?|day (\d{1,2}))$/i,
        build: m => {
            const dom = dayOfMonthOf(m[1] ?? m[2]);
            return dom === null ? null : { ...base(), frequency: 'monthly', dayOfMonth: dom };
        },
    },
    {
        re: /(?:^|\s)(?:every month|monthly)$/i,
        build: () => ({ ...base(), frequency: 'monthly' }),
    },
    {
        re: /(?:^|\s)every (\d{1,3}) years?$/i,
        build: m => {
            const interval = intervalOf(m[1]);
            return interval === null ? null : { ...base(), frequency: 'yearly', interval };
        },
    },
    {
        re: /(?:^|\s)(?:every year|yearly|annually)$/i,
        build: () => ({ ...base(), frequency: 'yearly' }),
    },
    {
        re: new RegExp(`(?:^|\\s)every (${dayWords})s?$`, 'i'),
        build: m => {
            const day = weekdayOf(m[1]);
            return day === null ? null : { ...base(), frequency: 'weekly', daysOfWeek: [day] };
        },
    },
];

/**
 * Parse a trailing recurrence phrase out of task text.
 * Returns null when the text does not end with a recognized phrase,
 * when the phrase is invalid (e.g. "on the 32nd"), when nothing would
 * remain as the routine's text, or when a year-less bound date cannot
 * resolve (no `todayIso` given).
 *
 * @param text - The raw task text
 * @param todayIso - The caller's today (YYYY-MM-DD); resolves year-less
 *   bound dates to their nearest future occurrence
 */
export function parseRecurrence(text: string, todayIso?: string): ParsedRecurrence | null {
    const trimmed = text
        .trim()
        // Strip trailing sentence punctuation before matching.
        .replace(/[.!?]+$/, '')
        .trim();
    if (!trimmed) return null;

    // Peel trailing #tags first (USER-21: tags may follow the phrase);
    // they re-attach to the clean text so both orders read the same.
    const tags: string[] = [];
    let working = trimmed;
    for (;;) {
        const m = TRAILING_TAG_RE.exec(working);
        if (!m) break;
        tags.unshift(m[0].trim());
        working = working.slice(0, m.index).trim();
    }

    // Peel the trailing stack -- times, "until", "starting" -- in any
    // order (each pass strips the clause that currently ends the text).
    let times: string[] = [];
    let endTime: string | null = null;
    let startDate: string | null = null;
    let endDate: string | null = null;
    for (;;) {
        const until = UNTIL_BOUND_RE.exec(working);
        if (until) {
            const date = parseBoundDate(until[1] ?? '', todayIso);
            if (date === null || (startDate !== null && date < startDate)) return null;
            if (endDate !== null) return null; // "until" stated twice
            endDate = date;
            working = working.slice(0, until.index).trim();
            continue;
        }
        const starting = STARTING_BOUND_RE.exec(working);
        if (starting) {
            const date = parseBoundDate(starting[1] ?? '', todayIso);
            if (date === null || (endDate !== null && date > endDate)) return null;
            if (startDate !== null) return null; // "starting" stated twice
            startDate = date;
            working = working.slice(0, starting.index).trim();
            continue;
        }
        const time = parseTrailingTime(working);
        if (time === undefined) return null; // invalid time clause
        if (time.rest !== working) {
            if (times.length > 0) return null; // a second time clause
            times = time.times;
            endTime = time.endTime;
            working = time.rest.trim();
            continue;
        }
        break; // no trailing clause left
    }

    // Match the frequency phrase against what remains.
    for (const candidate of CANDIDATES) {
        const m = candidate.re.exec(working);
        if (!m) continue;

        const schedule = candidate.build(m);
        if (!schedule) return null; // matched but invalid (bad interval/day)
        if (candidate.requiresTimes && times.length < 2) {
            return null; // "twice a day" completes only with its times
        }

        // The match includes the whitespace before the phrase; everything
        // before it is the routine's text, with any peeled tags re-attached.
        const cleanText = working
            .slice(0, m.index)
            .replace(/[,;\s]+$/, '')
            .trim();
        if (!cleanText) return null; // nothing left -- not a usable routine

        // Phrase in the original text = the matched frequency part plus
        // every peeled clause and tag (working is a prefix of trimmed,
        // so the phrase runs from the match index to the end).
        const phrase = trimmed.slice(m.index).trim();
        schedule.times = times;
        schedule.endTime = endTime;
        schedule.startDate = startDate;
        schedule.endDate = endDate;

        return { cleanText: [cleanText, ...tags].join(' ').trim(), phrase, schedule };
    }

    return null;
}
