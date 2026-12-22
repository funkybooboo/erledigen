/**
 * SQLite connection wrapper (see ADR-001)
 *
 * Opens the database file, enables WAL for a long-lived server process, and
 * runs pending migrations before anything else touches the schema. A single
 * connection is shared by all Sqlite* repositories -- bun:sqlite is
 * synchronous, so no pooling is needed for single-user workloads.
 */

import { Database } from 'bun:sqlite';
import { mkdirSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { runMigrations } from './migration-runner';

export class SqliteConnection {
    public readonly db: Database;
    public readonly dbPath: string;

    /**
     * @param dbPath - File path to the database, or ':memory:' for an
     *   ephemeral in-file-system database (used by tests)
     */
    constructor(dbPath: string) {
        this.dbPath = dbPath;
        if (dbPath !== ':memory:') {
            mkdirSync(dirname(dbPath), { recursive: true });
        }
        this.db = new Database(dbPath);
        // WAL survives process crashes better and keeps reads fast while a
        // write is in flight. No-op (returns 'memory') for :memory: dbs.
        this.db.exec('PRAGMA journal_mode = WAL;');
        runMigrations(this.db);
    }

    close(): void {
        this.db.close();
    }

    /** Run `fn` inside one SQLite transaction (commit on success, roll
     *  back on throw). Used by the restore path (ADR-009) so a failed
     *  import never leaves half-replaced tables. bun:sqlite nests these
     *  via savepoints when repositories already wrap their own writes. */
    transaction<T>(fn: () => T): T {
        return this.db.transaction(fn)();
    }

    /** Size of the database file in bytes, or null when the database is
     *  in-memory (health endpoint and db_size_bytes gauge, ADR-005). */
    sizeBytes(): number | null {
        if (this.dbPath === ':memory:') return null;
        try {
            return statSync(this.dbPath).size;
        } catch {
            return null;
        }
    }
}
