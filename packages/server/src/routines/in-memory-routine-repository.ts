import type {
    Clock,
    CreateRoutineInput,
    Routine,
    RoutineStats,
    UpdateRoutineInput,
} from '@erledigen/shared';
import { ROUTINE_DEFAULTS } from '@erledigen/shared';
import type { RoutineRepository } from './routine-repository';

export class InMemoryRoutineRepository implements RoutineRepository {
    private tasks: Map<string, Routine> = new Map();
    private stats: Map<string, RoutineStats> = new Map();
    private idCounter = 0;

    constructor(private clock: Clock) {}

    async findAll(): Promise<Routine[]> {
        // The cards read in their order (USER-23); creation settles ties.
        return Array.from(this.tasks.values()).sort(
            (a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt),
        );
    }

    async findById(id: string): Promise<Routine | null> {
        return this.tasks.get(id) ?? null;
    }

    async create(input: CreateRoutineInput): Promise<Routine> {
        const now = this.clock.timestamp();
        const id = (++this.idCounter).toString();
        const task: Routine = {
            id,
            text: input.text,
            notes: input.notes ?? null,
            tags: input.tags ?? [...ROUTINE_DEFAULTS.tags],
            frequency: input.frequency,
            interval: input.interval ?? ROUTINE_DEFAULTS.interval,
            daysOfWeek: input.daysOfWeek ?? null,
            dayOfMonth: input.dayOfMonth ?? null,
            startDate: input.startDate,
            endDate: input.endDate ?? null,
            rolloverEnabled: input.rolloverEnabled ?? ROUTINE_DEFAULTS.rolloverEnabled,
            times: input.times ?? [],
            endTime: input.endTime ?? null,
            monthWeekOrdinal: input.monthWeekOrdinal ?? null,
            // New routines land at the end; paused defaults off (USER-23).
            position:
                this.tasks.size === 0
                    ? 1
                    : Math.max(...[...this.tasks.values()].map(t => t.position)) + 1,
            paused: false,
            createdAt: now,
            updatedAt: now,
        };
        this.tasks.set(id, task);
        return task;
    }

    async update(id: string, input: UpdateRoutineInput): Promise<Routine | null> {
        const existing = this.tasks.get(id);
        if (!existing) return null;
        const updated: Routine = {
            ...existing,
            ...input,
            updatedAt: this.clock.timestamp(),
        };
        this.tasks.set(id, updated);
        return updated;
    }

    async replaceAll(routines: Routine[]): Promise<void> {
        this.tasks.clear();
        // Stats are DERIVED data (recomputed from instances on read) and
        // are deliberately absent from the snapshot -- a restore wipes
        // them with the templates. Keeping rows for ids the restore just
        // removed lets a REUSED id inherit a deleted routine's records
        // (nextId frees the max id on delete/restore).
        this.stats.clear();
        for (const rt of routines) {
            this.tasks.set(rt.id, { ...rt });
        }
        this.idCounter = routines.reduce(
            (max, rt) => Math.max(max, Number.parseInt(rt.id, 10) || 0),
            0,
        );
    }

    async delete(id: string): Promise<boolean> {
        // The stats row dies with its template (same id-reuse reasoning
        // as replaceAll -- deleting the max id frees it for reuse).
        this.stats.delete(id);
        return this.tasks.delete(id);
    }

    async deleteAll(): Promise<void> {
        this.tasks.clear();
        this.stats.clear();
        this.idCounter = 0;
    }

    async findStats(routineId: string): Promise<RoutineStats | null> {
        return this.stats.get(routineId) ?? null;
    }

    async upsertStats(stats: RoutineStats): Promise<void> {
        this.stats.set(stats.routineId, stats);
    }
}
