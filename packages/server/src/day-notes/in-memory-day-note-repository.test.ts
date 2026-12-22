import { describe } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { runDayNoteRepositoryContractTests } from './day-note-repository-contract';
import { InMemoryDayNoteRepository } from './in-memory-day-note-repository';

function makeRepo() {
    return new InMemoryDayNoteRepository(new NativeClock());
}

describe('in-memory-day-note-repository', () => {
    runDayNoteRepositoryContractTests(makeRepo);
});
