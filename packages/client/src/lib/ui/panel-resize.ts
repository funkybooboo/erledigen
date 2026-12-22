/**
 * Panel resize drag (DEV-13): the Someday panel's left-edge handle.
 *
 * Extracted from SomedayPanel so the interaction lives with the other
 * pointer machinery (nnd-zone.ts) instead of inline in the panel's
 * script. Pure mouse math against a width accessor pair -- the panel
 * owns the persisted width (preferences store), this owns the drag:
 *
 * - dragging left grows the panel (it sits on the right edge);
 * - live updates go through setLiveWidth (unpersisted, cheap);
 * - release snaps shut below COLLAPSE_THRESHOLD, enforces
 *   MIN_PANEL_WIDTH otherwise, and persists through commitWidth;
 * - body cursor/userSelect are restored even if the drag ends odd.
 */

export const MIN_PANEL_WIDTH = 200;
export const MAX_PANEL_WIDTH = 600;
/** Release below this width snaps the panel shut. */
export const COLLAPSE_THRESHOLD = 120;

export interface PanelResizeOptions {
    /** Current width, read at drag start. */
    getWidth: () => number;
    /** Unpersisted live width while dragging. */
    setLiveWidth: (width: number) => void;
    /** Persisted width on release (already snapped/enforced). */
    commitWidth: (width: number) => void;
}

/** Begin a resize drag from a handle mousedown. Returns while the
 *  listeners are attached; they detach on mouseup. */
export function startPanelResize(e: MouseEvent, opts: PanelResizeOptions): void {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = opts.getWidth();

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    function onMouseMove(ev: MouseEvent) {
        const deltaX = startX - ev.clientX;
        const newWidth = Math.max(0, Math.min(MAX_PANEL_WIDTH, startWidth + deltaX));
        // Live update only; persist once on release.
        opts.setLiveWidth(newWidth);
    }

    function onMouseUp() {
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        // The last live width is the release width: read it back through
        // the accessor so the snap decision uses exactly what the user saw.
        const w = opts.getWidth();
        if (w < COLLAPSE_THRESHOLD) {
            opts.commitWidth(0);
        } else {
            opts.commitWidth(Math.max(MIN_PANEL_WIDTH, w));
        }
    }

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
}
