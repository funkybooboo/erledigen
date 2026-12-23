/**
 * Task entity schemas -- used for both OpenAPI documentation and request validation.
 */

import type { Task } from '@erledigen/shared';
import { TASK_CONSTRAINTS } from '@erledigen/shared';
import { z } from 'zod';
import { registry } from '../registry';
import { HhMmTime } from './common';
import type { SchemaEquals } from './schema-parity';

// Compile-time parity (schema-parity.ts): the schemas below must prove
// their relation to the shared types -- entity output is exactly the
// shared entity; public inputs cover every shared field. Drift fails
// the build here, not a test run.

const ReminderSchema = z
    .object({
        time: z.string().openapi({ description: 'Reminder time in HH:MM format' }),
        channels: z.array(z.enum(['push', 'email'])),
    })
    .openapi({ description: 'Stub reminder field -- implemented in v2.2.0' });

export const TaskSchema = registry.register(
    'Task',
    z
        .object({
            id: z.string(),
            text: z
                .string()
                .min(TASK_CONSTRAINTS.MIN_TEXT_LENGTH)
                .max(TASK_CONSTRAINTS.MAX_TEXT_LENGTH),
            notes: z.string().nullable(),
            completed: z.boolean(),
            date: z
                .string()
                .nullable()
                .openapi({ description: 'ISO 8601 date (YYYY-MM-DD); null = Someday' }),
            createdAt: z.string(),
            updatedAt: z.string(),
            tags: z.array(z.string()),
            parentId: z.string().nullable(),
            rolloverEnabled: z.boolean(),
            somedayListId: z.string().nullable(),
            position: z.number().int().nullable(),
            state: z.enum(['ready', 'scheduled', 'done']).nullable(),
            routineId: z.string().nullable(),
            instanceDate: z.string().nullable(),
            originalScheduledDate: z.string().nullable(),
            daysLate: z.number().int(),
            dependsOn: z.string().nullable(),
            startTime: HhMmTime.nullable().openapi({ description: 'HH:MM format; null = all-day' }),
            endTime: HhMmTime.nullable().openapi({
                description: 'HH:MM format; null = all-day or open-ended',
            }),
            reminder: ReminderSchema.nullable(),
            deletedAt: z.string().nullable(),
        })
        .openapi('Task'),
);

// Parity proof: the schema's output IS the shared Task type.
export const _taskParity: SchemaEquals<typeof TaskSchema, Task> = true;

export const CreateTaskSchema = registry.register(
    'CreateTaskInput',
    z
        .object({
            text: z
                .string()
                .min(TASK_CONSTRAINTS.MIN_TEXT_LENGTH)
                .max(TASK_CONSTRAINTS.MAX_TEXT_LENGTH),
            // default(null): an omitted date means Someday, matching the
            // in-repo normalization and the CreateTaskInput contract.
            date: z.string().nullable().default(null),
            notes: z.string().nullable().optional(),
            tags: z.array(z.string()).optional(),
            parentId: z.string().nullable().optional(),
            somedayListId: z.string().nullable().optional(),
            position: z.number().int().nullable().optional(),
            afterTaskId: z.string().optional().openapi({
                description:
                    'Place the new task directly after this one (arrival placement, once; USER-27)',
            }),
            state: z.enum(['ready', 'scheduled', 'done']).nullable().optional(),
            startTime: HhMmTime.nullable().optional(),
            endTime: HhMmTime.nullable().optional(),
            rolloverEnabled: z.boolean().optional(),
            reminder: ReminderSchema.nullable().optional(),
        })
        .openapi('CreateTaskInput'),
);

export const UpdateTaskSchema = registry.register(
    'UpdateTaskInput',
    z
        .object({
            text: z
                .string()
                .min(TASK_CONSTRAINTS.MIN_TEXT_LENGTH)
                .max(TASK_CONSTRAINTS.MAX_TEXT_LENGTH)
                .optional(),
            completed: z.boolean().optional(),
            date: z.string().nullable().optional(),
            notes: z.string().nullable().optional(),
            tags: z.array(z.string()).optional(),
            parentId: z.string().nullable().optional(),
            somedayListId: z.string().nullable().optional(),
            position: z.number().int().nullable().optional(),
            afterTaskId: z.string().optional().openapi({
                description:
                    'Place the new task directly after this one (arrival placement, once; USER-27)',
            }),
            state: z.enum(['ready', 'scheduled', 'done']).nullable().optional(),
            startTime: HhMmTime.nullable().optional(),
            endTime: HhMmTime.nullable().optional(),
            rolloverEnabled: z.boolean().optional(),
            reminder: ReminderSchema.nullable().optional(),
        })
        .openapi('UpdateTaskInput'),
);

export const TaskQuerySchema = z.object({
    date: z.string().optional(),
    tag: z.string().optional(),
    completed: z
        .enum(['true', 'false'])
        .transform(v => v === 'true')
        .optional(),
    somedayListId: z.string().optional(),
    someday: z.enum(['true']).optional(),
    includeDeleted: z
        .enum(['true', 'false'])
        .transform(v => v === 'true')
        .optional(),
});
