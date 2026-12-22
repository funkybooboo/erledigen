<script lang="ts">
    // One inline row editor (text / date / tags: the r/m/t/e surfaces).
    // The machinery is shared -- seed once per activation, focus every
    // render, Enter commits, Escape closes, blur commits -- while each
    // surface owns its commit semantics through the commit callback
    // (the date editor parses phrases; the tags editor parses tags;
    // the text editor trims). The keydown wiring lives here because it
    // IS identical across surfaces; what differs rides in the props.

    interface Props {
        /** Whether this editor is the row's open one. */
        active: boolean;
        /** The value seeded at activation (task.text, task.date, tags). */
        seed: string;
        placeholder?: string;
        ariaLabel: string;
        /** The optional input cap (text editor: TASK_CONSTRAINTS). */
        maxlength?: number;
        /** Commit with the current value (Enter and blur). Closing the
         *  editor is the caller's call -- the date editor closes before
         *  parsing, the others close unconditionally. */
        commit: (value: string) => void;
        /** Escape: close without committing. */
        close: () => void;
    }

    let { active, seed, placeholder = '', ariaLabel, maxlength, commit, close }: Props =
        $props();

    let value = $state('');
    let inputEl = $state<HTMLInputElement | undefined>(undefined);

    // Seed ONCE per activation edge: the task prop can be replaced
    // mid-edit (a slow update response or a WS ingest landing between
    // keystrokes), and re-seeding then would wipe the typing. Only the
    // focus (idempotent) repeats. The edge form also re-seeds on
    // REOPEN -- the seed-once-per-request intent, completed.
    let wasActive = $state(false);
    $effect(() => {
        if (active && !wasActive) {
            wasActive = true;
            value = seed;
        }
        if (!active) wasActive = false;
        if (active) inputEl?.focus();
    });
</script>

{#if active}
    <input
        bind:this={inputEl}
        bind:value={value}
        class="edit-input"
        {placeholder}
        aria-label={ariaLabel}
        {maxlength}
        onkeydown={(e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                commit(value);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                close();
            }
        }}
        onblur={() => commit(value)}
    />
{/if}

<style>
    .edit-input {
        flex: 1;
        font-size: var(--fs-body);
        padding: 2px 4px;
        border: 1px solid var(--color-accent);
        border-radius: 6px;
        outline: none;
        background: var(--color-surface);
        color: var(--color-text);
    }
</style>
