import { describe } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { InMemorySomedayListRepository } from './in-memory-someday-list-repository';
import { runSomedayListRepositoryContractTests } from './someday-list-repository-contract';

describe('in-memory-someday-list-repository', () => {
    runSomedayListRepositoryContractTests(
        () => new InMemorySomedayListRepository(new NativeClock()),
    );
});
