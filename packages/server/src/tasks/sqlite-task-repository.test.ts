import { describe } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { SqliteConnection } from '../platform/db/sqlite-connection';
import { SqliteTaskRepository } from './sqlite-task-repository';
import { runTaskRepositoryContractTests } from './task-repository-contract';

// Fresh :memory: database per test -- full isolation, no file cleanup needed.
function makeRepo() {
    const connection = new SqliteConnection(':memory:');
    return new SqliteTaskRepository(connection.db, new NativeClock());
}

describe('sqlite-task-repository', () => {
    runTaskRepositoryContractTests(makeRepo);
});
