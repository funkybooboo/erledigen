import { describe, expect, it } from 'bun:test';
import type { RecurrenceSchedule } from './parse-recurrence';
import { parseRecurrence } from './parse-recurrence';
import { canonicalSchedulePhrase } from './schedule-phrase';

/** A schedule with every field overridable. */
function schedule(overrides: Partial<RecurrenceSchedule> = {}): RecurrenceSchedule {
    return {
        frequency: 'daily',
        interval: 1,
        daysOfWeek: null,
        dayOfMonth: null,
        monthWeekOrdinal: null,
        times: [],
        endTime: null,
        startDate: null,
        endDate: null,
        ...overrides,
    };
}

/** The round-trip contract: the canonical phrase parses back to the
 *  schedule that produced it (USER-22's "never disagree", mechanical). */
function roundTrips(label: string, schedule: RecurrenceSchedule): void {
    const phrase = canonicalSchedulePhrase(schedule);
    const parsed = parseRecurrence(`test ${phrase}`, '2026-12-23');
    expect(parsed, label).not.toBeNull();
    expect(parsed?.schedule, label).toEqual(schedule);
    expect(parsed?.cleanText, label).toBe('test');
}

describe('canonicalSchedulePhrase', () => {
    it('round-trips every schedule the grammar can express', () => {
        roundTrips('daily', schedule());
        roundTrips('every other day', schedule({ interval: 2 }));
        roundTrips('every N days', schedule({ interval: 3 }));
        roundTrips('weekdays', schedule({ daysOfWeek: [1, 2, 3, 4, 5] }));
        roundTrips('weekends', schedule({ daysOfWeek: [0, 6] }));
        roundTrips('day list', schedule({ daysOfWeek: [1, 3] }));

        roundTrips('weekly', schedule({ frequency: 'weekly' }));
        roundTrips('weekly one day', schedule({ frequency: 'weekly', daysOfWeek: [5] }));
        roundTrips(
            'biweekly one day',
            schedule({ frequency: 'weekly', interval: 2, daysOfWeek: [5] }),
        );
        roundTrips('every 3 weeks', schedule({ frequency: 'weekly', interval: 3 }));

        roundTrips('monthly', schedule({ frequency: 'monthly' }));
        roundTrips('monthly on day', schedule({ frequency: 'monthly', dayOfMonth: 15 }));
        roundTrips(
            'every 2 months on day',
            schedule({ frequency: 'monthly', interval: 2, dayOfMonth: 15 }),
        );
        roundTrips(
            'first friday',
            schedule({ frequency: 'monthly', daysOfWeek: [5], monthWeekOrdinal: 'first' }),
        );
        roundTrips(
            'last saturday',
            schedule({ frequency: 'monthly', daysOfWeek: [6], monthWeekOrdinal: 'last' }),
        );
        roundTrips('quarterly', schedule({ frequency: 'monthly', interval: 3 }));

        roundTrips('yearly', schedule({ frequency: 'yearly' }));
        roundTrips('every N years', schedule({ frequency: 'yearly', interval: 4 }));

        roundTrips('single time', schedule({ times: ['16:00'] }));
        roundTrips('time list', schedule({ times: ['09:00', '21:00'] }));
        roundTrips('range', schedule({ times: ['16:00'], endTime: '17:00' }));
        roundTrips(
            'bounds',
            schedule({
                frequency: 'weekly',
                daysOfWeek: [1],
                startDate: '2027-01-04',
                endDate: '2027-03-31',
            }),
        );
        roundTrips(
            'the full grammar',
            schedule({
                frequency: 'monthly',
                daysOfWeek: [5],
                monthWeekOrdinal: 'first',
                times: ['09:00'],
                startDate: '2027-01-01',
                endDate: '2027-12-31',
            }),
        );
    });

    it('renders the expected words for the headline cases', () => {
        expect(canonicalSchedulePhrase(schedule())).toBe('every day');
        expect(canonicalSchedulePhrase(schedule({ frequency: 'weekly', daysOfWeek: [5] }))).toBe(
            'every Fri',
        );
        expect(
            canonicalSchedulePhrase(
                schedule({ frequency: 'monthly', daysOfWeek: [5], monthWeekOrdinal: 'first' }),
            ),
        ).toBe('the first Fri of the month');
        expect(canonicalSchedulePhrase(schedule({ times: ['09:00', '21:00'] }))).toBe(
            'every day at 09:00 and 21:00',
        );
    });
});
