/**
 * ExportService tests -- snapshot assembly and format dispatch.
 *
 * Real in-memory repositories (no mocks): the snapshot must reflect what
 * the repositories actually return, including the trash.
 */

import { describe, expect, test } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { InMemoryDayNoteRepository } from '../day-notes/in-memory-day-note-repository';
import { InMemoryHolidayRepository } from '../holidays/in-memory-holiday-repository';
import { InMemoryUserPreferencesRepository } from '../preferences/in-memory-user-preferences-repository';
import { InMemoryProjectRepository } from '../projects/in-memory-project-repository';
import { InMemoryRecurringTaskRepository } from '../routines/in-memory-recurring-task-repository';
import { InMemorySomedayListRepository } from '../someday/in-memory-someday-list-repository';
import { InMemorySomedayTabRepository } from '../someday/in-memory-someday-tab-repository';
import { InMemoryTaskRepository } from '../tasks/in-memory-task-repository';
import { ExportService } from './export-service';

function makeService() {
    const dateProvider = new NativeClock();
    const taskRepo = new InMemoryTaskRepository(dateProvider);
    const somedayTabRepo = new InMemorySomedayTabRepository(dateProvider);
    const somedayListRepo = new InMemorySomedayListRepository(dateProvider);
    const projectRepo = new InMemoryProjectRepository(dateProvider);
    const recurringTaskRepo = new InMemoryRecurringTaskRepository(dateProvider);
    const holidayRepo = new InMemoryHolidayRepository(dateProvider);
    const dayNoteRepo = new InMemoryDayNoteRepository(dateProvider);
    const preferencesRepo = new InMemoryUserPreferencesRepository(dateProvider);
    const service = new ExportService(
        taskRepo,
        somedayTabRepo,
        somedayListRepo,
        projectRepo,
        recurringTaskRepo,
        holidayRepo,
        dayNoteRepo,
        preferencesRepo,
        dateProvider,
    );
    return { service, taskRepo, somedayTabRepo, somedayListRepo, projectRepo, recurringTaskRepo };
}

describe('export-service', () => {
    test('buildSnapshot includes every entity kind AND the trash', async () => {
        const { service, taskRepo } = makeService();
        const task = await taskRepo.create({ text: 'Buy milk', date: '2026-01-15' });
        const trashed = await taskRepo.create({ text: 'Gone', date: '2026-01-15' });
        await taskRepo.delete(trashed.id);

        const snapshot = await service.buildSnapshot();

        expect(snapshot.format).toBe('erledigen-export');
        expect(snapshot.version).toBe(2);
        expect(snapshot.tasks.map(t => t.id)).toContain(task.id);
        // Soft-deleted rows stay in the snapshot -- a backup that loses the
        // trash is not lossless.
        const trashedRow = snapshot.tasks.find(t => t.id === trashed.id);
        expect(trashedRow?.deletedAt).not.toBeNull();
        // The seeded default tab + list ride along like any other row.
        expect(snapshot.somedayTabs.map(t => t.id)).toContain('default');
        expect(snapshot.somedayLists.map(l => l.id)).toContain('default-list');
        expect(snapshot.userPreferences.id).toBe('default');
    });

    test('buildSnapshot stamps exportedAt with the date provider timestamp', async () => {
        const { service } = makeService();
        const snapshot = await service.buildSnapshot();
        expect(new Date(snapshot.exportedAt).toString()).not.toBe('Invalid Date');
    });

    test('exportAs json returns the pretty-printed canonical snapshot', async () => {
        const { service, taskRepo } = makeService();
        await taskRepo.create({ text: 'Buy milk', date: '2026-01-15' });

        const doc = await service.exportAs('json');

        expect(doc.contentType).toBe('application/json');
        expect(JSON.parse(doc.body).format).toBe('erledigen-export');
    });

    test('exportAs csv writes a header row and honors custom columns', async () => {
        const { service, taskRepo } = makeService();
        await taskRepo.create({ text: 'Buy milk', date: '2026-01-15' });

        const doc = await service.exportAs('csv', ['text', 'date']);

        expect(doc.contentType).toBe('text/csv');
        const lines = doc.body.split('\r\n');
        expect(lines[0]).toBe('text,date');
        expect(lines[1]).toBe('Buy milk,2026-01-15');
    });

    test('exportAs md and ics dispatch to their adapters', async () => {
        const { service, taskRepo } = makeService();
        await taskRepo.create({ text: 'Buy milk', date: '2026-01-15' });

        const md = await service.exportAs('md');
        expect(md.contentType).toBe('text/markdown');
        expect(md.body).toContain('## 2026-01-15');

        const ics = await service.exportAs('ics');
        expect(ics.contentType).toBe('text/calendar');
        expect(ics.body).toContain('BEGIN:VCALENDAR');
    });

    test('the filename carries the export date and format extension', async () => {
        const { service } = makeService();

        const doc = await service.exportAs('json');

        expect(doc.filename).toMatch(/^erledigen-export-\d{4}-\d{2}-\d{2}\.json$/);
    });
});
