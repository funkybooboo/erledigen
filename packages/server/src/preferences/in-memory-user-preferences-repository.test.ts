import { describe } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { InMemoryUserPreferencesRepository } from './in-memory-user-preferences-repository';
import { runUserPreferencesRepositoryContractTests } from './user-preferences-repository-contract';

function makeRepo() {
    return new InMemoryUserPreferencesRepository(new NativeClock());
}

describe('in-memory-user-preferences-repository', () => {
    runUserPreferencesRepositoryContractTests(makeRepo);
});
