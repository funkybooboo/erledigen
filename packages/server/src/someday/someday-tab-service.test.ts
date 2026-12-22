import { describe, expect, test } from 'bun:test';
import type { SomedayTab } from '@erledigen/shared';

import type { SomedayTabRepository } from './someday-tab-repository';
import { SomedayTabService } from './someday-tab-service';

/** The delegation pin (ADR-029/DEV-14): tabs carry no rules today;
 *  the suite pins the seam. Real tab rules grow here. */
describe('SomedayTabService (thin by design: delegation pinned)', () => {
    const tab: SomedayTab = {
        id: 't1',
        name: 'Someday',
        position: 0,
        projectTag: null,
        createdAt: 'now',
    };

    function makeRepo() {
        const calls: string[] = [];
        const repo: SomedayTabRepository & { calls: string[] } = {
            calls,
            findAll: async () => {
                calls.push('findAll');
                return [tab];
            },
            findById: async (id: string) => {
                calls.push(`findById:${id}`);
                return id === tab.id ? tab : null;
            },
            create: async input => {
                calls.push(`create:${input.name}`);
                return { ...tab, ...input };
            },
            update: async (id: string, input) => {
                calls.push(`update:${id}:${JSON.stringify(input)}`);
                return id === tab.id ? { ...tab, ...input } : null;
            },
            delete: async (id: string) => {
                calls.push(`delete:${id}`);
                return id === tab.id;
            },
            replaceAll: async () => {
                calls.push('replaceAll');
            },
        };
        return repo;
    }

    test('every method reaches the repository exactly once, verbatim', async () => {
        const repo = makeRepo();
        const service = new SomedayTabService(repo);

        expect(await service.listAll()).toEqual([tab]);
        expect(await service.getById('t1')).toBe(tab);
        expect(await service.getById('ghost')).toBeNull();
        expect(await service.create({ name: 'Someday', position: 0 })).toMatchObject({
            name: 'Someday',
        });
        expect(await service.update('t1', { name: 'Later' })).toMatchObject({
            id: 't1',
            name: 'Later',
        });
        expect(await service.delete('t1')).toBe(true);
        expect(repo.calls).toEqual([
            'findAll',
            'findById:t1',
            'findById:ghost',
            'create:Someday',
            'update:t1:{"name":"Later"}',
            'delete:t1',
        ]);
    });
});
