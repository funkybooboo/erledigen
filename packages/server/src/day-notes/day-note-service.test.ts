import { describe, expect, test } from 'bun:test';
import type { DayNote } from '@erledigen/shared';

import type { DayNoteRepository } from './day-note-repository';
import { DayNoteService } from './day-note-service';

/** The delegation pin (ADR-029/DEV-14): day notes carry no rules
 *  today, so the suite pins the seam -- every route-facing method
 *  reaches the repo with its arguments and returns the repo's
 *  answer. When real rules land here, the tests grow with them. */
describe('DayNoteService (thin by design: delegation pinned)', () => {
    const note: DayNote = {
        id: 'n1',
        date: '2026-12-23',
        notes: 'hello',
        createdAt: 'now',
        updatedAt: 'now',
    };

    function makeRepo() {
        const calls: string[] = [];
        const repo: DayNoteRepository & { calls: string[] } = {
            calls,
            findAll: async () => {
                calls.push('findAll');
                return [note];
            },
            findByDate: async (date: string) => {
                calls.push(`findByDate:${date}`);
                return date === note.date ? note : null;
            },
            upsert: async (date: string, input: { notes: string }) => {
                calls.push(`upsert:${date}:${input.notes}`);
                return { dayNote: { ...note, notes: input.notes }, created: date !== note.date };
            },
            delete: async (date: string) => {
                calls.push(`delete:${date}`);
                return date === note.date;
            },
            replaceAll: async () => {
                calls.push('replaceAll');
            },
        };
        return repo;
    }

    test('every method reaches the repository exactly once, verbatim', async () => {
        const repo = makeRepo();
        const service = new DayNoteService(repo);

        expect(await service.listAll()).toEqual([note]);
        expect(await service.getByDate('2026-12-23')).toBe(note);
        expect(await service.getByDate('2026-01-01')).toBeNull();
        expect(await service.upsert('2026-12-23', { notes: 'hello' })).toEqual({
            dayNote: note,
            created: false,
        });
        expect(await service.delete('2026-12-23')).toBe(true);
        expect(repo.calls).toEqual([
            'findAll',
            'findByDate:2026-12-23',
            'findByDate:2026-01-01',
            'upsert:2026-12-23:hello',
            'delete:2026-12-23',
        ]);
    });
});
