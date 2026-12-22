/**
 * Someday-list application service.
 *
 * Thin by design: lists park undated tasks inside their tab, with no
 * cross-domain rules today, so the service exists for the uniform
 * layering rule (ADR-022) -- routes never touch repositories.
 */

import type {
    CreateSomedayListInput,
    SomedayList,
    UpdateSomedayListInput,
} from '@erledigen/shared';
import type { SomedayListRepository } from './someday-list-repository';

export class SomedayListService {
    constructor(private readonly repo: SomedayListRepository) {}

    async listAll(): Promise<SomedayList[]> {
        return this.repo.findAll();
    }

    async create(input: CreateSomedayListInput): Promise<SomedayList> {
        return this.repo.create(input);
    }

    async getById(id: string): Promise<SomedayList | null> {
        return this.repo.findById(id);
    }

    async update(id: string, input: UpdateSomedayListInput): Promise<SomedayList | null> {
        return this.repo.update(id, input);
    }

    async delete(id: string): Promise<boolean> {
        return this.repo.delete(id);
    }
}
