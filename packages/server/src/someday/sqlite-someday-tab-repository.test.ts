import { describe } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { SqliteConnection } from '../platform/db/sqlite-connection';
import { runSomedayTabRepositoryContractTests } from './someday-tab-repository-contract';
import { SqliteSomedayTabRepository } from './sqlite-someday-tab-repository';

// Fresh :memory: database per test -- full isolation, no file cleanup needed.
function makeRepo() {
    const connection = new SqliteConnection(':memory:');
    return new SqliteSomedayTabRepository(connection.db, new NativeClock());
}

describe('sqlite-someday-tab-repository', () => {
    runSomedayTabRepositoryContractTests(makeRepo);
});
