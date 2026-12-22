import { describe } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { SqliteConnection } from '../platform/db/sqlite-connection';
import { runRoutineRepositoryContractTests } from './routine-repository-contract';
import { SqliteRoutineRepository } from './sqlite-routine-repository';

// Fresh :memory: database per test -- full isolation, no file cleanup needed.
function makeRepo() {
    const connection = new SqliteConnection(':memory:');
    return new SqliteRoutineRepository(connection.db, new NativeClock());
}

describe('sqlite-routine-repository', () => {
    runRoutineRepositoryContractTests(makeRepo);
});
