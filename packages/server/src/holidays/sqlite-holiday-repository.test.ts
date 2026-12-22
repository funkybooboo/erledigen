import { describe } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { SqliteConnection } from '../platform/db/sqlite-connection';
import { runHolidayRepositoryContractTests } from './holiday-repository-contract';
import { SqliteHolidayRepository } from './sqlite-holiday-repository';

// Fresh :memory: database per test -- full isolation, no file cleanup needed.
function makeRepo() {
    const connection = new SqliteConnection(':memory:');
    return new SqliteHolidayRepository(connection.db, new NativeClock());
}

describe('sqlite-holiday-repository', () => {
    runHolidayRepositoryContractTests(makeRepo);
});
