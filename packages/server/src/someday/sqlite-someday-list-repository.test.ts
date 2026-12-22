import { describe } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { SqliteConnection } from '../platform/db/sqlite-connection';
import { runSomedayListRepositoryContractTests } from './someday-list-repository-contract';
import { SqliteSomedayListRepository } from './sqlite-someday-list-repository';

// Fresh :memory: database per test -- full isolation, no file cleanup needed.
function makeRepo() {
    const connection = new SqliteConnection(':memory:');
    return new SqliteSomedayListRepository(connection.db, new NativeClock());
}

describe('sqlite-someday-list-repository', () => {
    runSomedayListRepositoryContractTests(makeRepo);
});
