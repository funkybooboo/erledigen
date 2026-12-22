import { describe, expect, test } from 'bun:test';
import { NativeClock } from '@erledigen/shared';

import { InMemoryTaskRepository } from '../tasks/in-memory-task-repository';
import { TagService } from './tag-service';

/** Real in-memory repository (not a stub): the service's value is the
 *  orchestration AROUND the repository -- the bulk rewrite call, the
 *  merge dedupe -- and those only prove themselves against a repo
 *  that actually stores. */
async function seededService() {
    const repo = new InMemoryTaskRepository(new NativeClock());
    await repo.create({ text: 'Buy milk', date: '2026-12-23', tags: ['errands', 'p1'] });
    await repo.create({ text: 'Call mom', date: '2026-12-23', tags: ['errands'] });
    await repo.create({ text: 'File taxes', date: '2026-12-24', tags: ['admin'] });
    await repo.create({ text: 'Unrelated', date: '2026-12-24' });
    return { service: new TagService(repo), repo };
}

describe('TagService (list operations)', () => {
    test('listTags returns the distinct sorted tag set', async () => {
        const { service } = await seededService();
        expect(await service.listTags()).toEqual(['admin', 'errands', 'p1']);
    });

    test('listTagInfo counts per tag, sorted by name', async () => {
        const { service } = await seededService();
        expect(await service.listTagInfo()).toEqual([
            { name: 'admin', count: 1 },
            { name: 'errands', count: 2 },
            { name: 'p1', count: 1 },
        ]);
    });
});

describe('TagService.renameTag', () => {
    test('renames the tag on every carrying task, others untouched', async () => {
        const { service, repo } = await seededService();
        const changed = await service.renameTag('errands', 'chores');
        expect(changed).toBe(2);
        const tasks = await repo.find();
        expect(tasks.filter(t => t.tags.includes('chores')).length).toBe(2);
        expect(tasks.some(t => t.tags.includes('errands'))).toBe(false);
        expect(tasks.some(t => t.tags.includes('admin'))).toBe(true);
    });

    test('renaming an unknown tag changes nothing', async () => {
        const { service } = await seededService();
        expect(await service.renameTag('ghost', 'whatever')).toBe(0);
    });
});

describe('TagService.mergeTags', () => {
    test('merges sources into the target through one bulk call', async () => {
        const { service, repo } = await seededService();
        const changed = await service.mergeTags(['errands', 'admin'], 'admin');
        expect(changed).toBe(3); // both errands tasks + the admin task
        const tasks = await repo.find();
        expect(tasks.some(t => t.tags.includes('errands'))).toBe(false);
        expect(tasks.filter(t => t.tags.includes('admin')).length).toBe(3);
    });

    test('a task carrying two sources dedupes to one target tag (DEV-13 fix, proven)', async () => {
        const repo = new InMemoryTaskRepository(new NativeClock());
        await repo.create({ text: 'Both', date: '2026-12-23', tags: ['a', 'b', 'keep'] });
        const service = new TagService(repo);
        const changed = await service.mergeTags(['a', 'b'], 'x');
        expect(changed).toBe(1);
        const [task] = await repo.find();
        expect(task?.tags).toEqual(['x', 'keep']); // once, first-occurrence order
    });

    test('a task hit by BOTH sources in one merge is rewritten once, not twice', async () => {
        const repo = new InMemoryTaskRepository(new NativeClock());
        await repo.create({ text: 'Carries both', date: '2026-12-23', tags: ['a', 'b'] });
        const service = new TagService(repo);
        const changes: Array<{ id: string; tags: string[] }> = [];
        const original = repo.applyTagChanges.bind(repo);
        repo.applyTagChanges = async (list: Array<{ id: string; tags: string[] }>) => {
            changes.push(...list.map(c => ({ ...c })));
            return original(list);
        };
        await service.mergeTags(['a', 'b'], 'x');
        expect(changes.length).toBe(1); // the deduped Map: one rewrite per task
        expect(changes[0]?.tags).toEqual(['x']);
    });
});

describe('TagService.deleteTag', () => {
    test('strips the tag from every carrying task', async () => {
        const { service, repo } = await seededService();
        const changed = await service.deleteTag('errands');
        expect(changed).toBe(2);
        const tasks = await repo.find();
        expect(tasks.some(t => t.tags.includes('errands'))).toBe(false);
        expect(tasks.find(t => t.text === 'Buy milk')?.tags).toEqual(['p1']); // sibling kept
    });

    test('deleting an unknown tag changes nothing', async () => {
        const { service } = await seededService();
        expect(await service.deleteTag('ghost')).toBe(0);
    });
});
