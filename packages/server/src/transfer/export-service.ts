/**
 * ExportService -- assembles the export snapshot from the repositories
 * and dispatches it to the format adapter (see ADR-008).
 *
 * The JSON export is the canonical, lossless backup: the snapshot
 * includes soft-deleted tasks. CSV, Markdown, and iCal are views of the
 * ACTIVE task list.
 */

import {
    type Clock,
    CsvExporter,
    type ExportFormat,
    type ExportSnapshot,
    IcalExporter,
    JsonExporter,
    MarkdownExporter,
} from '@erledigen/shared';
import type { DayNoteRepository } from '../day-notes/day-note-repository';
import type { HolidayRepository } from '../holidays/holiday-repository';
import type { UserPreferencesRepository } from '../preferences/user-preferences-repository';
import type { ProjectRepository } from '../projects/project-repository';
import type { RecurringTaskRepository } from '../routines/recurring-task-repository';
import type { SomedayListRepository } from '../someday/someday-list-repository';
import type { SomedayTabRepository } from '../someday/someday-tab-repository';
import type { TaskRepository } from '../tasks/task-repository';

/** A serialized export document ready for an HTTP response. */
interface ExportDocument {
    /** Serialized document body. */
    body: string;
    /** Media type for the Content-Type header. */
    contentType: string;
    /** Suggested filename for the Content-Disposition header. */
    filename: string;
}

export class ExportService {
    constructor(
        private readonly taskRepo: TaskRepository,
        private readonly somedayTabRepo: SomedayTabRepository,
        private readonly somedayListRepo: SomedayListRepository,
        private readonly projectRepo: ProjectRepository,
        private readonly recurringTaskRepo: RecurringTaskRepository,
        private readonly holidayRepo: HolidayRepository,
        private readonly dayNoteRepo: DayNoteRepository,
        private readonly preferencesRepo: UserPreferencesRepository,
        private readonly dateProvider: Clock,
    ) {}

    /** Assemble the canonical snapshot: every entity, trash included. */
    async buildSnapshot(): Promise<ExportSnapshot> {
        const [
            active,
            deleted,
            somedayTabs,
            somedayLists,
            projects,
            recurringTasks,
            holidays,
            dayNotes,
            userPreferences,
        ] = await Promise.all([
            this.taskRepo.findAll(),
            this.taskRepo.findDeleted(),
            this.somedayTabRepo.findAll(),
            this.somedayListRepo.findAll(),
            this.projectRepo.findAll(),
            this.recurringTaskRepo.findAll(),
            this.holidayRepo.findAll(),
            this.dayNoteRepo.findAll(),
            this.preferencesRepo.get(),
        ]);
        return {
            format: 'erledigen-export',
            version: 2,
            exportedAt: this.dateProvider.timestamp(),
            tasks: [...active, ...deleted],
            somedayTabs,
            somedayLists,
            projects,
            recurringTasks,
            holidays,
            dayNotes,
            userPreferences,
        };
    }

    /**
     * Export as `format`. `csvColumns` selects a CSV column subset and is
     * ignored by the other formats (validated upstream by the route's
     * Zod query schema).
     */
    async exportAs(format: ExportFormat, csvColumns?: readonly string[]): Promise<ExportDocument> {
        const snapshot = await this.buildSnapshot();
        const adapter =
            format === 'json'
                ? new JsonExporter()
                : format === 'csv'
                  ? new CsvExporter(csvColumns)
                  : format === 'md'
                    ? new MarkdownExporter()
                    : new IcalExporter();
        return {
            body: adapter.export(snapshot),
            contentType: adapter.contentType,
            filename: `erledigen-export-${this.dateProvider.today()}.${adapter.extension}`,
        };
    }
}
