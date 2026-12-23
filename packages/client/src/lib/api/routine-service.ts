import type { HttpClient, ReshapeFutureResult, Task } from '@erledigen/shared';
import {
    type AdoptTaskAsRoutineInput,
    type AdoptTaskAsRoutineResult,
    API_ROUTES,
    type ApiResponse,
    type CreateRoutineInput,
    type Routine,
    type RoutineStatsWithHistory,
    type UpdateRoutineInput,
} from '@erledigen/shared';

/** Instances generated for one template by the generate-all endpoint. */
export interface GeneratedForTemplate {
    routineId: string;
    tasks: Task[];
}

export class RoutineService {
    constructor(private http: HttpClient) {}

    async getAll(): Promise<Routine[]> {
        const response = await this.http.get<ApiResponse<Routine[]>>(API_ROUTES.ROUTINES);
        return response.data;
    }

    async create(input: CreateRoutineInput): Promise<Routine> {
        const response = await this.http.post<ApiResponse<Routine>>(API_ROUTES.ROUTINES, input);
        return response.data;
    }

    async update(id: string, input: UpdateRoutineInput): Promise<Routine> {
        const response = await this.http.put<ApiResponse<Routine>>(
            API_ROUTES.ROUTINE_BY_ID(id),
            input,
        );
        return response.data;
    }

    async delete(id: string): Promise<void> {
        await this.http.delete<ApiResponse<{ id: string }>>(API_ROUTES.ROUTINE_BY_ID(id));
    }

    /** Generate missing instances for one template in a date range. */
    async generate(id: string, startDate: string, endDate: string): Promise<Task[]> {
        const response = await this.http.post<ApiResponse<Task[]>>(
            API_ROUTES.ROUTINE_GENERATE(id),
            { startDate, endDate },
        );
        return response.data;
    }

    /** Reshape the future (USER-24): the server deletes the template's
     *  uncompleted instances from the date on and regenerates them on
     *  the saved schedule. Completed history is never touched. */
    async reshape(id: string, startDate: string): Promise<ReshapeFutureResult> {
        const response = await this.http.post<ApiResponse<ReshapeFutureResult>>(
            API_ROUTES.ROUTINE_RESHAPE(id),
            { startDate },
        );
        return response.data;
    }

    /** Adopt an existing task as the first instance of a new template
     *  (the Make routine toggle in the task detail modal). Returns the
     *  new template, the stamped task, and the generated instances. */
    async adopt(input: AdoptTaskAsRoutineInput): Promise<AdoptTaskAsRoutineResult> {
        const response = await this.http.post<ApiResponse<AdoptTaskAsRoutineResult>>(
            API_ROUTES.ROUTINES_ADOPT,
            input,
        );
        return response.data;
    }

    /** Streak stats for one template (recomputed server-side on read),
     *  including the completedDates heatmap history. */
    async getStats(id: string): Promise<RoutineStatsWithHistory> {
        const response = await this.http.get<ApiResponse<RoutineStatsWithHistory>>(
            API_ROUTES.ROUTINE_STATS(id),
        );
        return response.data;
    }

    /**
     * Generate missing instances for every template in a date range.
     * Idempotent server-side; returns only templates with new instances.
     */
    async generateAll(startDate: string, endDate: string): Promise<GeneratedForTemplate[]> {
        const response = await this.http.post<ApiResponse<GeneratedForTemplate[]>>(
            API_ROUTES.ROUTINES_GENERATE_ALL,
            { startDate, endDate },
        );
        return response.data;
    }
}
