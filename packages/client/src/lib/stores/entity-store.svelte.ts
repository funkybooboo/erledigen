/**
 * Generic CRUD store shared by the simple entity stores
 * (projects, someday-groups, recurring tasks).
 *
 * Holds a `$state` list of entities keyed by `id` and provides the common
 * fetchAll / create / update / remove flow with uniform null/boolean return
 * semantics and "keep current state on error" handling, plus the shared
 * WebSocket sync lifecycle (initWebSocket/destroyWebSocket; override
 * onServerMessage for entity events and onDataRestored for restore
 * handling). Subclasses:
 *   - expose a domain-specific read accessor (e.g. `get projects()` -> items)
 *   - may override `sort()` to impose a display order on fetched/created lists
 *
 * The concrete client services satisfy the `CrudService` contract structurally
 * and may carry additional methods beyond these four.
 */

import type { WsServerMessage } from '@erledigen/shared';
import { container } from '#lib/app/container.ts';
import { subscribeServerMessages } from './ws-sync';

interface CrudService<T extends { id: string }, CreateInput, UpdateInput> {
    getAll(): Promise<T[]>;
    create(input: CreateInput): Promise<T>;
    update(id: string, input: UpdateInput): Promise<T>;
    delete(id: string): Promise<void>;
}

export class EntityStore<T extends { id: string }, CreateInput, UpdateInput> {
    items = $state<T[]>([]);

    private logger = container.logger;

    #wsUnsubscribe: (() => void) | null = null;

    constructor(protected service: CrudService<T, CreateInput, UpdateInput>) {}

    /** Override to impose a display order on fetched/created lists. */
    protected sort(items: T[]): T[] {
        return items;
    }

    /** Log a swallowed operation failure -- these are silent to the UI, so
     *  the log is the only trace something went wrong. */
    protected logFailure(operation: string, error: unknown): void {
        this.logger.warn(`${operation} failed`, {
            service: this.service.constructor.name,
            error: error instanceof Error ? error.message : String(error),
        });
    }

    async fetchAll(): Promise<void> {
        try {
            this.items = this.sort(await this.service.getAll());
        } catch (error) {
            this.logFailure('fetchAll', error);
        }
    }

    async create(input: CreateInput): Promise<T | null> {
        try {
            const item = await this.service.create(input);
            this.items = this.sort([...this.items, item]);
            return item;
        } catch (error) {
            this.logFailure('create', error);
            return null;
        }
    }

    async update(id: string, input: UpdateInput): Promise<T | null> {
        try {
            const updated = await this.service.update(id, input);
            this.items = this.items.map(i => (i.id === id ? updated : i));
            return updated;
        } catch (error) {
            this.logFailure('update', error);
            return null;
        }
    }

    async remove(id: string): Promise<boolean> {
        try {
            await this.service.delete(id);
            this.items = this.items.filter(i => i.id !== id);
            return true;
        } catch (error) {
            this.logFailure('remove', error);
            return false;
        }
    }

    /**
     * Subscribe this store to server broadcasts. `data:restored`
     * (ADR-009) triggers a full refetch -- per-row events cannot describe
     * a wholesale replace; every other message goes to onServerMessage.
     */
    initWebSocket(): void {
        this.#wsUnsubscribe = subscribeServerMessages(
            () => this.onDataRestored(),
            message => this.onServerMessage(message),
        );
    }

    /** Override to ingest entity-specific events (created/updated/deleted). */
    protected onServerMessage(_message: WsServerMessage): void {}

    /** Override for restore handling beyond the default full refetch
     *  (e.g. dropping a keyed stats cache). */
    protected onDataRestored(): void {
        this.fetchAll();
    }

    destroyWebSocket(): void {
        this.#wsUnsubscribe?.();
        this.#wsUnsubscribe = null;
    }

    /**
     * Replace `item` in place if its id is already present, otherwise append.
     * Use this for `*:created`/`*:restored` WebSocket handlers so an event
     * echoed back to the originating client (self-filter race, missing
     * X-Client-ID, reconnect id churn) can't duplicate the id and trip
     * Svelte's each_key_duplicate, which aborts the whole each-block render.
     */
    protected upsert(item: T): void {
        this.items = upsertById(this.items, item);
    }
}

/**
 * The shared WS-ingest guard behind EntityStore.upsert, exported so
 * non-EntityStore stores (the task store) apply the exact same rule:
 * replace in place when the id is present, append when it is not.
 */
export function upsertById<T extends { id: string }>(items: T[], item: T): T[] {
    return items.some(i => i.id === item.id)
        ? items.map(i => (i.id === item.id ? item : i))
        : [...items, item];
}
