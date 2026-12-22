/**
 * The canonical schedule phrase (USER-22)
 *
 * Renders a schedule as the ONE phrase the parser reads back to the
 * same schedule -- the text the blend form rewrites into. This is not
 * the display sentence (that is describeRecurrence, locale-aware,
 * human-voiced); this is the machine-facing round trip, English, 24h
 * times, ISO dates.
 *
 * The contract is the round-trip property, unit-pinned in
 * schedule-phrase.test.ts: for every schedule the grammar can express,
 *   parseRecurrence(canonicalSchedulePhrase(s)) === s.
 */

import { WEEKDAY_ABBREVIATIONS } from '../dates/calendar-names';
import type { MonthWeekOrdinal } from '../types/routine';
import type { RecurrenceSchedule } from './parse-recurrence';

/** "16:00" -- the clock stays 24h; no meridiem ambiguity ever. */
function hhmm(time: string): string {
    return time;
}

/** The weekday list, abbreviation form, typed order. */
function dayList(days: number[]): string {
    return days
        .map(d => WEEKDAY_ABBREVIATIONS[d] ?? '')
        .filter(Boolean)
        .join(' and ');
}

const ORDINAL_WORDS: Record<MonthWeekOrdinal, string> = {
    first: 'first',
    second: 'second',
    third: 'third',
    fourth: 'fourth',
    last: 'last',
};

/**
 * The canonical phrase for a schedule the grammar can express.
 * Schedules outside the grammar (e.g. a daily interval WITH weekday
 * chips) render their closest base phrase -- the display hint still
 * tells the truth; the parser never lies about what it kept.
 */
export function canonicalSchedulePhrase(schedule: RecurrenceSchedule): string {
    const parts: string[] = [];

    const days = schedule.daysOfWeek ?? [];
    const hasDays = days.length > 0;

    switch (schedule.frequency) {
        case 'daily': {
            if (!hasDays) {
                parts.push(
                    schedule.interval === 1
                        ? 'every day'
                        : schedule.interval === 2
                          ? 'every other day'
                          : `every ${schedule.interval} days`,
                );
            } else if (days.length === 5 && days.join() === '1,2,3,4,5') {
                parts.push('weekdays');
            } else if (days.length === 2 && days.join() === '0,6') {
                parts.push('weekends');
            } else if (schedule.interval === 1) {
                parts.push(`every ${dayList(days)}`);
            } else {
                parts.push(`every ${schedule.interval} days`);
            }
            break;
        }
        case 'weekly': {
            if (hasDays && days.length === 1) {
                parts.push(
                    schedule.interval === 1
                        ? `every ${WEEKDAY_ABBREVIATIONS[days[0] ?? 0] ?? ''}`
                        : `every ${schedule.interval} weeks on ${WEEKDAY_ABBREVIATIONS[days[0] ?? 0] ?? ''}`,
                );
            } else if (hasDays) {
                parts.push(
                    schedule.interval === 1
                        ? `every ${dayList(days)}`
                        : `every ${schedule.interval} weeks`,
                );
            } else {
                parts.push(
                    schedule.interval === 1 ? 'every week' : `every ${schedule.interval} weeks`,
                );
            }
            break;
        }
        case 'monthly': {
            const ordinal = schedule.monthWeekOrdinal;
            if (ordinal !== null && hasDays && days.length === 1) {
                parts.push(
                    `the ${ORDINAL_WORDS[ordinal]} ${WEEKDAY_ABBREVIATIONS[days[0] ?? 0] ?? ''} of the month`,
                );
            } else if (schedule.dayOfMonth !== null) {
                parts.push(
                    schedule.interval === 1
                        ? `monthly on the ${schedule.dayOfMonth}`
                        : `every ${schedule.interval} months on the ${schedule.dayOfMonth}`,
                );
            } else {
                parts.push(
                    schedule.interval === 1 ? 'monthly' : `every ${schedule.interval} months`,
                );
            }
            break;
        }
        case 'yearly': {
            parts.push(schedule.interval === 1 ? 'every year' : `every ${schedule.interval} years`);
            break;
        }
    }

    if (schedule.times.length === 1 && schedule.endTime !== null) {
        parts.push(`at ${hhmm(schedule.times[0] ?? '')} to ${hhmm(schedule.endTime)}`);
    } else if (schedule.times.length === 1) {
        parts.push(`at ${hhmm(schedule.times[0] ?? '')}`);
    } else if (schedule.times.length > 1) {
        parts.push(`at ${schedule.times.map(hhmm).join(' and ')}`);
    }

    if (schedule.startDate !== null) parts.push(`starting ${schedule.startDate}`);
    if (schedule.endDate !== null) parts.push(`until ${schedule.endDate}`);

    return parts.join(' ');
}
