import { describe } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { SqliteConnection } from '../platform/db/sqlite-connection';
import { runProjectRepositoryContractTests } from './project-repository-contract';
import { SqliteProjectRepository } from './sqlite-project-repository';

// Fresh :memory: database per test -- full isolation, no file cleanup needed.
function makeRepo() {
    const connection = new SqliteConnection(':memory:');
    return new SqliteProjectRepository(connection.db, new NativeClock());
}

describe('sqlite-project-repository', () => {
    runProjectRepositoryContractTests(makeRepo);
});
