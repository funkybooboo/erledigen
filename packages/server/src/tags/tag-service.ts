import type { TaskRepository } from '../tasks/task-repository';

interface TagInfoResult {
    name: string;
    count: number;
}

/** One task's tag rewrite, computed by a tag operation. */
interface TagChange {
    id: string;
    tags: string[];
}

export class TagService {
    constructor(private taskRepo: TaskRepository) {}

    async listTags(): Promise<string[]> {
        const tasks = await this.taskRepo.find();
        return [...new Set(tasks.flatMap(t => t.tags))].sort();
    }

    async listTagInfo(): Promise<TagInfoResult[]> {
        const tasks = await this.taskRepo.find();
        const counts = new Map<string, number>();
        for (const task of tasks) {
            for (const tag of task.tags) {
                counts.set(tag, (counts.get(tag) ?? 0) + 1);
            }
        }
        return [...counts.entries()]
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }

    /** Rewrite tags on every affected task in ONE repository call (one
     *  transaction on SQLite) -- a rename used to cost N sequential
     *  updates with no atomicity between them. */
    private async applyAll(changes: TagChange[]): Promise<number> {
        if (changes.length === 0) return 0;
        const updated = await this.taskRepo.applyTagChanges(changes);
        return updated.length;
    }

    async renameTag(from: string, to: string): Promise<number> {
        const tasks = await this.taskRepo.find({ tags: [from] });
        const changes = tasks.map(task => ({
            id: task.id,
            tags: task.tags.map(t => (t === from ? to : t)),
        }));
        return this.applyAll(changes);
    }

    async mergeTags(sources: string[], target: string): Promise<number> {
        const sourceSet = new Set(sources);
        const affected = await Promise.all(sources.map(s => this.taskRepo.find({ tags: [s] })));
        const uniqueTasks = new Map(affected.flat().map(t => [t.id, t]));

        const changes: TagChange[] = [];
        for (const task of uniqueTasks.values()) {
            if (!task.tags.some(t => sourceSet.has(t))) continue;
            changes.push({
                id: task.id,
                // Merge can collapse two sources into one tag: dedupe,
                // preserving first occurrence order.
                tags: [...new Set(task.tags.map(t => (sourceSet.has(t) ? target : t)))],
            });
        }
        return this.applyAll(changes);
    }

    /** Remove a tag from every task that carries it (USER-5's delete:
     *  tags are derived from tasks, so deleting one means stripping it
     *  from all tasks -- there is no tag entity to destroy). */
    async deleteTag(name: string): Promise<number> {
        const tasks = await this.taskRepo.find({ tags: [name] });
        const changes = tasks.map(task => ({
            id: task.id,
            tags: task.tags.filter(t => t !== name),
        }));
        return this.applyAll(changes);
    }
}
