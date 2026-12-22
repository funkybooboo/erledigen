import { describe } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { SqliteConnection } from '../platform/db/sqlite-connection';
import { SqliteUserPreferencesRepository } from './sqlite-user-preferences-repository';
import { runUserPreferencesRepositoryContractTests } from './user-preferences-repository-contract';

// Fresh :memory: database per test -- full isolation, no file cleanup needed.
function makeRepo() {
    const connection = new SqliteConnection(':memory:');
    return new SqliteUserPreferencesRepository(connection.db, new NativeClock());
}

describe('sqlite-user-preferences-repository', () => {
    runUserPreferencesRepositoryContractTests(makeRepo);
});
