import { describe, expect, test } from 'bun:test';
import type { SomedayList } from '@erledigen/shared';

import type { SomedayListRepository } from './someday-list-repository';
import { SomedayListService } from './someday-list-service';

/** The delegation pin (ADR-029/DEV-14): lists carry no rules today;
 *  the suite pins the seam. Real list rules grow here. */
describe('SomedayListService (thin by design: delegation pinned)', () => {
    const list: SomedayList = {
        id: 'l1',
        tabId: 't1',
        name: 'Ideas',
        position: 0,
        createdAt: 'now',
    };

    function makeRepo() {
        const calls: string[] = [];
        const repo: SomedayListRepository & { calls: string[] } = {
            calls,
            findAll: async () => {
                calls.push('findAll');
                return [list];
            },
            findById: async (id: string) => {
                calls.push(`findById:${id}`);
                return id === list.id ? list : null;
            },
            create: async input => {
                calls.push(`create:${input.name}`);
                return { ...list, ...input };
            },
            update: async (id: string, input) => {
                calls.push(`update:${id}:${JSON.stringify(input)}`);
                return id === list.id ? { ...list, ...input } : null;
            },
            delete: async (id: string) => {
                calls.push(`delete:${id}`);
                return id === list.id;
            },
            replaceAll: async () => {
                calls.push('replaceAll');
            },
        };
        return repo;
    }

    test('every method reaches the repository exactly once, verbatim', async () => {
        const repo = makeRepo();
        const service = new SomedayListService(repo);

        expect(await service.listAll()).toEqual([list]);
        expect(await service.getById('l1')).toBe(list);
        expect(await service.getById('ghost')).toBeNull();
        expect(await service.create({ tabId: 't1', name: 'Ideas', position: 0 })).toMatchObject({
            name: 'Ideas',
        });
        expect(await service.update('l1', { name: 'Bigger ideas' })).toMatchObject({
            id: 'l1',
            name: 'Bigger ideas',
        });
        expect(await service.delete('l1')).toBe(true);
        expect(repo.calls).toEqual([
            'findAll',
            'findById:l1',
            'findById:ghost',
            'create:Ideas',
            'update:l1:{"name":"Bigger ideas"}',
            'delete:l1',
        ]);
    });
});
