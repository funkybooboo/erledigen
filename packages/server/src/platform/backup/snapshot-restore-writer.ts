/**
 * SnapshotRestoreWriter port (ADR-009): the all-tables destructive
 * restore write. Kept separate from the repository interfaces because
 * ATOMICITY ACROSS TABLES is storage-specific:
 *
 * - SQLite: every replaceAll must happen inside ONE transaction. An
 *   async facade cannot do this (a rejected promise escapes the
 *   transaction callback, which then commits the partial writes) -- the
 *   SQLite implementation composes the repositories' synchronous
 *   replaceAllSync/restoreSync cores inside a single transaction.
 * - In-memory: sequential writes (all synchronous under the async
 *   facade; there is no cross-table durability to protect).
 */

import type { ExportSnapshot } from '@erledigen/shared';
import type { DayNoteRepository } from './../../day-notes/day-note-repository';
import type { SqliteDayNoteRepository } from './../../day-notes/sqlite-day-note-repository';
import type { HolidayRepository } from './../../holidays/holiday-repository';
import type { SqliteHolidayRepository } from './../../holidays/sqlite-holiday-repository';
import type { SqliteUserPreferencesRepository } from './../../preferences/sqlite-user-preferences-repository';
import type { UserPreferencesRepository } from './../../preferences/user-preferences-repository';
import type { ProjectRepository } from './../../projects/project-repository';
import type { SqliteProjectRepository } from './../../projects/sqlite-project-repository';
import type { RecurringTaskRepository } from './../../routines/recurring-task-repository';
import type { SqliteRecurringTaskRepository } from './../../routines/sqlite-recurring-task-repository';
import type { SomedayListRepository } from './../../someday/someday-list-repository';
import type { SomedayTabRepository } from './../../someday/someday-tab-repository';
import type { SqliteSomedayListRepository } from './../../someday/sqlite-someday-list-repository';
import type { SqliteSomedayTabRepository } from './../../someday/sqlite-someday-tab-repository';
import type { SqliteTaskRepository } from './../../tasks/sqlite-task-repository';
import type { TaskRepository } from './../../tasks/task-repository';
import type { SqliteConnection } from '../db/sqlite-connection';

export interface SnapshotRestoreWriter {
    /** Replace EVERY application table with the snapshot, verbatim
     *  (ids, timestamps, trash, preferences). Throws (rolling every
     *  table back) when any write fails. */
    writeAll(snapshot: ExportSnapshot): Promise<void>;
}

/** In-memory wiring: sequential replaceAll calls against the live
 *  repositories (in-memory repos are STATEFUL -- the writer must target
 *  the app's actual instances, not fresh ones). */
export class InMemorySnapshotRestoreWriter implements SnapshotRestoreWriter {
    constructor(
        private readonly taskRepo: TaskRepository,
        private readonly tabRepo: SomedayTabRepository,
        private readonly listRepo: SomedayListRepository,
        private readonly projectRepo: ProjectRepository,
        private readonly recurringRepo: RecurringTaskRepository,
        private readonly holidayRepo: HolidayRepository,
        private readonly dayNoteRepo: DayNoteRepository,
        private readonly prefsRepo: UserPreferencesRepository,
    ) {}

    async writeAll(snapshot: ExportSnapshot): Promise<void> {
        await this.taskRepo.replaceAll(snapshot.tasks);
        await this.tabRepo.replaceAll(snapshot.somedayTabs);
        await this.listRepo.replaceAll(snapshot.somedayLists);
        await this.projectRepo.replaceAll(snapshot.projects);
        await this.recurringRepo.replaceAll(snapshot.recurringTasks);
        await this.holidayRepo.replaceAll(snapshot.holidays);
        await this.dayNoteRepo.replaceAll(snapshot.dayNotes);
        await this.prefsRepo.restore(snapshot.userPreferences);
    }
}

/** SQLite wiring: one transaction around every table (see the port's
 *  doc comment for why the synchronous cores are required here). */
export class SqliteSnapshotRestoreWriter implements SnapshotRestoreWriter {
    constructor(
        private readonly connection: SqliteConnection,
        private readonly taskRepo: SqliteTaskRepository,
        private readonly tabRepo: SqliteSomedayTabRepository,
        private readonly listRepo: SqliteSomedayListRepository,
        private readonly projectRepo: SqliteProjectRepository,
        private readonly recurringRepo: SqliteRecurringTaskRepository,
        private readonly holidayRepo: SqliteHolidayRepository,
        private readonly dayNoteRepo: SqliteDayNoteRepository,
        private readonly prefsRepo: SqliteUserPreferencesRepository,
    ) {}

    async writeAll(snapshot: ExportSnapshot): Promise<void> {
        // Sync cores + a sync transaction callback: any throw rolls
        // every table back. The repos' own transactions nest as
        // savepoints (bun:sqlite supports nested transactions).
        this.connection.transaction(() => {
            this.taskRepo.replaceAllSync(snapshot.tasks);
            this.tabRepo.replaceAllSync(snapshot.somedayTabs);
            this.listRepo.replaceAllSync(snapshot.somedayLists);
            this.projectRepo.replaceAllSync(snapshot.projects);
            this.recurringRepo.replaceAllSync(snapshot.recurringTasks);
            this.holidayRepo.replaceAllSync(snapshot.holidays);
            this.dayNoteRepo.replaceAllSync(snapshot.dayNotes);
            this.prefsRepo.restoreSync(snapshot.userPreferences);
        });
        return Promise.resolve();
    }
}
