/**
 * SQLite-backed Task persistence (see ADR-001)
 *
 * Implements the TaskRepository contract with raw SQL via bun:sqlite.
 * Behavioral parity with InMemoryTaskRepository is enforced by the shared
 * contract test suite (see contracts/taskRepositoryContract.ts).
 */

import type { Database, SQLQueryBindings } from 'bun:sqlite';
import type { Clock, CreateTaskInput, Task, TaskFilter, UpdateTaskInput } from '@erledigen/shared';
import { PURGE_RETENTION_DAYS, TASK_DEFAULTS } from '@erledigen/shared';
import { parseJsonColumn, toBoolean, toInteger } from '../platform/db/sqlite-mapping';
import { SqlUpdate } from '../platform/db/sqlite-update';
import type { TaskRepository } from './task-repository';

const TASK_COLUMNS = `
    id, text, notes, completed, date, created_at, updated_at, tags,
    parent_id, rollover_enabled, someday_list_id, position, state,
    recurring_task_id, instance_date, original_scheduled_date, days_late,
    depends_on, start_time, end_time, reminder, deleted_at
`;

interface TaskRow {
    id: string;
    text: string;
    notes: string | null;
    completed: number;
    date: string | null;
    created_at: string;
    updated_at: string;
    tags: string;
    parent_id: string | null;
    rollover_enabled: number;
    someday_list_id: string | null;
    position: number | null;
    state: string | null;
    recurring_task_id: string | null;
    instance_date: string | null;
    original_scheduled_date: string | null;
    days_late: number;
    depends_on: string | null;
    start_time: string | null;
    end_time: string | null;
    reminder: string | null;
    deleted_at: string | null;
}

function mapTaskRow(row: TaskRow): Task {
    return {
        id: row.id,
        text: row.text,
        notes: row.notes,
        completed: toBoolean(row.completed),
        date: row.date,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        tags: parseJsonColumn<string[]>(row.tags, []),
        parentId: row.parent_id,
        rolloverEnabled: toBoolean(row.rollover_enabled),
        somedayListId: row.someday_list_id,
        position: row.position,
        state: (row.state as Task['state']) ?? null,
        recurringTaskId: row.recurring_task_id,
        instanceDate: row.instance_date,
        originalScheduledDate: row.original_scheduled_date,
        daysLate: row.days_late,
        dependsOn: row.depends_on,
        startTime: row.start_time,
        endTime: row.end_time,
        reminder: parseJsonColumn<Task['reminder']>(row.reminder, null),
        deletedAt: row.deleted_at,
    };
}

export class SqliteTaskRepository implements TaskRepository {
    constructor(
        private readonly db: Database,
        private readonly clock: Clock,
    ) {}

    /** The one generic selector (TaskFilter): one WHERE built from the
     *  filter, the unified order (date nulls-last, date, createdAt). */
    async find(filter?: TaskFilter): Promise<Task[]> {
        const f = filter ?? {};
        const where: string[] = ['deleted_at IS NULL'];
        const params: SQLQueryBindings[] = [];
        if (f.date !== undefined) {
            where.push('date = ?');
            params.push(f.date);
        }
        if (f.someday === true) where.push('date IS NULL');
        if (f.somedayListId !== undefined) {
            where.push('someday_list_id = ?');
            params.push(f.somedayListId);
        }
        if (f.tags !== undefined && f.tags.length > 0) {
            const placeholders = f.tags.map(() => '?').join(', ');
            where.push(
                `EXISTS (SELECT 1 FROM json_each(tasks.tags) WHERE json_each.value IN (${placeholders}))`,
            );
            params.push(...f.tags);
        }
        if (f.completed !== undefined) {
            where.push('completed = ?');
            params.push(toInteger(f.completed));
        }
        let sql = `WHERE ${where.join(' AND ')}`;
        if (f.includeDeleted === true) {
            // The trash rides along AFTER the active set (the old
            // listTasks appended findDeleted's full result).
            const active = this.select(
                `${sql} ORDER BY date IS NULL ASC, date ASC, created_at ASC`,
                params,
            );
            const deleted = await this.findDeleted();
            return [...active, ...deleted];
        }
        sql += ' ORDER BY date IS NULL ASC, date ASC, created_at ASC';
        return this.select(sql, params);
    }

    async findById(id: string): Promise<Task | null> {
        const rows = this.select('WHERE id = ? AND deleted_at IS NULL', [id]);
        return rows[0] ?? null;
    }

    async create(input: CreateTaskInput): Promise<Task> {
        const now = this.clock.timestamp();
        const id = this.nextId();

        this.db
            .prepare(
                `
                INSERT INTO tasks (${TASK_COLUMNS})
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `,
            )
            .run(
                id,
                input.text,
                input.notes ?? null,
                toInteger(input.completed ?? false),
                input.date ?? null,
                now,
                now,
                JSON.stringify(input.tags ?? [...TASK_DEFAULTS.tags]),
                input.parentId ?? null,
                toInteger(input.rolloverEnabled ?? TASK_DEFAULTS.rolloverEnabled),
                input.somedayListId ?? null,
                input.position ?? null,
                input.state ?? null,
                input.recurringTaskId ?? null,
                input.instanceDate ?? null,
                null,
                0,
                null,
                input.startTime ?? null,
                input.endTime ?? null,
                input.reminder ? JSON.stringify(input.reminder) : null,
                null,
            );

        const created = await this.findById(id);
        if (created === null) {
            throw new Error(`Task ${id} missing after insert`);
        }
        return created;
    }

    async createMany(inputs: CreateTaskInput[]): Promise<Task[]> {
        if (inputs.length === 0) return [];
        const insert = this.db.prepare(
            `
            INSERT INTO tasks (${TASK_COLUMNS})
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
        );
        const ids: string[] = [];
        this.db.transaction(() => {
            for (const input of inputs) {
                const now = this.clock.timestamp();
                const id = this.nextId();
                ids.push(id);
                insert.run(
                    id,
                    input.text,
                    input.notes ?? null,
                    toInteger(input.completed ?? false),
                    input.date ?? null,
                    now,
                    now,
                    JSON.stringify(input.tags ?? [...TASK_DEFAULTS.tags]),
                    input.parentId ?? null,
                    toInteger(input.rolloverEnabled ?? TASK_DEFAULTS.rolloverEnabled),
                    input.somedayListId ?? null,
                    input.position ?? null,
                    input.state ?? null,
                    input.recurringTaskId ?? null,
                    input.instanceDate ?? null,
                    null,
                    0,
                    null,
                    input.startTime ?? null,
                    input.endTime ?? null,
                    input.reminder ? JSON.stringify(input.reminder) : null,
                    null,
                );
            }
        })();
        const tasks: Task[] = [];
        for (const id of ids) {
            const created = await this.findById(id);
            if (created === null) {
                throw new Error(`Task ${id} missing after bulk insert`);
            }
            tasks.push(created);
        }
        return tasks;
    }

    async replaceAll(tasks: Task[]): Promise<void> {
        this.replaceAllSync(tasks);
        return Promise.resolve();
    }

    /** Synchronous core, for composing multi-table restore transactions
     *  (ADR-009): an async facade cannot throw inside a bun:sqlite
     *  transaction callback (the rejection escapes the callback, which
     *  commits). Callers composing the all-tables restore use this. */
    replaceAllSync(tasks: Task[]): void {
        const insert = this.db.prepare(
            `
            INSERT INTO tasks (${TASK_COLUMNS})
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
        );
        this.db.transaction(() => {
            this.db.prepare('DELETE FROM tasks').run();
            for (const task of tasks) {
                insert.run(
                    task.id,
                    task.text,
                    task.notes,
                    toInteger(task.completed),
                    task.date,
                    task.createdAt,
                    task.updatedAt,
                    JSON.stringify(task.tags),
                    task.parentId,
                    toInteger(task.rolloverEnabled),
                    task.somedayListId,
                    task.position,
                    task.state,
                    task.recurringTaskId,
                    task.instanceDate,
                    task.originalScheduledDate,
                    task.daysLate,
                    task.dependsOn,
                    task.startTime,
                    task.endTime,
                    task.reminder ? JSON.stringify(task.reminder) : null,
                    task.deletedAt,
                );
            }
        })();
    }

    async update(id: string, input: UpdateTaskInput): Promise<Task | null> {
        const patch = new SqlUpdate();

        if ('text' in input) patch.assign('text', input.text);
        if ('notes' in input) patch.assign('notes', input.notes);
        if ('completed' in input) patch.assign('completed', toInteger(input.completed));
        if ('date' in input) patch.assign('date', input.date);
        if ('tags' in input) patch.assign('tags', JSON.stringify(input.tags));
        if ('parentId' in input) patch.assign('parent_id', input.parentId);
        if ('rolloverEnabled' in input)
            patch.assign('rollover_enabled', toInteger(input.rolloverEnabled));
        if ('position' in input) patch.assign('position', input.position);
        if ('state' in input) patch.assign('state', input.state);
        if ('startTime' in input) patch.assign('start_time', input.startTime);
        if ('endTime' in input) patch.assign('end_time', input.endTime);
        // Server-internal only (adopt stamps these; the public
        // UpdateTaskSchema strips them -- see UpdateTaskInput).
        if ('recurringTaskId' in input) patch.assign('recurring_task_id', input.recurringTaskId);
        if ('instanceDate' in input) patch.assign('instance_date', input.instanceDate);
        if ('reminder' in input) {
            patch.assign('reminder', input.reminder ? JSON.stringify(input.reminder) : null);
        }

        // updatedAt always refreshes, even when no other field is provided
        // (matches InMemoryTaskRepository spread semantics).
        patch.assign('updated_at', this.clock.timestamp());

        const result = this.db
            .prepare(`UPDATE tasks SET ${patch.assignments} WHERE id = ? AND deleted_at IS NULL`)
            .run(...patch.parameters, id);

        if (result.changes === 0) return null;
        return this.findById(id);
    }

    async applyTagChanges(changes: Array<{ id: string; tags: string[] }>): Promise<Task[]> {
        if (changes.length === 0) return [];
        const stmt = this.db.prepare(
            'UPDATE tasks SET tags = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
        );
        const changedIds: string[] = [];
        this.db.transaction(() => {
            for (const change of changes) {
                const result = stmt.run(
                    JSON.stringify(change.tags),
                    this.clock.timestamp(),
                    change.id,
                );
                if (result.changes > 0) changedIds.push(change.id);
            }
        })();
        // One query per changed row keeps the mapping honest (a tag
        // rewrite never touches enough rows for N reads to matter).
        const rows: Task[] = [];
        for (const id of changedIds) {
            const task = await this.findById(id);
            if (task) rows.push(task);
        }
        return rows;
    }

    async delete(id: string): Promise<boolean> {
        const now = this.clock.timestamp();
        const result = this.db
            .prepare(
                'UPDATE tasks SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
            )
            .run(now, now, id);
        return result.changes > 0;
    }

    async forceDelete(id: string): Promise<boolean> {
        const result = this.db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
        return result.changes > 0;
    }

    async restore(id: string): Promise<Task | null> {
        const result = this.db
            .prepare(
                'UPDATE tasks SET deleted_at = NULL, updated_at = ? WHERE id = ? AND deleted_at IS NOT NULL',
            )
            .run(this.clock.timestamp(), id);

        if (result.changes === 0) return null;
        return this.findById(id);
    }

    async findDeleted(maxAgeDays: number = PURGE_RETENTION_DAYS): Promise<Task[]> {
        // Note: the retention window is NOT applied here, matching
        // InMemoryTaskRepository -- findDeleted returns the full trash list;
        // only purgeDeleted enforces the cutoff.
        void maxAgeDays;
        return this.select('WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC');
    }

    async purgeDeleted(maxAgeDays: number = PURGE_RETENTION_DAYS): Promise<number> {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - maxAgeDays);
        const result = this.db
            .prepare('DELETE FROM tasks WHERE deleted_at IS NOT NULL AND deleted_at < ?')
            .run(cutoff.toISOString());
        return result.changes;
    }

    async count(): Promise<number> {
        const row = this.db
            .prepare('SELECT COUNT(*) AS n FROM tasks WHERE deleted_at IS NULL')
            .get() as { n: number } | null;
        return row?.n ?? 0;
    }

    async findRolloverCandidates(today: string): Promise<Task[]> {
        return this.select(
            `WHERE deleted_at IS NULL
             AND completed = 0
             AND rollover_enabled = 1
             AND recurring_task_id IS NULL
             AND date IS NOT NULL
             AND date < ?
             ORDER BY date ASC, created_at ASC`,
            [today],
        );
    }

    async rolloverTask(
        id: string,
        nextDate: string,
        originalScheduledDate: string,
        daysLate: number,
    ): Promise<Task | null> {
        const result = this.db
            .prepare(
                `UPDATE tasks SET date = ?, original_scheduled_date = ?, days_late = ?,
                 updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
            )
            .run(nextDate, originalScheduledDate, daysLate, this.clock.timestamp(), id);
        if (result.changes === 0) return null;
        return this.findById(id);
    }

    async findByRecurringTaskId(recurringTaskId: string): Promise<Task[]> {
        return this.select(
            'WHERE deleted_at IS NULL AND recurring_task_id = ? ORDER BY date ASC, created_at ASC',
            [recurringTaskId],
        );
    }

    async findChildren(parentId: string): Promise<Task[]> {
        return this.select('WHERE deleted_at IS NULL AND parent_id = ? ORDER BY created_at ASC', [
            parentId,
        ]);
    }

    private select(where: string, params: SQLQueryBindings[] = []): Task[] {
        const rows = this.db
            .prepare(`SELECT ${TASK_COLUMNS} FROM tasks ${where}`)
            .all(...params) as TaskRow[];
        return rows.map(mapTaskRow);
    }

    /**
     * Sequential numeric ids ("1", "2", ...), matching the in-memory adapter.
     * All ids in this schema are generated numeric strings, so the CAST is
     * safe; bun:sqlite is synchronous so there is no read-modify-write race.
     */
    private nextId(): string {
        const row = this.db
            .prepare('SELECT COALESCE(MAX(CAST(id AS INTEGER)), 0) + 1 AS next FROM tasks')
            .get() as { next: number };
        return String(row.next);
    }
}
