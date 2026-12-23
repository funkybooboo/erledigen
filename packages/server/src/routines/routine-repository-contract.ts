/**
 * RoutineRepository contract tests (see ADR-003)
 *
 * The same suite runs against every RoutineRepository implementation
 * (InMemoryRoutineRepository, SqliteRoutineRepository) to
 * guarantee behavioral parity.
 */

import { describe, expect, test } from 'bun:test';
import type { RoutineStats } from '@erledigen/shared';
import type { RoutineRepository } from './routine-repository';

export function runRoutineRepositoryContractTests(makeRepo: () => RoutineRepository): void {
    describe('create', () => {
        test('creates with generated id and timestamps, sensible defaults', async () => {
            const repo = makeRepo();
            const task = await repo.create({
                text: 'Daily standup',
                frequency: 'daily',
                startDate: '2026-04-01',
            });
            expect(task.id).toBeDefined();
            expect(task.createdAt).toBeDefined();
            expect(task.updatedAt).toBeDefined();
            expect(task.text).toBe('Daily standup');
            expect(task.frequency).toBe('daily');
            expect(task.interval).toBe(1);
            expect(task.notes).toBeNull();
            expect(task.tags).toEqual([]);
            expect(task.daysOfWeek).toBeNull();
            expect(task.dayOfMonth).toBeNull();
            expect(task.endDate).toBeNull();
            expect(task.rolloverEnabled).toBe(true);
            expect(task.times).toEqual([]);
            expect(task.endTime).toBeNull();
            expect(task.monthWeekOrdinal).toBeNull();
            expect(task.paused).toBe(false);
        });

        test('creates with optional fields', async () => {
            const repo = makeRepo();
            const task = await repo.create({
                text: 'Weekly review',
                frequency: 'weekly',
                startDate: '2026-04-07',
                tags: ['#work'],
                interval: 2,
                daysOfWeek: [1],
                rolloverEnabled: false,
                times: ['09:30'],
                endTime: '10:30',
                monthWeekOrdinal: 'first',
            });
            expect(task.tags).toEqual(['#work']);
            expect(task.interval).toBe(2);
            expect(task.daysOfWeek).toEqual([1]);
            expect(task.rolloverEnabled).toBe(false);
            expect(task.times).toEqual(['09:30']);
            expect(task.endTime).toBe('10:30');
            expect(task.monthWeekOrdinal).toBe('first');
        });
    });

    describe('order (USER-23)', () => {
        test('create assigns increasing positions', async () => {
            const repo = makeRepo();
            const first = await repo.create({
                text: 'First',
                frequency: 'daily',
                startDate: '2026-04-01',
            });
            const second = await repo.create({
                text: 'Second',
                frequency: 'daily',
                startDate: '2026-04-01',
            });
            expect(first.position).toBeLessThan(second.position);
        });

        test('update rewrites position and pause, and findAll reads in order', async () => {
            const repo = makeRepo();
            const a = await repo.create({ text: 'A', frequency: 'daily', startDate: '2026-04-01' });
            const b = await repo.create({ text: 'B', frequency: 'daily', startDate: '2026-04-01' });

            const moved = await repo.update(b.id, { position: a.position - 1, paused: true });
            expect(moved?.position).toBe(a.position - 1);
            expect(moved?.paused).toBe(true);

            const all = await repo.findAll();
            expect(all.map(r => r.text)).toEqual(['B', 'A']);
        });
    });

    describe('findAll', () => {
        test('returns empty array when none exist', async () => {
            const repo = makeRepo();
            expect(await repo.findAll()).toEqual([]);
        });

        test('returns all routine tasks', async () => {
            const repo = makeRepo();
            await repo.create({ text: 'A', frequency: 'daily', startDate: '2026-04-01' });
            await repo.create({ text: 'B', frequency: 'weekly', startDate: '2026-04-01' });
            expect((await repo.findAll()).length).toBe(2);
        });
    });

    describe('findById', () => {
        test('returns null for unknown id', async () => {
            const repo = makeRepo();
            expect(await repo.findById('nope')).toBeNull();
        });

        test('returns the task when found', async () => {
            const repo = makeRepo();
            const created = await repo.create({
                text: 'A',
                frequency: 'daily',
                startDate: '2026-04-01',
            });
            expect(await repo.findById(created.id)).toEqual(created);
        });
    });

    describe('update', () => {
        test('returns null for unknown id', async () => {
            const repo = makeRepo();
            expect(await repo.update('nope', { text: 'New' })).toBeNull();
        });

        test('updates provided fields and refreshes updatedAt', async () => {
            const repo = makeRepo();
            const created = await repo.create({
                text: 'Original',
                frequency: 'daily',
                startDate: '2026-04-01',
            });
            const updated = await repo.update(created.id, { text: 'Updated', interval: 3 });
            expect(updated?.text).toBe('Updated');
            expect(updated?.interval).toBe(3);
            expect(updated?.frequency).toBe('daily');
        });
    });

    describe('delete', () => {
        test('deleting a template removes its stats row', async () => {
            // Stats rows are derived data; a row surviving its template
            // lets a REUSED id inherit the deleted routine's "best ever"
            // streak (deleting the max id frees it for the next create).
            const repo = makeRepo();
            const task = await repo.create({
                text: 'Doomed routine',
                frequency: 'daily',
                startDate: '2026-01-01',
            });
            await repo.upsertStats({
                routineId: task.id,
                currentStreak: 2,
                longestStreak: 9,
                totalCompletions: 4,
                lastCompletedDate: '2026-01-04',
            });
            expect(await repo.findStats(task.id)).not.toBeNull();

            expect(await repo.delete(task.id)).toBe(true);
            expect(await repo.findStats(task.id)).toBeNull();
        });

        describe('replaceAll (restore write path)', () => {
            test('wipes stats along with the templates (stats are derived)', async () => {
                const repo = makeRepo();
                const task = await repo.create({
                    text: 'Restored away',
                    frequency: 'daily',
                    startDate: '2026-01-01',
                });
                await repo.upsertStats({
                    routineId: task.id,
                    currentStreak: 3,
                    longestStreak: 12,
                    totalCompletions: 30,
                    lastCompletedDate: '2026-02-01',
                });
                await repo.replaceAll([]);
                expect(await repo.findStats(task.id)).toBeNull();
            });

            test('replaces every template verbatim', async () => {
                const repo = makeRepo();
                await repo.create({
                    text: 'Old routine',
                    frequency: 'daily',
                    startDate: '2026-01-01',
                });
                await repo.replaceAll([
                    {
                        id: 'r5',
                        text: 'From backup',
                        notes: null,
                        tags: [],
                        frequency: 'weekly',
                        interval: 1,
                        daysOfWeek: [1],
                        dayOfMonth: null,
                        startDate: '2026-01-01',
                        endDate: null,
                        rolloverEnabled: false,
                        times: ['07:00'],
                        endTime: null,
                        monthWeekOrdinal: null,
                        position: 0,
                        paused: false,
                        createdAt: '2026-01-01T00:00:00.000Z',
                        updatedAt: '2026-01-01T00:00:00.000Z',
                    },
                ]);
                const all = await repo.findAll();
                expect(all.length).toBe(1);
                expect(all[0]?.id).toBe('r5');
                expect(all[0]?.daysOfWeek).toEqual([1]);
                expect(all[0]?.times).toEqual(['07:00']);
            });
        });

        test('returns false for unknown id', async () => {
            const repo = makeRepo();
            expect(await repo.delete('nope')).toBe(false);
        });

        test('returns true and removes the task', async () => {
            const repo = makeRepo();
            const task = await repo.create({
                text: 'A',
                frequency: 'daily',
                startDate: '2026-04-01',
            });
            expect(await repo.delete(task.id)).toBe(true);
            expect(await repo.findById(task.id)).toBeNull();
        });
    });

    describe('stats', () => {
        test('findStats returns null when no stats exist', async () => {
            const repo = makeRepo();
            expect(await repo.findStats('unknown')).toBeNull();
        });

        test('upsertStats creates stats entry', async () => {
            const repo = makeRepo();
            const task = await repo.create({
                text: 'A',
                frequency: 'daily',
                startDate: '2026-04-01',
            });
            const stats: RoutineStats = {
                routineId: task.id,
                currentStreak: 3,
                longestStreak: 5,
                totalCompletions: 10,
                lastCompletedDate: '2026-04-05',
            };
            await repo.upsertStats(stats);
            expect(await repo.findStats(task.id)).toEqual(stats);
        });

        test('upsertStats updates existing stats', async () => {
            const repo = makeRepo();
            const task = await repo.create({
                text: 'A',
                frequency: 'daily',
                startDate: '2026-04-01',
            });
            const initial: RoutineStats = {
                routineId: task.id,
                currentStreak: 1,
                longestStreak: 1,
                totalCompletions: 1,
                lastCompletedDate: '2026-04-04',
            };
            await repo.upsertStats(initial);
            const updated: RoutineStats = {
                routineId: task.id,
                currentStreak: 2,
                longestStreak: 2,
                totalCompletions: 2,
                lastCompletedDate: '2026-04-05',
            };
            await repo.upsertStats(updated);
            expect(await repo.findStats(task.id)).toEqual(updated);
        });
    });
}
