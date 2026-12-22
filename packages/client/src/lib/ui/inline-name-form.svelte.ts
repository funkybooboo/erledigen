/**
 * The inline name form (DEV-13): the add/rename pattern every panel
 * repeats -- an open flag, a text value, an input that takes focus
 * when the form opens.
 *
 * One helper instead of one copy of the state machine per surface.
 * Call during component init (runes context). Keydown handling stays
 * with the caller (Enter/Escape wiring and blur-cancel rules vary per
 * surface); multi-field forms and key-seeded row editors (TaskRow's
 * sub-editors) keep their own machinery -- those shapes differ, and
 * this covers the common single-value form only.
 */

export interface InlineNameForm {
    /** Whether the form is open. */
    readonly open: boolean;
    /** The current text value (bind:value target). */
    readonly value: string;
    /** Replace the text value (typing). */
    readonly text: string;
    /** The input element once mounted (bind:this target). */
    input: HTMLInputElement | undefined;
    /** Open the form, optionally seeded. Focus follows open. */
    begin(seed?: string): void;
    /** Close and clear (Escape). */
    cancel(): void;
    /** Commit: hand the trimmed value to `submit` -- the form closes on
     *  success (true) and stays open with the text on failure (the
     *  caller announces why, USER-12). */
    commit(submit: (value: string) => Promise<boolean> | boolean): Promise<void>;
}

export function createInlineNameForm(): InlineNameForm {
    let open = $state(false);
    let value = $state('');
    let input = $state<HTMLInputElement | undefined>(undefined);

    $effect(() => {
        if (open && input) input.focus();
    });

    return {
        get open() {
            return open;
        },
        get value() {
            return value;
        },
        set text(v: string) {
            value = v;
        },
        get text() {
            return value;
        },
        get input() {
            return input;
        },
        set input(v: HTMLInputElement | undefined) {
            input = v;
        },
        begin(seed = '') {
            value = seed;
            open = true;
        },
        cancel() {
            value = '';
            open = false;
        },
        async commit(submit: (value: string) => Promise<boolean> | boolean) {
            const name = value.trim();
            if (!name) return;
            if (await submit(name)) {
                value = '';
                open = false;
            }
            // else: keep the form open with the text.
        },
    };
}
