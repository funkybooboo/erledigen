import { describe } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { InMemorySomedayTabRepository } from './in-memory-someday-tab-repository';
import { runSomedayTabRepositoryContractTests } from './someday-tab-repository-contract';

describe('in-memory-someday-tab-repository', () => {
    runSomedayTabRepositoryContractTests(() => new InMemorySomedayTabRepository(new NativeClock()));
});
