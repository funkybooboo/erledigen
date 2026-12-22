import type {
    CreateRoutineInput,
    Routine,
    RoutineStats,
    UpdateRoutineInput,
} from '@erledigen/shared';

/**
 * Repository interface for Routine persistence
 */
export interface RoutineRepository {
    findAll(): Promise<Routine[]>;
    findById(id: string): Promise<Routine | null>;
    create(input: CreateRoutineInput): Promise<Routine>;
    /** Destructive restore (ADR-009): replace every row with the given
     *  templates, verbatim (ids and timestamps kept). */
    replaceAll(routines: Routine[]): Promise<void>;
    update(id: string, input: UpdateRoutineInput): Promise<Routine | null>;
    delete(id: string): Promise<boolean>;
    findStats(routineId: string): Promise<RoutineStats | null>;
    upsertStats(stats: RoutineStats): Promise<void>;
}
