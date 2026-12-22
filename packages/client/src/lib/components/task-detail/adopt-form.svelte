<script lang="ts">
    import RoutineScheduleForm from '#lib/components/RoutineScheduleForm.svelte';
    import { notificationStore, routineStore, taskStore } from '#lib/stores/index.ts';
    import { Icon } from 'svelte-icons-pack';
    import { LuRepeat } from 'svelte-icons-pack/lu';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import type { RoutineFrequency, Task } from '@erledigen/shared';

    // "Make routine": promote this task to a routine's first instance.
    // Schedule state mirrors the Routines modal form (the shared
    // RoutineScheduleForm renders it); the text/dates/rollover all come
    // from the task itself, server-side. Closed state is the dashed
    // button; open state is the schedule form -- one state machine this
    // component owns.

    let { task, onadopted }: { task: Task; onadopted: () => void } = $props();

    let showForm = $state(false);
    let adopting = $state(false);
    let frequency = $state<RoutineFrequency>('daily');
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
        const result = await routineStore.adopt({
            taskId: task.id,
            frequency,
            interval: Math.max(1, Number(interval) || 1),
            daysOfWeek: usesDaysOfWeek && daysOfWeek.length > 0 ? daysOfWeek : null,
            dayOfMonth:
                frequency === 'monthly' && dayOfMonth !== null
                    ? Math.min(31, Math.max(1, Number(dayOfMonth) || 1))
                    : null,
            times: startTime ? [startTime] : [],
            endTime: null,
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
    <div class="routine-form" data-testid="make-routine-form">
        <RoutineScheduleForm
            bind:frequency
            bind:interval
            bind:daysOfWeek
            bind:dayOfMonth
            bind:startTime
        />
        <div class="form-actions">
            <button class="btn btn-primary" onclick={handleAdopt} disabled={adopting}>
                {adopting ? i18nStore.t('taskDetail.makingRoutine') : i18nStore.t('taskDetail.makeRoutine')}
            </button>
            <button class="btn btn-secondary" onclick={() => (showForm = false)}>
                {i18nStore.t('common.cancel')}
            </button>
        </div>
        <p class="adopt-hint">{i18nStore.t('taskDetail.adoptHint')}</p>
    </div>
{:else}
    <button class="make-routine-btn" onclick={openForm} aria-expanded={showForm}>
        <Icon src={LuRepeat} size={14} />
        {i18nStore.t('taskDetail.makeRoutine')}
    </button>
{/if}

<style>
    .make-routine-btn {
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

    .make-routine-btn:hover {
        color: var(--color-accent);
        border-color: var(--color-accent);
    }

    .routine-form {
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
