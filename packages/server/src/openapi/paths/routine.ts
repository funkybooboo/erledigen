/**
 * OpenAPI path registrations: routine tasks (templates, generation, stats).
 *
 * Importing this module registers these paths with the registry
 * (side-effect module; openapi/spec.ts imports it for that).
 */

import { z } from 'zod';
import { registry } from '../registry';
import {
    AdoptTaskAsRoutineSchema,
    CreateRoutineSchema,
    GenerateInstancesSchema,
    ReshapeFutureSchema,
    RoutineSchema,
    RoutineStatsWithHistorySchema,
    UpdateRoutineSchema,
} from '../schemas/routine';
import { TaskSchema } from '../schemas/task';
import {
    deleteSuccessResponse,
    idParams,
    notFoundResponse,
    validationErrorResponse,
} from './common';

// -- Routine Tasks ------------------------------------------------------------

const routineDataResponse = {
    description: 'Routine task',
    content: {
        'application/json': { schema: z.object({ data: RoutineSchema }) },
    },
} as const;

registry.registerPath({
    method: 'get',
    path: '/api/routines',
    summary: 'List routine task templates',
    operationId: 'listRoutines',
    responses: {
        200: {
            description: 'List of routine tasks',
            content: {
                'application/json': {
                    schema: z.object({ data: z.array(RoutineSchema) }),
                },
                'text/plain': { schema: z.string() },
            },
        },
    },
});

registry.registerPath({
    method: 'post',
    path: '/api/routines',
    summary: 'Create a routine task template',
    operationId: 'createRoutine',
    request: {
        body: {
            required: true,
            content: { 'application/json': { schema: CreateRoutineSchema } },
        },
    },
    responses: {
        201: routineDataResponse,
        400: validationErrorResponse,
    },
});

registry.registerPath({
    method: 'post',
    path: '/api/routines/adopt',
    summary:
        'Adopt an existing task as the first instance of a new template (the Make routine toggle)',
    operationId: 'adoptTaskAsRoutine',
    description:
        'Creates a template from the task (text/notes/tags/rollover), stamps the task itself as the template first instance (never deleted or duplicated), and generates the remaining occurrences from the schedule start (the task date, or today for a Someday task). Rejects 409 when the task already belongs to a template.',
    request: {
        body: {
            required: true,
            content: { 'application/json': { schema: AdoptTaskAsRoutineSchema } },
        },
    },
    responses: {
        201: {
            description: 'The new template, the stamped task, and the generated instances',
            content: {
                'application/json': {
                    schema: z.object({
                        data: z.object({
                            routine: RoutineSchema,
                            task: TaskSchema,
                            tasks: z.array(TaskSchema),
                        }),
                    }),
                },
            },
        },
        400: validationErrorResponse,
        404: notFoundResponse,
    },
});

registry.registerPath({
    method: 'get',
    path: '/api/routines/{id}',
    summary: 'Get a routine task by ID',
    operationId: 'getRoutine',
    request: { params: idParams },
    responses: {
        200: routineDataResponse,
        404: notFoundResponse,
    },
});

registry.registerPath({
    method: 'put',
    path: '/api/routines/{id}',
    summary: 'Update a routine task template',
    operationId: 'updateRoutine',
    request: {
        params: idParams,
        body: {
            required: true,
            content: { 'application/json': { schema: UpdateRoutineSchema } },
        },
    },
    responses: {
        200: routineDataResponse,
        404: notFoundResponse,
    },
});

registry.registerPath({
    method: 'delete',
    path: '/api/routines/{id}',
    summary: 'Delete a routine task template',
    operationId: 'deleteRoutine',
    request: { params: idParams },
    responses: {
        200: deleteSuccessResponse('Routine task deleted'),
        404: notFoundResponse,
    },
});

registry.registerPath({
    method: 'post',
    path: '/api/routines/{id}/generate',
    summary: 'Generate task instances for a date range',
    operationId: 'generateRoutineInstances',
    request: {
        params: idParams,
        body: {
            required: true,
            content: { 'application/json': { schema: GenerateInstancesSchema } },
        },
    },
    responses: {
        200: {
            description: 'Generated task instances',
            content: {
                'application/json': { schema: z.object({ data: z.array(TaskSchema) }) },
            },
        },
        400: validationErrorResponse,
        404: notFoundResponse,
    },
});

registry.registerPath({
    method: 'post',
    path: '/api/routines/generate-all',
    summary: 'Generate missing instances for every template in a date range',
    operationId: 'generateAllRoutineInstances',
    request: {
        body: {
            required: true,
            content: { 'application/json': { schema: GenerateInstancesSchema } },
        },
    },
    responses: {
        200: {
            description:
                'Templates that created new instances (idempotent; existing instances are untouched)',
            content: {
                'application/json': {
                    schema: z.object({
                        data: z.array(
                            z.object({
                                routineId: z.string(),
                                tasks: z.array(TaskSchema),
                            }),
                        ),
                    }),
                },
            },
        },
        400: validationErrorResponse,
    },
});

registry.registerPath({
    method: 'post',
    path: '/api/routines/{id}/reshape',
    summary: 'Reshape the future: delete uncompleted instances from a date on and regenerate',
    operationId: 'reshapeRoutineFuture',
    request: {
        params: idParams,
        body: {
            required: true,
            content: { 'application/json': { schema: ReshapeFutureSchema } },
        },
    },
    responses: {
        200: {
            description:
                'The reshape result: uncompleted instances removed, instances regenerated on the saved schedule',
            content: {
                'application/json': {
                    schema: z.object({
                        data: z.object({
                            removed: z.array(TaskSchema),
                            created: z.array(TaskSchema),
                        }),
                    }),
                },
            },
        },
        400: validationErrorResponse,
        404: notFoundResponse,
    },
});

registry.registerPath({
    method: 'get',
    path: '/api/routines/{id}/stats',
    summary:
        'Streak stats for one template (recomputed from its instances on read), plus the completedDates heatmap history',
    operationId: 'getRoutineStats',
    request: { params: idParams },
    responses: {
        200: {
            description: 'Streak stats',
            content: {
                'application/json': {
                    schema: z.object({ data: RoutineStatsWithHistorySchema }),
                },
            },
        },
        404: notFoundResponse,
    },
});
