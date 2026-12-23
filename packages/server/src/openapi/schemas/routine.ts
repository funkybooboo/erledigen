/**
 * Routine entity schemas.
 */

import type { Routine } from '@erledigen/shared';
import { MONTH_WEEK_ORDINAL_VALUES, ROUTINE_MAX_TIMES } from '@erledigen/shared';
import { z } from 'zod';
import { registry } from '../registry';
import { IsoDate } from './common';
import type { SchemaEquals } from './schema-parity';

/** 24h clock time, "HH:MM". */
const TimeHHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** Weekday numbers, 0 = Sunday (0-6). */
const DaysOfWeek = z.array(z.number().int().min(0).max(6));

export const RoutineSchema = registry.register(
    'Routine',
    z
        .object({
            id: z.string(),
            text: z.string().min(1).max(500),
            notes: z.string().nullable(),
            tags: z.array(z.string()),
            frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
            interval: z.number().int().min(1).openapi({ description: 'e.g. 2 = every 2 weeks' }),
            daysOfWeek: DaysOfWeek.nullable().openapi({
                description:
                    'Weekdays (0-6, 0 = Sunday) the schedule lands on; null = any day. [1,2,3,4,5] = weekdays, [0,6] = weekends',
            }),
            dayOfMonth: z.number().int().min(1).max(31).nullable().openapi({
                description: '1-31 for monthly recurrence',
            }),
            startDate: IsoDate,
            endDate: IsoDate.nullable(),
            rolloverEnabled: z.boolean(),
            times: z.array(TimeHHMM).max(ROUTINE_MAX_TIMES).openapi({
                description:
                    'Times of day (24h HH:MM) instances land at; empty = untimed; one instance per time (USER-21)',
            }),
            endTime: TimeHHMM.nullable().openapi({
                description: 'A range end; every timed instance runs to this (USER-21)',
            }),
            monthWeekOrdinal: z.enum(MONTH_WEEK_ORDINAL_VALUES).nullable().openapi({
                description:
                    'Monthly ordinal-weekday rule (first/last friday of the month, USER-21)',
            }),
            position: z
                .number()
                .int()
                .openapi({ description: 'The card order in the Routines modal (USER-23)' }),
            paused: z.boolean().openapi({
                description: 'Paused: generation stops; instances stay real tasks (USER-23)',
            }),
            createdAt: z.string(),
            updatedAt: z.string(),
        })
        .openapi('Routine'),
);

// Parity proof: the schema's output IS the shared Routine type.
export const _parity: SchemaEquals<typeof RoutineSchema, Routine> = true;

export const CreateRoutineSchema = registry.register(
    'CreateRoutineInput',
    z
        .object({
            text: z.string().min(1).max(500),
            frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
            startDate: IsoDate,
            notes: z.string().nullable().optional(),
            tags: z.array(z.string()).optional(),
            interval: z.number().int().min(1).optional(),
            daysOfWeek: DaysOfWeek.nullable().optional(),
            dayOfMonth: z.number().int().min(1).max(31).nullable().optional(),
            endDate: IsoDate.nullable().optional(),
            rolloverEnabled: z.boolean().optional(),
            times: z.array(TimeHHMM).max(ROUTINE_MAX_TIMES).optional(),
            endTime: TimeHHMM.nullable().optional(),
            monthWeekOrdinal: z.enum(MONTH_WEEK_ORDINAL_VALUES).nullable().optional(),
        })
        .openapi('CreateRoutineInput'),
);

export const UpdateRoutineSchema = registry.register(
    'UpdateRoutineInput',
    CreateRoutineSchema.partial()
        .extend({
            // The card order (server-assigned at create) and the pause
            // are update-only (USER-23).
            position: z.number().int().min(0).optional(),
            paused: z.boolean().optional(),
        })
        .openapi('UpdateRoutineInput'),
);

/** POST /api/routines/adopt: promote an existing task to the
 *  first instance of a new template. text/notes/tags/rollover and the
 *  schedule start all come from the task server-side. */
export const AdoptTaskAsRoutineSchema = registry.register(
    'AdoptTaskAsRoutineInput',
    z
        .object({
            taskId: z.string().min(1),
            frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
            interval: z.number().int().min(1).optional(),
            daysOfWeek: DaysOfWeek.nullable().optional(),
            dayOfMonth: z.number().int().min(1).max(31).nullable().optional(),
            endDate: IsoDate.nullable().optional(),
            times: z.array(TimeHHMM).max(ROUTINE_MAX_TIMES).optional(),
            endTime: TimeHHMM.nullable().optional(),
            monthWeekOrdinal: z.enum(MONTH_WEEK_ORDINAL_VALUES).nullable().optional(),
        })
        .openapi('AdoptTaskAsRoutineInput'),
);

export const GenerateInstancesSchema = registry.register(
    'GenerateInstancesInput',
    z
        .object({
            startDate: IsoDate.openapi({ description: 'ISO 8601 date (YYYY-MM-DD)' }),
            endDate: IsoDate.openapi({ description: 'ISO 8601 date (YYYY-MM-DD)' }),
        })
        .openapi('GenerateInstancesInput'),
);

/** POST /api/routines/:id/reshape: delete the uncompleted future and
 *  regenerate on the saved schedule (USER-24). */
export const ReshapeFutureSchema = registry.register(
    'ReshapeFutureInput',
    z
        .object({
            startDate: IsoDate.openapi({
                description: 'Reshape from this date on (ISO 8601, YYYY-MM-DD)',
            }),
        })
        .openapi('ReshapeFutureInput'),
);

const RoutineStatsSchema = registry.register(
    'RoutineStats',
    z
        .object({
            routineId: z.string(),
            currentStreak: z.number().int().min(0),
            longestStreak: z.number().int().min(0),
            totalCompletions: z.number().int().min(0),
            lastCompletedDate: IsoDate.nullable(),
        })
        .openapi('RoutineStats'),
);

/** The stats endpoint response: aggregates plus the derived heatmap
 *  history (completedDates is recomputed on read, never persisted).
 *  .extend() on the registered schema returns a plain ZodObject, so
 *  the extension re-registers cleanly as its own component. */
export const RoutineStatsWithHistorySchema = registry.register(
    'RoutineStatsWithHistory',
    RoutineStatsSchema.extend({
        completedDates: z.array(IsoDate),
    }).openapi('RoutineStatsWithHistory'),
);
