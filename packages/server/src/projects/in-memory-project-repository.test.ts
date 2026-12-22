import { describe, expect, test } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { InMemoryProjectRepository } from './in-memory-project-repository';
import { runProjectRepositoryContractTests } from './project-repository-contract';

function makeRepo() {
    return new InMemoryProjectRepository(new NativeClock());
}

describe('in-memory-project-repository', () => {
    runProjectRepositoryContractTests(makeRepo);

    // Implementation-specific: deleteAll is a test utility not part of the
    // ProjectRepository contract.
    describe('deleteAll', () => {
        test('empties the store', async () => {
            const repo = makeRepo();
            await repo.create({ name: 'A' });
            await repo.create({ name: 'B' });
            await repo.deleteAll();
            expect(await repo.findAll()).toEqual([]);
        });
    });
});
