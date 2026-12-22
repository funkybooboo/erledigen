/**
 * Someday-tab application service.
 *
 * Thin by design: tabs are list containers with no cross-domain
 * rules, so the service exists for the uniform layering rule
 * (ADR-029) -- routes never touch repositories. Tab logic lands
 * here when it grows (USER-20's routines-era work will touch the
 * someday panels).
 */

import type { CreateSomedayTabInput, SomedayTab, UpdateSomedayTabInput } from '@erledigen/shared';
import type { SomedayTabRepository } from './someday-tab-repository';

export class SomedayTabService {
    constructor(private readonly repo: SomedayTabRepository) {}

    async listAll(): Promise<SomedayTab[]> {
        return this.repo.findAll();
    }

    async create(input: CreateSomedayTabInput): Promise<SomedayTab> {
        return this.repo.create(input);
    }

    async getById(id: string): Promise<SomedayTab | null> {
        return this.repo.findById(id);
    }

    async update(id: string, input: UpdateSomedayTabInput): Promise<SomedayTab | null> {
        return this.repo.update(id, input);
    }

    async delete(id: string): Promise<boolean> {
        return this.repo.delete(id);
    }
}
