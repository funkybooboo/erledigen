import type { ConnectionStatus, Logger } from '@erledigen/shared';
import {
    isWsServerMessage,
    WS_PING_INTERVAL_MS,
    WS_RECONNECT_BASE_MS,
    WS_RECONNECT_MAX_MS,
    type WsClientMessage,
    type WsServerMessage,
} from '@erledigen/shared';

type MessageHandler = (message: WsServerMessage) => void;

/** The WebSocket client: constructed by the app container with its
 *  resolved URL and logger (the container owns all wiring; this module
 *  imports nothing from it). */
export class WebSocketService {
    private ws: WebSocket | null = null;
    private url: string;
    private clientId: string | null = null;
    private status: ConnectionStatus = 'disconnected';
    private reconnectAttempts = 0;
    private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    private pingTimer: ReturnType<typeof setInterval> | null = null;
    private messageHandlers: Set<MessageHandler> = new Set();
    private statusHandlers: Set<(status: ConnectionStatus) => void> = new Set();
    private intentionalDisconnect = false;
    private logger: Logger;

    /** `url` is the resolved ws(s):// endpoint; the container derives it
     *  from the same base-URL resolution the http client uses. */
    constructor(url: string, logger: Logger) {
        this.url = url;
        this.logger = logger;
    }

    connect(): void {
        if (this.status === 'connected' || this.status === 'connecting') return;
        this.intentionalDisconnect = false;
        this.setStatus('connecting');
        this.logger.debug('WebSocket connecting', { url: this.url });

        try {
            this.ws = new WebSocket(this.url);
            this.ws.onopen = this.handleOpen.bind(this);
            this.ws.onmessage = this.handleMessage.bind(this);
            this.ws.onclose = this.handleClose.bind(this);
            this.ws.onerror = this.handleError.bind(this);
        } catch (error) {
            this.logger.error('WebSocket construction failed', error);
            this.scheduleReconnect();
        }
    }

    disconnect(): void {
        this.intentionalDisconnect = true;
        this.cleanup();
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.setStatus('disconnected');
    }

    getClientId(): string | null {
        return this.clientId;
    }

    getStatus(): ConnectionStatus {
        return this.status;
    }

    onMessage(handler: MessageHandler): () => void {
        this.messageHandlers.add(handler);
        return () => {
            this.messageHandlers.delete(handler);
        };
    }

    /**
     * Subscribe to server messages, ignoring those originating from this
     * client (echoed back by the server). Unsubscribe via the returned fn.
     */
    onServerMessage(handler: MessageHandler): () => void {
        return this.onMessage(message => {
            if (message.originClientId === this.clientId) return;
            handler(message);
        });
    }

    onStatusChange(handler: (status: ConnectionStatus) => void): () => void {
        this.statusHandlers.add(handler);
        return () => {
            this.statusHandlers.delete(handler);
        };
    }

    send(message: WsClientMessage): void {
        if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(message));
        }
    }

    private handleOpen(): void {
        this.reconnectAttempts = 0;
        this.setStatus('connected');
        this.logger.debug('WebSocket connected');
        this.startPing();
    }

    private handleMessage(event: MessageEvent): void {
        // ADR-030: the inbound wire validates before any handler
        // sees the object. A frame that is not a message the shared
        // union describes is dropped with a warn -- it never reaches a
        // store handler wearing a type it did not earn.
        let parsed: unknown;
        try {
            parsed = JSON.parse(typeof event.data === 'string' ? event.data : '');
        } catch {
            this.logger.warn('Ignoring malformed WebSocket frame', { reason: 'not JSON' });
            return;
        }
        if (!isWsServerMessage(parsed)) {
            this.logger.warn('Ignoring unknown WebSocket message', {
                reason: 'failed the envelope/payload guard',
            });
            return;
        }
        const data: WsServerMessage = parsed;

        if (data.type === 'connection:ack') {
            this.clientId = data.payload.clientId;
            this.logger.debug('WebSocket acknowledged', { clientId: this.clientId });
        }

        for (const handler of this.messageHandlers) {
            handler(data);
        }
    }

    private handleClose(): void {
        this.stopPing();
        this.ws = null;

        if (!this.intentionalDisconnect) {
            this.logger.warn('WebSocket closed unexpectedly', {
                attempt: this.reconnectAttempts + 1,
            });
            this.scheduleReconnect();
        } else {
            this.logger.debug('WebSocket disconnected');
            this.setStatus('disconnected');
        }
    }

    private handleError(): void {
        this.stopPing();
        this.logger.error('WebSocket error');
        if (this.ws) {
            this.ws.close();
        }
    }

    private scheduleReconnect(): void {
        if (this.intentionalDisconnect) return;
        this.setStatus('reconnecting');

        const delay = Math.min(
            WS_RECONNECT_BASE_MS * 2 ** this.reconnectAttempts,
            WS_RECONNECT_MAX_MS,
        );
        this.reconnectAttempts++;
        this.logger.debug('WebSocket reconnect scheduled', { delayMs: delay });

        this.reconnectTimer = setTimeout(() => {
            this.connect();
        }, delay);
    }

    /** The 30s keepalive: the server treats ws:ping as a no-op (no
     *  reply), but the BYTES matter -- the receive resets Bun's idle
     *  timer and any proxy's, so the socket survives idle deployments.
     *  Without this, long-idle connections drop. */
    private startPing(): void {
        this.stopPing();
        this.pingTimer = setInterval(() => {
            this.send({ type: 'ws:ping' });
        }, WS_PING_INTERVAL_MS);
    }

    private stopPing(): void {
        if (this.pingTimer) {
            clearInterval(this.pingTimer);
            this.pingTimer = null;
        }
    }

    private cleanup(): void {
        this.stopPing();
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
    }

    private setStatus(status: ConnectionStatus): void {
        this.status = status;
        for (const handler of this.statusHandlers) {
            handler(status);
        }
    }
}
