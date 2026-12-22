<script lang="ts">
    import { taskStore } from '#lib/stores/index.ts';
    import { deleteTaskWithUndo } from '#lib/tasks/task-actions.ts';
    import { Icon } from 'svelte-icons-pack';
    import { LuPlus, LuCheck, LuCircle, LuTrash2 } from 'svelte-icons-pack/lu';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import type { Task } from '@erledigen/shared';

    // One task's sub-task section: the checklist (toggle, delete), the
    // add form, and the completion count. The parent owns the task;
    // this owns the sub-task surface.

    let { task }: { task: Task } = $props();

    let subTasks = $derived.by(() => {
        // Snapshot the id: `task` is a prop the parent replaces (an
        // adopted task swaps identity), and the filter below runs in a
        // closure the compiler cannot assume sees the same reference.
        const parentId = task.id;
        return taskStore.tasks.filter(t => t.parentId === parentId);
    });
    let subTaskStats = $derived({
        completed: subTasks.filter(t => t.completed).length,
        total: subTasks.length,
    });

    // -- the add form ---------------------------------------------------------

    let showAddForm = $state(false);
    let newSubTaskText = $state('');
    let inputEl: HTMLInputElement | null = $state(null);

    $effect(() => {
        if (showAddForm && inputEl) {
            inputEl.focus();
        }
    });

    async function handleAdd() {
        if (!newSubTaskText.trim()) return;
        await taskStore.create({
            text: newSubTaskText.trim(),
            parentId: task.id,
            date: task.date,
        });
        newSubTaskText = '';
    }

    function handleAddKeydown(e: KeyboardEvent) {
        if (e.key === 'Enter') {
            e.preventDefault();
            void handleAdd();
        } else if (e.key === 'Escape') {
            showAddForm = false;
            newSubTaskText = '';
        }
    }

    // -- the checklist ---------------------------------------------------------

    async function handleToggle(subTask: Task) {
        await taskStore.update(subTask.id, { completed: !subTask.completed });
    }

    async function handleDelete(subTask: Task) {
        await deleteTaskWithUndo(subTask);
    }
</script>

<div class="subtask-section">
    <span class="label">
        {#if subTaskStats.total === 0}
            {i18nStore.t('taskDetail.noSubTasks')}
        {:else}
            {i18nStore.t('taskDetail.subTasks', { done: subTaskStats.completed, total: subTaskStats.total })}
        {/if}
    </span>

    {#if subTaskStats.total > 0}
        <ul class="subtask-list">
            {#each subTasks as subTask (subTask.id)}
                <li class="subtask-item" class:completed={subTask.completed}>
                    <button
                        class="subtask-checkbox"
                        class:checked={subTask.completed}
                        onclick={() => handleToggle(subTask)}
                        aria-label={i18nStore.t(subTask.completed ? 'taskRow.markIncomplete' : 'taskRow.markComplete')}
                    >
                        <Icon src={subTask.completed ? LuCheck : LuCircle} size={14} />
                    </button>
                    <span class="subtask-text">{subTask.text}</span>
                    <button
                        class="subtask-delete-btn"
                        onclick={() => handleDelete(subTask)}
                        aria-label={i18nStore.t('taskDetail.deleteSubTask')}
                    >
                        <Icon src={LuTrash2} size={14} />
                    </button>
                </li>
            {/each}
        </ul>
    {/if}

    {#if showAddForm}
        <div class="add-subtask-row">
            <input
                class="add-subtask-input"
                type="text"
                bind:value={newSubTaskText}
                bind:this={inputEl}
                placeholder={i18nStore.t('taskDetail.subTaskPlaceholder')}
                onkeydown={handleAddKeydown}
                aria-label={i18nStore.t('taskDetail.newSubTaskAria')}
            />
        </div>
    {:else}
        <button class="add-subtask-btn" onclick={() => { showAddForm = true; newSubTaskText = ''; }}>
            <Icon src={LuPlus} size={14} />
            {i18nStore.t('taskDetail.addSubTask')}
        </button>
    {/if}
</div>

<style>
    .label {
        font-size: 12px;
        font-weight: 600;
        color: var(--color-text-secondary);
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }

    .subtask-section {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .subtask-list {
        list-style: none;
        padding: 0;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .subtask-item {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 8px;
        border-radius: 6px;
        background: var(--color-surface-dim);
        font-size: 13px;
    }

    .subtask-item.completed .subtask-text {
        text-decoration: line-through;
        color: var(--color-text-secondary);
    }

    .subtask-checkbox {
        display: flex;
        align-items: center;
        justify-content: center;
        background: none;
        border: none;
        cursor: pointer;
        padding: 0;
        color: var(--color-text-secondary);
        flex-shrink: 0;
    }

    .subtask-checkbox.checked {
        color: var(--color-accent);
    }

    .subtask-text {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: var(--color-text);
    }

    .subtask-delete-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        background: none;
        border: none;
        cursor: pointer;
        padding: 2px;
        color: var(--color-text-secondary);
        border-radius: 4px;
        opacity: 0;
        transition: opacity 0.15s, color 0.15s;
    }

    .subtask-item:hover .subtask-delete-btn {
        opacity: 1;
    }

    .subtask-delete-btn:hover {
        color: var(--color-danger);
    }

    /* Keyboard focus reveals the delete button too (USER-9). */
    .subtask-delete-btn:focus-within {
        opacity: 1;
    }

    .add-subtask-btn {
        display: flex;
        align-items: center;
        gap: 4px;
        background: none;
        border: none;
        cursor: pointer;
        font-size: 13px;
        color: var(--color-text-secondary);
        padding: 4px 0;
        transition: color 0.15s;
    }

    .add-subtask-btn:hover {
        color: var(--color-accent);
    }

    .add-subtask-row {
        display: flex;
        gap: 8px;
    }

    .add-subtask-input {
        flex: 1;
        padding: 6px 10px;
        border: 1px solid var(--color-border);
        border-radius: 6px;
        font-size: 13px;
        background: var(--color-surface-dim);
        color: var(--color-text);
        outline: none;
    }

    .add-subtask-input:focus {
        border-color: var(--color-accent);
    }
</style>
