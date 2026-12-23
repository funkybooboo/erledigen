import type {
    AdoptTaskAsRoutineInput,
    AdoptTaskAsRoutineResult,
    CreateRoutineInput,
    ReshapeFutureResult,
    Routine,
    RoutineStatsWithHistory,
    Task,
    UpdateRoutineInput,
} from '@erledigen/shared';
import { SvelteMap } from 'svelte/reactivity';
import { container } from '#lib/app/container.ts';
import { EntityStore } from './entity-store.svelte';

class RoutineStore extends EntityStore<Routine, CreateRoutineInput, UpdateRoutineInput> {
    constructor() {
        super(container.routineService);
    }

    get routines(): Routine[] {
        // The cards render in their order (USER-23): position first,
        // creation order settling ties from pre-018 rows.
        return [...this.items].sort((a, b) => a.position - b.position);
    }

    /** Streak stats by routine id (plus the completedDates heatmap
     *  history), fetched for the Routines modal. SvelteMap (not
     *  $state< Map >): Svelte 5 only deep-proxies plain objects/arrays,
     *  so Map.set on a raw Map would never re-render the modal. SvelteMap
     *  tracks reads of .get() so entries appearing later update the
     *  badge. */

    /** Rewrite the card order (USER-23): positions become 1..n from the
     *  given id order. One update call per moved routine -- the modal
     *  reorders one card at a time. */
    async reorder(orderedIds: string[]): Promise<void> {
        await Promise.all(orderedIds.map((id, index) => this.update(id, { position: index + 1 })));
    }

    /** Pause or resume: paused routines generate nothing; their
     *  instances stay real tasks (USER-23). */
    async setPaused(id: string, paused: boolean): Promise<Routine | null> {
        return this.update(id, { paused });
    }
    stats = new SvelteMap<string, RoutineStatsWithHistory>();

    /** A restore replaced every table (ADR-009): refetch the templates
     *  and drop the stats map -- its keys belong to the pre-restore
     *  routine ids. */
    protected override onDataRestored(): void {
        this.fetchAll();
        this.stats.clear();
    }

    /** Fetch (or refresh) stats for the given routine ids. Failures leave
     *  existing entries untouched -- the modal just shows what it has. */
    async fetchStats(ids: string[]): Promise<void> {
        await Promise.all(
            ids.map(async id => {
                try {
                    const stats = await container.routineService.getStats(id);
                    this.stats.set(id, stats);
                } catch (error) {
                    // keep whatever we already have for this id
                    this.logFailure('fetchStats', error);
                }
            }),
        );
    }

    /**
     * Promote an existing task to a routine routine via the adopt
     * endpoint (the Make routine toggle). Returns the template, the
     * stamped task, and the generated instances, or null on failure.
     * The template joins this store; the caller ingests the returned
     * tasks into taskStore (mirrors createAndGenerate -- the WS
     * broadcast skips the triggering client).
     */
    async adopt(input: AdoptTaskAsRoutineInput): Promise<AdoptTaskAsRoutineResult | null> {
        try {
            const result = await container.routineService.adopt(input);
            this.items = [...this.items, result.routine];
            return result;
        } catch (error) {
            this.logFailure('adopt', error);
            return null;
        }
    }

    /**
     * Create a routine and immediately materialize its instances through
     * `endDate`. Returns null when creation fails. Callers ingest the
     * returned tasks into taskStore (the WS broadcast skips the client
     * that triggered the generate).
     */
    async createAndGenerate(
        input: CreateRoutineInput,
        endDate: string,
    ): Promise<{ routine: Routine; tasks: Task[] } | null> {
        const routine = await this.create(input);
        if (!routine) return null;

        let tasks: Task[] = [];
        try {
            tasks = await container.routineService.generate(routine.id, routine.startDate, endDate);
        } catch (error) {
            // Creation succeeded; generation can be retried by scrolling.
            this.logFailure('generate', error);
        }
        return { routine, tasks };
    }

    /**
     * Reshape the future (USER-24): the server deletes the template's
     * uncompleted instances from the date on and regenerates on the
     * saved schedule. The caller ingests the created and discards the
     * removed locally (the broadcast skips this client).
     */
    async reshape(id: string, fromDate: string): Promise<ReshapeFutureResult | null> {
        try {
            return await container.routineService.reshape(id, fromDate);
        } catch (error) {
            this.logFailure('reshape', error);
            return null;
        }
    }

    /**
     * Ensure instances exist for every routine in a date range (idempotent
     * server-side). Returns the newly created tasks, if any.
     */
    async ensureInstances(startDate: string, endDate: string): Promise<Task[]> {
        try {
            const generated = await container.routineService.generateAll(startDate, endDate);
            return generated.flatMap(g => g.tasks);
        } catch (error) {
            this.logFailure('generateAll', error);
            return [];
        }
    }
}

export const routineStore = new RoutineStore();
