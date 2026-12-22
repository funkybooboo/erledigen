import { describe } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { SqliteConnection } from '../platform/db/sqlite-connection';
import { runRecurringTaskRepositoryContractTests } from './recurring-task-repository-contract';
import { SqliteRecurringTaskRepository } from './sqlite-recurring-task-repository';

// Fresh :memory: database per test -- full isolation, no file cleanup needed.
function makeRepo() {
    const connection = new SqliteConnection(':memory:');
    return new SqliteRecurringTaskRepository(connection.db, new NativeClock());
}

describe('sqlite-recurring-task-repository', () => {
    runRecurringTaskRepositoryContractTests(makeRepo);
});
