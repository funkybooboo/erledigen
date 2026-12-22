import { describe, expect, test } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { InMemoryRoutineRepository } from './in-memory-routine-repository';
import { runRoutineRepositoryContractTests } from './routine-repository-contract';

function makeRepo() {
    return new InMemoryRoutineRepository(new NativeClock());
}

describe('in-memory-routine-repository', () => {
    runRoutineRepositoryContractTests(makeRepo);

    // Implementation-specific: deleteAll is a test utility not part of the
    // RoutineRepository contract.
    describe('deleteAll', () => {
        test('clears both tasks and stats', async () => {
            const repo = makeRepo();
            const task = await repo.create({
                text: 'A',
                frequency: 'daily',
                startDate: '2026-04-01',
            });
            await repo.upsertStats({
                routineId: task.id,
                currentStreak: 1,
                longestStreak: 1,
                totalCompletions: 1,
                lastCompletedDate: null,
            });
            await repo.deleteAll();
            expect(await repo.findAll()).toEqual([]);
            expect(await repo.findStats(task.id)).toBeNull();
        });
    });
});
