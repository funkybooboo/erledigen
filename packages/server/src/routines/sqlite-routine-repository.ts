/**
 * SQLite-backed Routine persistence (see ADR-001)
 *
 * Implements the RoutineRepository contract (templates + streak stats)
 * with raw SQL via bun:sqlite. Behavioral parity with
 * InMemoryRoutineRepository is enforced by the shared contract test
 * suite (see contracts/routineRepositoryContract.ts).
 */

import type { Database, SQLQueryBindings } from 'bun:sqlite';
import type {
    Clock,
    CreateRoutineInput,
    Routine,
    RoutineStats,
    UpdateRoutineInput,
} from '@erledigen/shared';
import { isMonthWeekOrdinal, ROUTINE_DEFAULTS } from '@erledigen/shared';
import { parseJsonColumn, toBoolean, toInteger } from '../platform/db/sqlite-mapping';
import { SqlUpdate } from '../platform/db/sqlite-update';
import type { RoutineRepository } from './routine-repository';

const ROUTINE_COLUMNS = `
    id, text, notes, tags, frequency, interval, days_of_week, day_of_month,
    start_date, end_date, rollover_enabled, times, end_time,
    month_week_ordinal, position, paused, created_at, updated_at
`;

interface RoutineRow {
    id: string;
    text: string;
    notes: string | null;
    tags: string;
    frequency: string;
    interval: number;
    days_of_week: string | null;
    day_of_month: number | null;
    start_date: string;
    end_date: string | null;
    rollover_enabled: number;
    times: string | null;
    end_time: string | null;
    month_week_ordinal: string | null;
    position: number | null;
    paused: number;
    created_at: string;
    updated_at: string;
}

interface StatsRow {
    routine_id: string;
    current_streak: number;
    longest_streak: number;
    total_completions: number;
    last_completed_date: string | null;
}

function mapRoutineRow(row: RoutineRow): Routine {
    return {
        id: row.id,
        text: row.text,
        notes: row.notes,
        tags: parseJsonColumn<string[]>(row.tags, []),
        frequency: row.frequency as Routine['frequency'],
        interval: row.interval,
        // Corrupt JSON degrades to [] which the scheduler treats as "any
        // day" (same as null): the routine keeps generating rather than
        // crashing reads, and the anomaly is visible in the data.
        daysOfWeek:
            row.days_of_week === null ? null : parseJsonColumn<number[]>(row.days_of_week, []),
        dayOfMonth: row.day_of_month,
        startDate: row.start_date,
        endDate: row.end_date,
        rolloverEnabled: toBoolean(row.rollover_enabled),
        // Corrupt JSON degrades to [] = untimed (same grace as tags).
        times: parseJsonColumn<string[]>(row.times, []),
        endTime: row.end_time,
        // A junk cell reads back as null, never a typed lie (ADR-030).
        monthWeekOrdinal: isMonthWeekOrdinal(row.month_week_ordinal)
            ? row.month_week_ordinal
            : null,
        position: row.position ?? 0,
        paused: toBoolean(row.paused),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

function mapStatsRow(row: StatsRow): RoutineStats {
    return {
        routineId: row.routine_id,
        currentStreak: row.current_streak,
        longestStreak: row.longest_streak,
        totalCompletions: row.total_completions,
        lastCompletedDate: row.last_completed_date,
    };
}

export class SqliteRoutineRepository implements RoutineRepository {
    constructor(
        private readonly db: Database,
        private readonly clock: Clock,
    ) {}

    async findAll(): Promise<Routine[]> {
        return this.select('ORDER BY position ASC, created_at ASC');
    }

    async findById(id: string): Promise<Routine | null> {
        const rows = this.select('WHERE id = ?', [id]);
        return rows[0] ?? null;
    }

    async create(input: CreateRoutineInput): Promise<Routine> {
        const now = this.clock.timestamp();
        const id = this.nextId();

        // The card order: new routines land at the end (USER-23).
        const nextPosition = (
            this.db.prepare('SELECT COALESCE(MAX(position), 0) + 1 AS p FROM routines').get() as {
                p: number;
            }
        ).p;

        this.db
            .prepare(
                `
                INSERT INTO routines (${ROUTINE_COLUMNS})
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `,
            )
            .run(
                id,
                input.text,
                input.notes ?? null,
                JSON.stringify(input.tags ?? [...ROUTINE_DEFAULTS.tags]),
                input.frequency,
                input.interval ?? ROUTINE_DEFAULTS.interval,
                input.daysOfWeek ? JSON.stringify(input.daysOfWeek) : null,
                input.dayOfMonth ?? null,
                input.startDate,
                input.endDate ?? null,
                toInteger(input.rolloverEnabled ?? ROUTINE_DEFAULTS.rolloverEnabled),
                JSON.stringify(input.times ?? []),
                input.endTime ?? null,
                input.monthWeekOrdinal ?? null,
                nextPosition,
                toInteger(false),
                now,
                now,
            );

        const created = await this.findById(id);
        if (created === null) {
            throw new Error(`Routine ${id} missing after insert`);
        }
        return created;
    }

    async replaceAll(routines: Routine[]): Promise<void> {
        this.replaceAllSync(routines);
        return Promise.resolve();
    }

    /** Synchronous core, for composing multi-table restore transactions
     *  (ADR-009) -- see SqliteTaskRepository.replaceAllSync. */
    replaceAllSync(routines: Routine[]): void {
        const insert = this.db.prepare(
            `
            INSERT INTO routines (${ROUTINE_COLUMNS})
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
        );
        this.db.transaction(() => {
            this.db.prepare('DELETE FROM routines').run();
            // Stats are DERIVED data (recomputed from instances on read)
            // and are deliberately absent from the snapshot -- a restore
            // wipes them with the templates. Keeping rows for ids the
            // restore just removed lets a REUSED id inherit a deleted
            // routine's records (nextId frees the max id on delete/
            // restore).
            this.db.prepare('DELETE FROM routine_stats').run();
            for (const rt of routines) {
                insert.run(
                    rt.id,
                    rt.text,
                    rt.notes,
                    JSON.stringify(rt.tags),
                    rt.frequency,
                    rt.interval,
                    rt.daysOfWeek ? JSON.stringify(rt.daysOfWeek) : null,
                    rt.dayOfMonth,
                    rt.startDate,
                    rt.endDate,
                    toInteger(rt.rolloverEnabled),
                    JSON.stringify(rt.times),
                    rt.endTime,
                    rt.monthWeekOrdinal,
                    rt.position,
                    toInteger(rt.paused),
                    rt.createdAt,
                    rt.updatedAt,
                );
            }
        })();
    }

    async update(id: string, input: UpdateRoutineInput): Promise<Routine | null> {
        const patch = new SqlUpdate();

        if ('text' in input) patch.assign('text', input.text);
        if ('notes' in input) patch.assign('notes', input.notes);
        if ('tags' in input) patch.assign('tags', JSON.stringify(input.tags));
        if ('frequency' in input) patch.assign('frequency', input.frequency);
        if ('interval' in input) patch.assign('interval', input.interval);
        if ('daysOfWeek' in input)
            patch.assign(
                'days_of_week',
                input.daysOfWeek ? JSON.stringify(input.daysOfWeek) : null,
            );
        if ('dayOfMonth' in input) patch.assign('day_of_month', input.dayOfMonth);
        if ('startDate' in input) patch.assign('start_date', input.startDate);
        if ('endDate' in input) patch.assign('end_date', input.endDate);
        if ('rolloverEnabled' in input)
            patch.assign('rollover_enabled', toInteger(input.rolloverEnabled));
        if ('times' in input) patch.assign('times', JSON.stringify(input.times ?? []));
        if ('endTime' in input) patch.assign('end_time', input.endTime ?? null);
        if ('monthWeekOrdinal' in input)
            patch.assign('month_week_ordinal', input.monthWeekOrdinal ?? null);
        if ('position' in input) patch.assign('position', input.position);
        if ('paused' in input) patch.assign('paused', toInteger(input.paused));

        if (patch.isEmpty) return this.findById(id);

        // updatedAt always refreshes, matching InMemoryRoutineRepository.
        patch.assign('updated_at', this.clock.timestamp());

        const result = this.db
            .prepare(`UPDATE routines SET ${patch.assignments} WHERE id = ?`)
            .run(...patch.parameters, id);

        if (result.changes === 0) return null;
        return this.findById(id);
    }

    async delete(id: string): Promise<boolean> {
        // The stats row dies with its template (same id-reuse reasoning
        // as replaceAllSync -- deleting the max id frees it for reuse).
        this.db.prepare('DELETE FROM routine_stats WHERE routine_id = ?').run(id);
        const result = this.db.prepare('DELETE FROM routines WHERE id = ?').run(id);
        return result.changes > 0;
    }

    async findStats(routineId: string): Promise<RoutineStats | null> {
        const row = this.db
            .prepare(
                `
                SELECT routine_id, current_streak, longest_streak,
                       total_completions, last_completed_date
                FROM routine_stats
                WHERE routine_id = ?
                `,
            )
            .get(routineId) as StatsRow | null;
        return row ? mapStatsRow(row) : null;
    }

    async upsertStats(stats: RoutineStats): Promise<void> {
        this.db
            .prepare(
                `
                INSERT INTO routine_stats
                    (routine_id, current_streak, longest_streak,
                     total_completions, last_completed_date)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(routine_id) DO UPDATE SET
                    current_streak = excluded.current_streak,
                    longest_streak = excluded.longest_streak,
                    total_completions = excluded.total_completions,
                    last_completed_date = excluded.last_completed_date
                `,
            )
            .run(
                stats.routineId,
                stats.currentStreak,
                stats.longestStreak,
                stats.totalCompletions,
                stats.lastCompletedDate,
            );
    }

    private select(where: string, params: SQLQueryBindings[] = []): Routine[] {
        const rows = this.db
            .prepare(`SELECT ${ROUTINE_COLUMNS} FROM routines ${where}`)
            .all(...params) as RoutineRow[];
        return rows.map(mapRoutineRow);
    }

    private nextId(): string {
        const row = this.db
            .prepare('SELECT COALESCE(MAX(CAST(id AS INTEGER)), 0) + 1 AS next FROM routines')
            .get() as { next: number };
        return String(row.next);
    }
}
