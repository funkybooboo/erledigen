/**
 * Project application service.
 *
 * Thin by design: projects carry no cross-domain rules today, so the
 * service exists for the uniform layering rule (ADR-029) -- routes
 * never touch repositories. Project logic (milestones, distribution)
 * lives in @erledigen/shared projections where both sides can use it;
 * anything that needs the repositories lands here.
 */

import type { CreateProjectInput, Project, UpdateProjectInput } from '@erledigen/shared';
import type { ProjectRepository } from './project-repository';

export class ProjectService {
    constructor(private readonly repo: ProjectRepository) {}

    async listAll(): Promise<Project[]> {
        return this.repo.findAll();
    }

    async create(input: CreateProjectInput): Promise<Project> {
        return this.repo.create(input);
    }

    async getById(id: string): Promise<Project | null> {
        return this.repo.findById(id);
    }

    async update(id: string, input: UpdateProjectInput): Promise<Project | null> {
        return this.repo.update(id, input);
    }

    async delete(id: string): Promise<boolean> {
        return this.repo.delete(id);
    }
}
