<script lang="ts">
    import Modal from '#lib/components/Modal.svelte';
    import LiveMarkdownEditor from '#lib/components/LiveMarkdownEditor.svelte';
    import AdoptForm from '#lib/components/task-detail/adopt-form.svelte';
    import SubtasksPanel from '#lib/components/task-detail/subtasks-panel.svelte';
    import { notificationStore, taskStore, uiStore } from '#lib/stores/index.ts';
    import { deleteTaskWithUndo } from '#lib/tasks/task-actions.ts';
    import {
        TASK_CONSTRAINTS,
        formatTags,
        isValidTimeRange,
        parseTags,
    } from '@erledigen/shared';
    import type { Task, UpdateTaskInput } from '@erledigen/shared';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';

    let { onclose = () => {} }: { onclose?: () => void } = $props();

    let task = $state<Task | null>(null);
    let editText = $state('');
    let editNotes = $state('');
    let editDate = $state('');
    let editStartTime = $state('');
    let editEndTime = $state('');
    let editTags = $state('');
    let editRollover = $state(true);

    $effect(() => {
        const id = uiStore.focusedTaskId;
        if (id) {
            task = taskStore.tasks.find(t => t.id === id) ?? null;
            if (task) {
                editText = task.text;
                editNotes = task.notes ?? '';
                editDate = task.date ?? '';
                editStartTime = task.startTime ?? '';
                editEndTime = task.endTime ?? '';
                editTags = formatTags(task.tags);
                editRollover = task.rolloverEnabled;
            }
        }
    });

    async function handleSave() {
        if (!task) return;
        // The time inputs are type="time", so the HH:MM format is
        // guaranteed; the RANGE is the real client-side guard (the server
        // schema checks format only).
        if (!isValidTimeRange(editStartTime || null, editEndTime || null)) {
            notificationStore.push(i18nStore.t('taskDetail.endTimeInvalid'), { kind: 'error' });
            return;
        }

        const updates: UpdateTaskInput = {};

        if (editText.trim() !== task.text) updates.text = editText.trim();
        if (editNotes.trim() !== (task.notes ?? '')) updates.notes = editNotes.trim() || null;
        if (editDate !== (task.date ?? '')) updates.date = editDate || null;
        if (editStartTime !== (task.startTime ?? '')) updates.startTime = editStartTime || null;
        if (editEndTime !== (task.endTime ?? '')) updates.endTime = editEndTime || null;
        if (editTags !== formatTags(task.tags)) {
            updates.tags = parseTags(editTags);
        }
        if (editRollover !== task.rolloverEnabled) updates.rolloverEnabled = editRollover;

        if (Object.keys(updates).length > 0) {
            await taskStore.update(task.id, updates);
        }
        uiStore.closeModal();
    }

    function clearDate() {
        editDate = '';
    }

    // The adopt flow swaps the task's identity (first instance of a
    // habit); re-read the live row so the modal reflects it.
    function refreshTask() {
        const id = task?.id;
        if (id) task = taskStore.tasks.find(t => t.id === id) ?? task;
    }

    async function handleDeleteTask() {
        if (!task) return;
        const outcome = await deleteTaskWithUndo(task);
        // A declined confirmation keeps the modal open (the user still
        // holds unsaved edits); every settled delete closes it.
        if (outcome !== 'declined') uiStore.closeModal();
    }
</script>

{#if task}
    <Modal title={i18nStore.t('modal.taskDetail')} onclose={onclose}>
        <div class="task-detail">
            <label class="field">
                <span class="label">{i18nStore.t('taskDetail.text')}</span>
                <input
                    class="input"
                    type="text"
                    bind:value={editText}
                    maxlength={TASK_CONSTRAINTS.MAX_TEXT_LENGTH}
                    aria-label={i18nStore.t('taskDetail.taskTextAria')}
                />
            </label>

            <div class="field">
                <span class="label">{i18nStore.t('taskDetail.notes')}</span>
                <div class="notes-editor">
                    <LiveMarkdownEditor
                        value={editNotes}
                        onchange={notes => (editNotes = notes)}
                        placeholder={i18nStore.t('taskDetail.notesPlaceholder')}
                        ariaLabel="Task notes"
                    />
                </div>
            </div>

            <label class="field">
                <span class="label">{i18nStore.t('taskDetail.date')}</span>
                <div class="date-row">
                    <input class="input" type="date" bind:value={editDate} aria-label={i18nStore.t('taskDetail.taskDateAria')} />
                    {#if editDate}
                        <button class="clear-date-btn" onclick={clearDate} aria-label={i18nStore.t('taskDetail.clearDateAria')}>{i18nStore.t('taskDetail.clear')}</button>
                    {/if}
                </div>
            </label>

            <div class="time-row">
                <label class="field time-field">
                    <span class="label">{i18nStore.t('taskDetail.startTime')}</span>
                    <input
                        class="input"
                        type="time"
                        bind:value={editStartTime}
                        aria-label={i18nStore.t('taskDetail.startTimeAria')}
                    />
                </label>
                <label class="field time-field">
                    <span class="label">{i18nStore.t('taskDetail.endTime')}</span>
                    <input
                        class="input"
                        type="time"
                        bind:value={editEndTime}
                        aria-label={i18nStore.t('taskDetail.endTimeAria')}
                    />
                </label>
            </div>

            <label class="field">
                <span class="label">{i18nStore.t('taskDetail.tags')}</span>
                <input
                    class="input"
                    type="text"
                    bind:value={editTags}
                    placeholder={i18nStore.t('taskDetail.tagsPlaceholder')}
                    aria-label={i18nStore.t('taskDetail.tagsAria')}
                />
            </label>

            <label class="checkbox-field">
                <input type="checkbox" bind:checked={editRollover} />
                <span>{i18nStore.t('taskDetail.autoRollover')}</span>
            </label>

            {#if task.parentId}
                <div class="info-text">{i18nStore.t('taskDetail.subTaskOf', { name: taskStore.tasks.find(t => t.id === task?.parentId)?.text ?? i18nStore.t('taskDetail.unknownTask') })}</div>
            {/if}

            {#if task.recurringTaskId}
                <div class="info-text">{i18nStore.t('taskDetail.recurringInstance')}</div>
            {:else}
                <AdoptForm {task} onadopted={refreshTask} />
            {/if}

            <SubtasksPanel {task} />

            <div class="actions">
                <button class="delete-task-btn" onclick={handleDeleteTask}>{i18nStore.t('taskDetail.deleteTask')}</button>
                <div class="actions-spacer"></div>
                <button class="save-btn" onclick={handleSave}>{i18nStore.t('taskDetail.save')}</button>
                <button class="cancel-btn" onclick={() => uiStore.closeModal()}>{i18nStore.t('common.cancel')}</button>
            </div>
        </div>
    </Modal>
{/if}

<style>
    .task-detail {
        display: flex;
        flex-direction: column;
        gap: 16px;
    }

    .field {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .label {
        font-size: 12px;
        font-weight: 600;
        color: var(--color-text-secondary);
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }

    .input {
        padding: 8px 12px;
        border: 1px solid var(--color-border);
        border-radius: 6px;
        font-size: 14px;
        background: var(--color-surface-dim);
        color: var(--color-text);
        outline: none;
        width: 100%;
    }

    /* The live-markdown editor replaces the old plain textarea; keep
       the same field framing (border + dim surface) so the notes area
       reads as a form field, not loose page text. */
    .notes-editor {
        padding: 8px 12px;
        border: 1px solid var(--color-border);
        border-radius: 6px;
        font-size: 14px;
        background: var(--color-surface-dim);
        color: var(--color-text);
    }

    .notes-editor:focus-within {
        border-color: var(--color-accent);
    }

    .input:focus {
        border-color: var(--color-accent);
    }

    .date-row {
        display: flex;
        gap: 8px;
        align-items: center;
    }

    .clear-date-btn {
        background: none;
        border: 1px solid var(--color-border);
        border-radius: 4px;
        padding: 4px 8px;
        font-size: 12px;
        cursor: pointer;
        color: var(--color-text-secondary);
    }

    .clear-date-btn:hover {
        background: var(--color-danger-light);
        color: var(--color-danger);
        border-color: var(--color-danger);
    }

    .time-row {
        display: flex;
        gap: 12px;
    }

    .time-field {
        flex: 1;
    }

    .checkbox-field {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 14px;
        cursor: pointer;
    }

    .checkbox-field input[type="checkbox"] {
        width: 16px;
        height: 16px;
    }

    .info-text {
        font-size: 13px;
        color: var(--color-text-secondary);
        padding: 8px 12px;
        background: var(--color-surface-dim);
        border-radius: 6px;
    }

    .actions {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
        margin-top: 8px;
    }

    .save-btn {
        background: var(--color-accent);
        color: var(--color-on-accent);
        border: none;
        border-radius: 999px;
        padding: 8px 20px;
        font-size: 14px;
        font-weight: 500;
        cursor: pointer;
        transition: background-color 0.15s;
    }

    .save-btn:hover {
        background: var(--color-accent-hover);
    }

    .cancel-btn {
        background: none;
        border: 1px solid var(--color-border);
        border-radius: 6px;
        padding: 8px 20px;
        font-size: 14px;
        cursor: pointer;
        color: var(--color-text-secondary);
        transition: background-color 0.15s;
    }

    .cancel-btn:hover {
        background: var(--color-surface-hover);
    }

    .delete-task-btn {
        background: none;
        border: 1px solid var(--color-danger);
        color: var(--color-danger);
        border-radius: 6px;
        padding: 8px 20px;
        font-size: 14px;
        cursor: pointer;
        transition: background-color 0.15s, color 0.15s;
    }

    .delete-task-btn:hover {
        background: var(--color-danger);
        color: var(--color-on-accent);
    }

    .actions-spacer {
        flex: 1;
    }
</style>