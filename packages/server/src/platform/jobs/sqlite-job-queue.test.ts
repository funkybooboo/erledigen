import { describe } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { SqliteConnection } from '../db/sqlite-connection';
import { runJobQueueContractTests } from './job-queue-contract';
import { SqliteJobQueue } from './sqlite-job-queue';

// Fresh :memory: database per test: full isolation, no file cleanup.
function makeQueue(): SqliteJobQueue {
    const connection = new SqliteConnection(':memory:');
    return new SqliteJobQueue(connection.db, new NativeClock());
}

describe('sqlite-job-queue', () => {
    runJobQueueContractTests(makeQueue);
});
