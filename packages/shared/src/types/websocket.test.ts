import { describe, expect, test } from 'bun:test';
import type { WsServerEventType } from './websocket';
import { isWsServerMessage } from './websocket';

const NOW = '2026-12-23T00:00:00.000Z';

/** One minimal VALID payload per event type -- exactly the fields the
 *  guard's invariant line requires, nothing more (the guard checks
 *  invariants, not full entities; the map's real shapes are proven
 *  elsewhere). The Record over WsServerEventType keeps the table
 *  exhaustive: a new event type fails compilation until it has a
 *  line here AND an invariant in the guard. */
const VALID_BY_EVENT: { [K in WsServerEventType]: unknown } = {
    'connection:ack': { clientId: 'c1', serverTime: NOW },
    'task:created': { task: entity() },
    'task:updated': { task: entity() },
    'task:deleted': { id: 't1' },
    'task:restored': { task: entity() },
    'tag:renamed': { from: 'a', to: 'b', updated: 3 },
    'tag:merged': { sources: ['a', 'b'], target: 'c', updated: 2 },
    'tag:deleted': { name: 'a', updated: 1 },
    'project:created': { project: entity() },
    'project:updated': { project: entity() },
    'project:deleted': { id: 'p1' },
    'somedayTab:created': { tab: entity() },
    'somedayTab:updated': { tab: entity() },
    'somedayTab:deleted': { id: 'tab1' },
    'somedayList:created': { list: entity() },
    'somedayList:updated': { list: entity() },
    'somedayList:deleted': { id: 'l1' },
    'holiday:created': { holiday: entity() },
    'holiday:updated': { holiday: entity() },
    'holiday:deleted': { id: 'h1' },
    'holidays:imported': { holidays: [entity(), entity()] },
    'dayNote:created': { dayNote: { date: '2026-12-23', body: 'x' } },
    'dayNote:updated': { dayNote: { date: '2026-12-23', body: 'x' } },
    'dayNote:deleted': { date: '2026-12-23' },
    'recurringTask:generated': { tasks: [entity()], recurringTaskId: 'r1' },
    'data:restored': { restored: { tasks: 1 } },
    'server:shutdown': { reason: 'restart', graceMs: 100 },
};

function entity(): { id: string } {
    return { id: 'e1' };
}

describe('isWsServerMessage (ADR-030: the client wire edge validates)', () => {
    test('accepts a valid message for EVERY event type', () => {
        for (const type of Object.keys(VALID_BY_EVENT) as WsServerEventType[]) {
            const message = { type, payload: VALID_BY_EVENT[type] };
            expect(isWsServerMessage(message)).toBe(true);
        }
    });

    test('accepts an optional string originClientId', () => {
        expect(
            isWsServerMessage({
                type: 'task:deleted',
                payload: { id: 't1' },
                originClientId: 'c9',
            }),
        ).toBe(true);
    });

    test('rejects non-records and missing parts', () => {
        expect(isWsServerMessage(null)).toBe(false);
        expect(isWsServerMessage('hello')).toBe(false);
        expect(isWsServerMessage({ type: 'task:deleted' })).toBe(false);
        expect(isWsServerMessage({ payload: { id: 't1' } })).toBe(false);
    });

    test('rejects an unknown event type', () => {
        expect(isWsServerMessage({ type: 'task:exploded', payload: { id: 't1' } })).toBe(false);
    });

    test('rejects a non-string originClientId', () => {
        expect(
            isWsServerMessage({ type: 'task:deleted', payload: { id: 't1' }, originClientId: 7 }),
        ).toBe(false);
    });

    test('rejects an entity payload without its id invariant', () => {
        expect(isWsServerMessage({ type: 'task:created', payload: { task: { text: 'x' } } })).toBe(
            false,
        );
    });

    test('rejects a deleted payload without its id', () => {
        expect(isWsServerMessage({ type: 'holiday:deleted', payload: {} })).toBe(false);
    });

    test('rejects a batch payload whose members lack ids', () => {
        expect(
            isWsServerMessage({
                type: 'holidays:imported',
                payload: { holidays: [{ name: 'x' }] },
            }),
        ).toBe(false);
    });

    test('rejects a dayNote payload without its date key', () => {
        expect(isWsServerMessage({ type: 'dayNote:created', payload: { dayNote: {} } })).toBe(
            false,
        );
    });
});
