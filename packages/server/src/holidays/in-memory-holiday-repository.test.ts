import { describe } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { runHolidayRepositoryContractTests } from './holiday-repository-contract';
import { InMemoryHolidayRepository } from './in-memory-holiday-repository';

function makeRepo() {
    return new InMemoryHolidayRepository(new NativeClock());
}

describe('in-memory-holiday-repository', () => {
    runHolidayRepositoryContractTests(makeRepo);
});
