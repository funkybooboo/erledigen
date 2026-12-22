import { describe, expect, it } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { InMemoryUserPreferencesRepository } from '../preferences/in-memory-user-preferences-repository';
import { InMemoryTaskRepository } from '../tasks/in-memory-task-repository';
import { TaskService } from './task-service';

function makeService() {
    const dateProvider = new NativeClock();
    const taskRepo = new InMemoryTaskRepository(dateProvider);
    const prefsRepo = new InMemoryUserPreferencesRepository(dateProvider);
    return { taskRepo, prefsRepo, service: new TaskService(taskRepo, prefsRepo) };
}

describe('TaskService.createTask', () => {
    it('defaults rolloverEnabled from the app-wide preference', async () => {
        const { taskRepo, service } = makeService();
        // Default preferences have rolloverEnabled: true.
        const task = await service.createTask({ text: 'Buy milk', date: '2026-09-05' });
        expect(task.rolloverEnabled).toBe(true);

        const persisted = await taskRepo.findById(task.id);
        expect(persisted?.rolloverEnabled).toBe(true);
    });

    it('follows the app-wide preference when the user turns rollover off', async () => {
        const { prefsRepo, service } = makeService();
        await prefsRepo.update({ rolloverEnabled: false });

        const task = await service.createTask({ text: 'Buy milk', date: '2026-09-05' });

        expect(task.rolloverEnabled).toBe(false);
    });

    it('keeps an explicit per-task override over the preference default', async () => {
        const { service } = makeService();
        const optingOut = await service.createTask({
            text: 'Do not roll me',
            date: '2026-09-05',
            rolloverEnabled: false,
        });

        expect(optingOut.rolloverEnabled).toBe(false);
    });
});
