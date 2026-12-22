import type { Task } from '../types/task';

/** The sentinel date key for Someday tasks in grouped views (date is
 *  null for parked work; the projections need a string key). */
export const SOMEDAY_KEY = '__someday__';

/**
 * Group tasks into day sections (position order, children under their
 * parent).
 *
 * Order rules, one pass each:
 * - parents (parentId === null) sort by position (null = Infinity),
 *   then createdAt;
 * - a parent's children follow it immediately, in the same sorted
 *   order (indexed by parentId once, not re-scanned per parent);
 * - orphans -- children whose parent is not in this list (a
 *   soft-deleted parent) -- render in their own date group in sorted
 *   order via the placement sweep, after every anchored family.
 */
export function groupTasksByDate(tasks: Task[]): Map<string, Task[]> {
    const map = new Map<string, Task[]>();
    const sorted = [...tasks].sort((a, b) => {
        const posA = a.position ?? Infinity;
        const posB = b.position ?? Infinity;
        if (posA !== posB) return posA - posB;
        return a.createdAt.localeCompare(b.createdAt);
    });

    // Children indexed by parent in sorted order: one scan total.
    const childrenByParent = new Map<string, Task[]>();
    for (const task of sorted) {
        if (task.parentId === null) continue;
        const siblings = childrenByParent.get(task.parentId);
        if (siblings) siblings.push(task);
        else childrenByParent.set(task.parentId, [task]);
    }

    const groupFor = (key: string): Task[] => {
        let group = map.get(key);
        if (!group) {
            group = [];
            map.set(key, group);
        }
        return group;
    };

    const placed = new Set<string>();
    for (const task of sorted) {
        if (task.parentId !== null) continue;
        const key = task.date ?? SOMEDAY_KEY;
        const group = groupFor(key);
        group.push(task);
        placed.add(task.id);
        const children = childrenByParent.get(task.id);
        if (children) {
            for (const child of children) {
                group.push(child);
                placed.add(child.id);
            }
        }
    }

    // Orphan sweep: any child whose parent never placed.
    for (const task of sorted) {
        if (placed.has(task.id)) continue;
        groupFor(task.date ?? SOMEDAY_KEY).push(task);
        placed.add(task.id);
    }

    return map;
}
