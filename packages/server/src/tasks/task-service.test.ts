import { describe, expect, it } from 'bun:test';
import { ConsoleLogger, LogLevel, NativeClock } from '@erledigen/shared';
import { InMemoryUserPreferencesRepository } from '../preferences/in-memory-user-preferences-repository';
import { InMemoryRoutineRepository } from '../routines/in-memory-routine-repository';
import { RoutineService } from '../routines/routine-service';
import { InMemoryTaskRepository } from '../tasks/in-memory-task-repository';
import { TaskService } from './task-service';

function makeService() {
    const clock = new NativeClock();
    const taskRepo = new InMemoryTaskRepository(clock);
    const prefsRepo = new InMemoryUserPreferencesRepository(clock);
    const routineService = new RoutineService(
        new InMemoryRoutineRepository(clock),
        taskRepo,
        clock,
    );
    const logger = new ConsoleLogger(LogLevel.ERROR); // stats refresh failures warn -- never expected here
    return {
        taskRepo,
        prefsRepo,
        service: new TaskService(taskRepo, prefsRepo, routineService, logger),
    };
}

describe('arrival placement (USER-26, ADR-013)', () => {
    it('a timed arrival slots by time among the day timed positioned rows', async () => {
        const { taskRepo, service } = makeService();
        const date = '2026-09-05';
        // A positioned day: untimed row 0, a 09:00 row 1, a 17:00 row 2.
        await service.createTask({ text: 'untimed', date, position: 0 });
        await service.createTask({ text: 'morning', date, position: 1, startTime: '09:00' });
        await service.createTask({ text: 'evening', date, position: 2, startTime: '17:00' });

        // A 12:00 arrival slots between the two timed rows.
        const arrival = await service.createTask({ text: 'noon', date, startTime: '12:00' });
        expect(arrival.position).toBe(2);

        // Existing rows kept their displayed order (dense indices only).
        const day = await taskRepo.find({ date });
        const order = day
            .sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity))
            .map(t => t.text);
        expect(order).toEqual(['untimed', 'morning', 'noon', 'evening']);
    });

    it('an untimed arrival sinks: position stays null', async () => {
        const { service } = makeService();
        const date = '2026-09-05';
        await service.createTask({ text: 'placed', date, position: 0 });

        const arrival = await service.createTask({ text: 'sinker', date });
        expect(arrival.position).toBeNull();
    });

    it('a timed arrival on an empty day sinks (nothing to slot among)', async () => {
        const { service } = makeService();
        const arrival = await service.createTask({
            text: 'lone',
            date: '2026-09-05',
            startTime: '09:00',
        });
        expect(arrival.position).toBeNull();
    });

    it('existing rows never move: a late timed arrival renumbers, order intact', async () => {
        const { taskRepo, service } = makeService();
        const date = '2026-09-05';
        const a = await service.createTask({ text: 'a', date, position: 0, startTime: '08:00' });
        const b = await service.createTask({ text: 'b', date, position: 1, startTime: '10:00' });
        const c = await service.createTask({ text: 'c', date, position: 2, startTime: '16:00' });

        // 12:00 lands between b and c; a and b keep their places.
        await service.createTask({ text: 'mid', date, startTime: '12:00' });
        const day = await taskRepo.find({ date });
        const byId = new Map(day.map(t => [t.id, t]));
        expect(byId.get(a.id)?.position).toBe(0);
        expect(byId.get(b.id)?.position).toBe(1);
        expect(byId.get(c.id)?.position).toBe(3);
    });
});

describe('the section add (USER-27)', () => {
    it('afterTaskId lands the arrival directly after the anchor', async () => {
        const { taskRepo, service } = makeService();
        const date = '2026-09-05';
        const header = await service.createTask({ text: '# Morning', date, position: 0 });
        const later = await service.createTask({ text: 'existing', date, position: 1 });

        const arrival = await service.createTask({
            text: 'coffee',
            date,
            afterTaskId: header.id,
        });
        expect(arrival.position).toBe(1);

        // Existing rows kept their displayed order; the arrival sits
        // between the header and what followed it.
        const day = await taskRepo.find({ date });
        const order = day
            .sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity))
            .map(t => t.text);
        expect(order).toEqual(['# Morning', 'coffee', 'existing']);
        const byId = new Map(day.map(t => [t.id, t]));
        expect(byId.get(later.id)?.position).toBe(2);
    });

    it('an unknown anchor sinks the arrival instead of failing it', async () => {
        const { service } = makeService();
        const arrival = await service.createTask({
            text: 'orphan add',
            date: '2026-09-05',
            afterTaskId: 'does-not-exist',
        });
        expect(arrival.position).toBeNull();
    });
});

describe('routine-order arrivals (USER-26)', () => {
    it('generate-all lands same-day instances in card order', async () => {
        const { taskRepo } = makeService();
        const clock = new NativeClock();
        const routineRepo = new InMemoryRoutineRepository(clock);
        const routineService = new RoutineService(routineRepo, taskRepo, clock);

        // Two routines; the SECOND card is the one that should land first.
        const later = await routineRepo.create({
            text: 'Later card',
            frequency: 'daily',
            startDate: '2026-09-05',
        });
        const earlier = await routineRepo.create({
            text: 'Earlier card',
            frequency: 'daily',
            startDate: '2026-09-05',
        });
        await routineRepo.update(later.id, { position: 2 });
        await routineRepo.update(earlier.id, { position: 1 });

        await routineService.generateAllInstances('2026-09-05', '2026-09-05');
        const day = await taskRepo.find({ date: '2026-09-05' });
        expect(day).toHaveLength(2);
        // Both sink (position null = the bottom), and among themselves
        // the arrival order follows the card order.
        expect(day[0]?.text).toBe('Earlier card');
        expect(day[1]?.text).toBe('Later card');
    });
});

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
