import { describe, expect, test } from 'bun:test';
import type { Logger, WsServerMessage } from '@erledigen/shared';

import { WebSocketService } from './websocket-service';

/** Capturing logger: the warns are the proof a malformed frame was
 *  dropped WITH a diagnosis, not silently. */
function makeLogger() {
    const warns: string[] = [];
    const logger: Logger = {
        debug: () => {},
        info: () => {},
        warn: (message: string) => void warns.push(message),
        error: () => {},
    };
    return { warns, logger };
}

describe('WebSocketService.handleMessage (ADR-030: the wire edge validates)', () => {
    function makeHarness() {
        const { warns, logger } = makeLogger();
        const service = new WebSocketService('ws://unused-in-this-test', logger);
        const received: WsServerMessage[] = [];
        service.onMessage(message => received.push(message));
        // The private seam, reached the way the runtime reaches it:
        // the browser WebSocket onmessage event, shape-simplified to
        // the one field the handler reads.
        const deliver = (data: string): void => {
            const seam = service as unknown as { handleMessage(event: { data: string }): void };
            seam.handleMessage({ data });
        };
        return { service, received, warns, deliver };
    }

    test('a valid message reaches the handlers, exactly once', () => {
        const { received, deliver } = makeHarness();
        deliver(JSON.stringify({ type: 'task:deleted', payload: { id: 't1' } }));
        expect(received).toEqual([{ type: 'task:deleted', payload: { id: 't1' } }]);
    });

    test('an unknown event type is dropped with a warn, never handled', () => {
        const { received, warns, deliver } = makeHarness();
        deliver(JSON.stringify({ type: 'task:exploded', payload: { id: 't1' } }));
        expect(received).toEqual([]);
        expect(warns.length).toBe(1);
        expect(warns[0]).toContain('unknown WebSocket message');
    });

    test('a known event with a junk payload is dropped, never handled', () => {
        const { received, warns, deliver } = makeHarness();
        deliver(JSON.stringify({ type: 'task:created', payload: { task: { text: 'x' } } }));
        expect(received).toEqual([]);
        expect(warns.length).toBe(1);
    });

    test('a non-JSON frame is dropped with a warn, never handled', () => {
        const { received, warns, deliver } = makeHarness();
        deliver('not json at all');
        expect(received).toEqual([]);
        expect(warns.length).toBe(1);
        expect(warns[0]).toContain('malformed WebSocket frame');
    });

    test('the connection ack still captures the clientId', () => {
        const { service, deliver } = makeHarness();
        deliver(
            JSON.stringify({
                type: 'connection:ack',
                payload: { clientId: 'c42', serverTime: '2026-12-23T00:00:00.000Z' },
            }),
        );
        expect((service as unknown as { clientId: string | null }).clientId).toBe('c42');
    });
});
