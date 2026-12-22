/**
 * User-preferences application service.
 *
 * Thin by design: preferences are a single row with no cross-domain
 * rules, so the service exists for the uniform layering rule (ADR-022)
 * -- routes never touch repositories. The rollover toggle's consumers
 * (TaskService.createTask's default, the JobScheduler) read the
 * repository directly; anything the HTTP layer does lands here.
 */

import type { UpdateUserPreferencesInput, UserPreferences } from '@erledigen/shared';
import type { UserPreferencesRepository } from './user-preferences-repository';

export class UserPreferencesService {
    constructor(private readonly repo: UserPreferencesRepository) {}

    async get(): Promise<UserPreferences> {
        return this.repo.get();
    }

    async update(input: UpdateUserPreferencesInput): Promise<UserPreferences> {
        return this.repo.update(input);
    }
}
