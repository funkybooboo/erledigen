/**
 * Day-note application service.
 *
 * Thin by design: day notes are one note per date with no cross-domain
 * rules, so the service exists for the uniform layering rule (ADR-029)
 * -- routes never touch repositories; every domain has exactly one
 * service the routes speak to. New day-note logic lands here, not in
 * the route file.
 */

import type { DayNote } from '@erledigen/shared';
import type { DayNoteRepository } from './day-note-repository';

export class DayNoteService {
    constructor(private readonly repo: DayNoteRepository) {}

    async listAll(): Promise<DayNote[]> {
        return this.repo.findAll();
    }

    async getByDate(date: string): Promise<DayNote | null> {
        return this.repo.findByDate(date);
    }

    async upsert(
        date: string,
        input: { notes: string },
    ): Promise<{ dayNote: DayNote; created: boolean }> {
        return this.repo.upsert(date, input);
    }

    async delete(date: string): Promise<boolean> {
        return this.repo.delete(date);
    }
}
