import { describe } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { SqliteConnection } from '../platform/db/sqlite-connection';
import { runDayNoteRepositoryContractTests } from './day-note-repository-contract';
import { SqliteDayNoteRepository } from './sqlite-day-note-repository';

// Fresh :memory: database per test -- full isolation, no file cleanup needed.
function makeRepo() {
    const connection = new SqliteConnection(':memory:');
    return new SqliteDayNoteRepository(connection.db, new NativeClock());
}

describe('sqlite-day-note-repository', () => {
    runDayNoteRepositoryContractTests(makeRepo);
});
