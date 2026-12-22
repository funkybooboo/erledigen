import { describe } from 'bun:test';
import { NativeClock } from '@erledigen/shared';
import { InMemoryJobQueue } from './in-memory-job-queue';
import { runJobQueueContractTests } from './job-queue-contract';

function makeQueue(): InMemoryJobQueue {
    return new InMemoryJobQueue(new NativeClock());
}

describe('in-memory-job-queue', () => {
    runJobQueueContractTests(makeQueue);
});
