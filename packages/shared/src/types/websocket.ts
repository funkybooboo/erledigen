import type { DayNote } from './day-note';
import type { Holiday } from './holiday';
import type { ImportResult } from './import';
import type { Project } from './project';
import type { SomedayList } from './someday-list';
import type { SomedayTab } from './someday-tab';
import type { Task } from './task';

/** Event type -> payload shape for every server-broadcast message.
 *  The single source of truth for both the WsServerMessage union below
 *  and the server-side typed EventBus publishes (a type alias, not an
 *  interface, so it satisfies the bus's Record<string, unknown> map
 *  constraint through TS implicit index signatures). */
export type WsServerEventMap = {
    'connection:ack': ConnectionAckPayload;
    'task:created': { task: Task };
    'task:updated': { task: Task };
    'task:deleted': { id: string };
    'task:restored': { task: Task };
    'tag:renamed': TagRenamedPayload;
    'tag:merged': TagMergedPayload;
    'tag:deleted': TagDeletedPayload;
    'project:created': { project: Project };
    'project:updated': { project: Project };
    'project:deleted': { id: string };
    'somedayTab:created': { tab: SomedayTab };
    'somedayTab:updated': { tab: SomedayTab };
    'somedayTab:deleted': { id: string };
    'somedayList:created': { list: SomedayList };
    'somedayList:updated': { list: SomedayList };
    'somedayList:deleted': { id: string };
    'holiday:created': { holiday: Holiday };
    'holiday:updated': { holiday: Holiday };
    'holiday:deleted': { id: string };
    /** One .ics import creating many holidays at once: the batch
     *  equivalent of holiday:created (per-row events would flood the
     *  broadcast for a typical yearly calendar). */
    'holidays:imported': { holidays: Holiday[] };
    'dayNote:created': { dayNote: DayNote };
    'dayNote:updated': { dayNote: DayNote };
    /** Day notes are addressed by their DATE, not their internal id --
     *  the same key the client uses to upsert and delete. */
    'dayNote:deleted': { date: string };
    'recurringTask:generated': RecurringTaskGeneratedPayload;
    /** Broadcast after a JSON restore replaced ALL application data
     *  (ADR-009): connected clients refetch everything they hold. */
    'data:restored': { restored: ImportResult['restored'] };
    'server:shutdown': ServerShutdownPayload;
};

export type WsServerEventType = keyof WsServerEventMap;

export type WsClientEventType = 'ws:ping';

/** One union member per event type -- structurally identical to the
 *  hand-written union this replaces, now derived from WsServerEventMap so
 *  the payload shapes can never drift from the map. */
export type WsServerMessage = {
    [K in WsServerEventType]: { type: K; payload: WsServerEventMap[K]; originClientId?: string };
}[WsServerEventType];

export interface WsClientMessage {
    type: WsClientEventType;
    payload?: Record<string, unknown>;
}

export type ConnectionStatus = 'connected' | 'connecting' | 'disconnected' | 'reconnecting';

export interface ConnectionAckPayload {
    clientId: string;
    serverTime: string;
}

export interface ServerShutdownPayload {
    reason: string;
    graceMs: number;
}

export interface TagRenamedPayload {
    from: string;
    to: string;
    updated: number;
}

export interface TagMergedPayload {
    sources: string[];
    target: string;
    updated: number;
}

export interface TagDeletedPayload {
    name: string;
    updated: number;
}

export interface RecurringTaskGeneratedPayload {
    tasks: Task[];
    recurringTaskId: string;
}

export const WS_RECONNECT_BASE_MS = 500;
export const WS_RECONNECT_MAX_MS = 10_000;
export const WS_PING_INTERVAL_MS = 30_000;

// ---------------------------------------------------------------------------
// Edge validator (ADR-030): the client's inbound wire guard. The
// envelope is checked strictly (known event type, record payload,
// optional string origin) plus one invariant line per event -- the
// id-like strings every handler of that event needs. The table is a
// Record over WsServerEventType, so the compiler FORCES a new event
// type to carry its invariant: the union and the guard finish each
// other's sentences.
//
// Deliberately NOT a full entity validation: payloads are whole
// entities the server publishes from validated domain objects;
// hand-duplicating the OpenAPI schemas here would be a drift risk
// bigger than the edge (see ADR-030, rejected alternative).
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
    return typeof value === 'string';
}

function isStringArray(value: unknown): value is string[] {
    return Array.isArray(value) && value.every(v => typeof v === 'string');
}

/** An entity-shaped payload member: a record carrying the string id
 *  every store handler keys on. */
function isEntityRef(value: unknown): boolean {
    return isRecord(value) && isString(value['id']);
}

const WS_PAYLOAD_INVARIANTS: {
    [K in WsServerEventType]: (payload: Record<string, unknown>) => boolean;
} = {
    'connection:ack': p => isString(p['clientId']) && isString(p['serverTime']),
    'task:created': p => isEntityRef(p['task']),
    'task:updated': p => isEntityRef(p['task']),
    'task:deleted': p => isString(p['id']),
    'task:restored': p => isEntityRef(p['task']),
    'tag:renamed': p =>
        isString(p['from']) && isString(p['to']) && typeof p['updated'] === 'number',
    'tag:merged': p =>
        isStringArray(p['sources']) && isString(p['target']) && typeof p['updated'] === 'number',
    'tag:deleted': p => isString(p['name']) && typeof p['updated'] === 'number',
    'project:created': p => isEntityRef(p['project']),
    'project:updated': p => isEntityRef(p['project']),
    'project:deleted': p => isString(p['id']),
    'somedayTab:created': p => isEntityRef(p['tab']),
    'somedayTab:updated': p => isEntityRef(p['tab']),
    'somedayTab:deleted': p => isString(p['id']),
    'somedayList:created': p => isEntityRef(p['list']),
    'somedayList:updated': p => isEntityRef(p['list']),
    'somedayList:deleted': p => isString(p['id']),
    'holiday:created': p => isEntityRef(p['holiday']),
    'holiday:updated': p => isEntityRef(p['holiday']),
    'holiday:deleted': p => isString(p['id']),
    'holidays:imported': p => Array.isArray(p['holidays']) && p['holidays'].every(isEntityRef),
    'dayNote:created': p => isRecord(p['dayNote']) && isString(p['dayNote']['date']),
    'dayNote:updated': p => isRecord(p['dayNote']) && isString(p['dayNote']['date']),
    'dayNote:deleted': p => isString(p['date']),
    'recurringTask:generated': p =>
        Array.isArray(p['tasks']) &&
        p['tasks'].every(isEntityRef) &&
        isString(p['recurringTaskId']),
    'data:restored': p => isRecord(p['restored']),
    'server:shutdown': p => isString(p['reason']) && typeof p['graceMs'] === 'number',
};

/** The client's inbound WS edge: true only for a message the shared
 *  union actually describes. Malformed frames are the caller's to
 *  drop (with a warn), never to cast through (ADR-030). */
export function isWsServerMessage(value: unknown): value is WsServerMessage {
    if (!isRecord(value)) return false;
    const type = value['type'];
    if (!isString(type) || !(type in WS_PAYLOAD_INVARIANTS)) return false;
    if ('originClientId' in value && !isString(value['originClientId'])) return false;
    const payload = value['payload'];
    if (!isRecord(payload)) return false;
    return WS_PAYLOAD_INVARIANTS[type as WsServerEventType](payload);
}
