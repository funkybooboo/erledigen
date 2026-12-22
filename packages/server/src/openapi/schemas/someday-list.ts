/**
 * SomedayList entity schemas (USER-16, ADR-011).
 */

import type { SomedayList } from '@erledigen/shared';
import { z } from 'zod';
import { registry } from '../registry';
import type { SchemaEquals } from './schema-parity';

export const SomedayListSchema = registry.register(
    'SomedayList',
    z
        .object({
            id: z.string(),
            tabId: z.string(),
            name: z.string(),
            position: z.number().int(),
            createdAt: z.string(),
        })
        .openapi('SomedayList'),
);

// Parity proof: the schema's output IS the shared SomedayList type.
export const _parity: SchemaEquals<typeof SomedayListSchema, SomedayList> = true;

export const CreateSomedayListSchema = registry.register(
    'CreateSomedayListInput',
    z
        .object({
            tabId: z.string().min(1),
            name: z.string().min(1).max(100),
            position: z.number().int().min(0),
        })
        .openapi('CreateSomedayListInput'),
);

export const UpdateSomedayListSchema = registry.register(
    'UpdateSomedayListInput',
    z
        .object({
            tabId: z.string().min(1).optional(),
            name: z.string().min(1).max(100).optional(),
            position: z.number().int().min(0).optional(),
        })
        .openapi('UpdateSomedayListInput'),
);
