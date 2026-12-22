<script lang="ts">
    import HabitScheduleForm from '#lib/components/HabitScheduleForm.svelte';
    import { notificationStore, recurringTaskStore, taskStore } from '#lib/stores/index.ts';
    import { Icon } from 'svelte-icons-pack';
    import { LuRepeat } from 'svelte-icons-pack/lu';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import type { RecurringFrequency, Task } from '@erledigen/shared';

    // "Make recurring": promote this task to a habit's first instance.
    // Schedule state mirrors the Habits modal form (the shared
    // HabitScheduleForm renders it); the text/dates/rollover all come
    // from the task itself, server-side. Closed state is the dashed
    // button; open state is the schedule form -- one state machine this
    // component owns.

    let { task, onadopted }: { task: Task; onadopted: () => void } = $props();

    let showForm = $state(false);
    let adopting = $state(false);
    let frequency = $state<RecurringFrequency>('daily');
    let interval = $state(1);
    let daysOfWeek = $state<number[]>([]);
    let dayOfMonth = $state<number | null>(null);
    let startTime = $state('');

    function openForm(): void {
        frequency = 'daily';
        interval = 1;
        daysOfWeek = [];
        dayOfMonth = null;
        startTime = task.startTime ?? '';
        showForm = true;
    }

    async function handleAdopt(): Promise<void> {
        if (adopting) return;
        adopting = true;

        const usesDaysOfWeek = frequency === 'daily' || frequency === 'weekly';
        const result = await recurringTaskStore.adopt({
            taskId: task.id,
            frequency,
            interval: Math.max(1, Number(interval) || 1),
            daysOfWeek: usesDaysOfWeek && daysOfWeek.length > 0 ? daysOfWeek : null,
            dayOfMonth:
                frequency === 'monthly' && dayOfMonth !== null
                    ? Math.min(31, Math.max(1, Number(dayOfMonth) || 1))
                    : null,
            startTime: startTime || null,
        });

        adopting = false;
        if (!result) {
            notificationStore.push(i18nStore.t('taskDetail.adoptFailed'), { kind: 'error' });
            return;
        }

        // Ingest the stamped task + generated instances (the WS broadcast
        // skips this client); the parent refreshes its task reference
        // through onadopted so the modal reads the adopted state.
        taskStore.ingest([result.task, ...result.tasks]);
        showForm = false;
        notificationStore.push(i18nStore.t('taskDetail.adopted', { text: result.task.text }));
        onadopted();
    }
</script>

{#if showForm}
    <div class="recurring-form" data-testid="make-recurring-form">
        <HabitScheduleForm
            bind:frequency
            bind:interval
            bind:daysOfWeek
            bind:dayOfMonth
            bind:startTime
        />
        <div class="form-actions">
            <button class="btn btn-primary" onclick={handleAdopt} disabled={adopting}>
                {adopting ? i18nStore.t('taskDetail.makingRecurring') : i18nStore.t('taskDetail.makeRecurring')}
            </button>
            <button class="btn btn-secondary" onclick={() => (showForm = false)}>
                {i18nStore.t('common.cancel')}
            </button>
        </div>
        <p class="adopt-hint">{i18nStore.t('taskDetail.adoptHint')}</p>
    </div>
{:else}
    <button class="make-recurring-btn" onclick={openForm} aria-expanded={showForm}>
        <Icon src={LuRepeat} size={14} />
        {i18nStore.t('taskDetail.makeRecurring')}
    </button>
{/if}

<style>
    .make-recurring-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 10px;
        border: 1px dashed var(--color-border);
        border-radius: 8px;
        background: none;
        color: var(--color-text-secondary);
        font-size: 12px;
        cursor: pointer;
        align-self: flex-start;
        transition: color 0.1s, border-color 0.1s;
    }

    .make-recurring-btn:hover {
        color: var(--color-accent);
        border-color: var(--color-accent);
    }

    .recurring-form {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 10px;
        border: 1px solid var(--color-border);
        border-radius: 10px;
        background: var(--color-surface-dim);
    }

    .form-actions {
        display: flex;
        gap: 8px;
    }

    .adopt-hint {
        font-size: 11px;
        color: var(--color-text-secondary);
        margin: 0;
    }
</style>
