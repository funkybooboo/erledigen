import { onDestroy } from 'svelte';

/**
 * The completion flash (USER-6): a brief success-tinted pulse when a
 * row's completed flag flips false -> true -- the visual
 * acknowledgment of finishing something.
 *
 * Extracted from TaskRow (DEV-13) so the flip-tracking subtlety has
 * one home: the previous value is a plain (non-$state) variable
 * seeded with the INITIAL completed value -- seeding is the point --
 * and the effect compares what it saw last run, re-arming per flip.
 * The motion preference gates the pulse (USER-7): the effect reads
 * it so preference changes re-run (a no-op for the flip tracking).
 */

/** The flash pulse duration. */
const FLASH_MS = 600;

export interface CompletionFlash {
    /** True for FLASH_MS after a false -> true flip (motion permitting). */
    readonly flashing: boolean;
}

/** Track `completed()` for flips; flash on false -> true. Call during
 *  component init (runes context). The timer is cleared on destroy. */
export function createCompletionFlash(
    completed: () => boolean,
    animationEnabled: () => boolean,
): CompletionFlash {
    // svelte-ignore state_referenced_locally
    let previous = completed();
    let flashing = $state(false);
    let timer: ReturnType<typeof setTimeout> | null = null;

    $effect(() => {
        void animationEnabled();
        const now = completed();
        const before = previous;
        previous = now;
        if (now && !before && animationEnabled()) {
            flashing = true;
            if (timer) clearTimeout(timer);
            timer = setTimeout(() => {
                flashing = false;
                timer = null;
            }, FLASH_MS);
        }
    });

    onDestroy(() => {
        if (timer) clearTimeout(timer);
    });

    return {
        get flashing() {
            return flashing;
        },
    };
}
