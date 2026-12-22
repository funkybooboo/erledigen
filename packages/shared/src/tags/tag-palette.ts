import type { TagColorId, TagKind } from '../types/user-preferences';

/**
 * The tag palette and its shared vocabulary: colors, default
 * kinds, the kind map, and the priority tags.
 */

/** The tag color palette (USER-4), in assignment order: auto-assignment
 *  walks this list picking the color already used by the fewest tags, so
 *  the ORDER decides ties. The ids are the tagColors map values and the
 *  --tag-<id> CSS token names. */
export const TAG_COLORS = [
    'coral',
    'amber',
    'lime',
    'sage',
    'sky',
    'violet',
    'rose',
    'slate',
] as const satisfies readonly TagColorId[];

export const DEFAULT_TAG_KINDS: TagKind[] = [
    {
        id: 'priority',
        name: 'Priority',
        behavior: 'single',
        prefix: null,
        sortOrder: 0,
        color: null,
    },
    {
        id: 'project',
        name: 'Project',
        behavior: 'single',
        prefix: 'project:',
        sortOrder: 1,
        color: null,
    },
];

export const DEFAULT_TAG_KIND_MAP: Record<string, string> = {
    p1: 'priority',
    p2: 'priority',
    p3: 'priority',
};

/** The priority tags, highest priority first (p1 ranks above p2).
 *  Shared by the client's priority sort/toggle logic and the CSV
 *  adapters' priority column; DEFAULT_TAG_KIND_MAP above maps each of
 *  these to the 'priority' tag kind. */
export const PRIORITY_TAGS: readonly string[] = ['p1', 'p2', 'p3'];
