import { describe, expect, test } from 'bun:test';
import type { CreateProjectInput, Project, UpdateProjectInput } from '@erledigen/shared';

import type { ProjectRepository } from './project-repository';
import { ProjectService } from './project-service';

/** The delegation pin (ADR-029/DEV-14): projects carry no rules
 *  today; the suite pins the seam. Real project rules grow here. */
describe('ProjectService (thin by design: delegation pinned)', () => {
    const project: Project = {
        id: 'p1',
        name: 'Site',
        tag: 'site',
        description: null,
        startDate: null,
        dueDate: null,
        hillPosition: 0,
        createdAt: 'now',
        completedAt: null,
    };

    function makeRepo() {
        const calls: string[] = [];
        const repo: ProjectRepository & { calls: string[] } = {
            calls,
            findAll: async () => {
                calls.push('findAll');
                return [project];
            },
            findById: async (id: string) => {
                calls.push(`findById:${id}`);
                return id === project.id ? project : null;
            },
            create: async (input: CreateProjectInput) => {
                calls.push(`create:${input.name}`);
                return { ...project, ...input };
            },
            update: async (id: string, input: UpdateProjectInput) => {
                calls.push(`update:${id}:${JSON.stringify(input)}`);
                return { ...project, ...input };
            },
            delete: async (id: string) => {
                calls.push(`delete:${id}`);
                return id === project.id;
            },
            replaceAll: async () => {
                calls.push('replaceAll');
            },
        };
        return repo;
    }

    test('every method reaches the repository exactly once, verbatim', async () => {
        const repo = makeRepo();
        const service = new ProjectService(repo);

        expect(await service.listAll()).toEqual([project]);
        expect(await service.getById('p1')).toBe(project);
        expect(await service.getById('ghost')).toBeNull();
        expect(await service.create({ name: 'App', tag: 'app' })).toMatchObject({
            name: 'App',
            tag: 'app',
        });
        expect(await service.update('p1', { name: 'Renamed' })).toMatchObject({
            id: 'p1',
            name: 'Renamed',
        });
        expect(await service.delete('p1')).toBe(true);
        expect(repo.calls).toEqual([
            'findAll',
            'findById:p1',
            'findById:ghost',
            'create:App',
            'update:p1:{"name":"Renamed"}',
            'delete:p1',
        ]);
    });
});
