export type ModalType =
    | 'summary'
    | 'projects'
    | 'routines'
    | 'calendar'
    | 'search'
    | 'notes'
    | 'filter'
    | 'trash'
    | 'theme'
    | 'settings'
    | 'help'
    | 'taskDetail';

/** Which inline sub-editor a focused task row shows, on top of the
 *  plain text edit (editingTaskId, Enter). Driven through the store so
 *  the global Esc layering and keyboard actions stay in one place. */
export type RowEditorKind = 'date' | 'tags';

/** Extra context for opening a modal: the Projects modal can open
 *  directly onto one project's home (USER-17 cross-links hop here). */
export interface ModalParams {
    projectId?: string;
    /** Open the Routines modal straight at this routine's detail
     *  (USER-25: the row icon's jump). */
    routineId?: string;
}

export interface TaskSection {
    /** Stable key: a date key for day sections, a group id (or
     *  'ungrouped') for Someday sections. */
    key: string;
    /** The section's task ids in render order. */
    taskIds: string[];
}

class UIStore {
    focusedTaskId = $state<string | null>(null);
    activeModal = $state<ModalType | null>(null);
    modalParams = $state<ModalParams | null>(null);
    editingTaskId = $state<string | null>(null);

    /** Task ids in day-list order, as currently rendered by DayList.
     *  Published by DayList so the global j/k focus navigation knows the
     *  on-screen order (which respects filters and the scrolled window). */
    visibleTaskIds = $state<string[]>([]);

    /** Task ids in Someday-panel render order (groups, then ungrouped).
     *  Published by SomedayPanel; j/k navigation uses it when the focused
     *  task lives in the panel. Empty when the panel is collapsed. */
    visibleSomedayTaskIds = $state<string[]>([]);

    /** Day sections in render order (only days that hold tasks), for the
     *  J/K section jumps. Published by DayList. */
    visibleDaySections = $state<TaskSection[]>([]);

    /** Someday group sections in render order (groups, then ungrouped),
     *  for J/K jumps while focus lives in the panel. Published by
     *  SomedayPanel; empty when collapsed. */
    visibleSomedaySections = $state<TaskSection[]>([]);

    /** The focused task's inline sub-editor (r/m/t actions). */
    rowEditor = $state<{ taskId: string; kind: RowEditorKind } | null>(null);

    /** Pending request to focus a day section's add-task input. The
     *  matching DaySection consumes it and focuses its InlineAddTask --
     *  store-driven, so no component reaches into another's DOM by id. */
    addInputFocus = $state<{ date: string } | null>(null);

    /** Pending destructive-action confirmation, rendered as ConfirmModal. */
    confirmRequest = $state<{
        message: string;
        /** Undefined = ConfirmModal's locale-file default ('Delete'). */
        confirmLabel: string | undefined;
        resolve: (ok: boolean) => void;
    } | null>(null);

    focusTask(id: string | null) {
        this.focusedTaskId = id;
    }

    setVisibleTasks(ids: string[]) {
        this.visibleTaskIds = ids;
    }

    setVisibleSomedayTasks(ids: string[]) {
        this.visibleSomedayTaskIds = ids;
    }

    setVisibleDaySections(sections: TaskSection[]) {
        this.visibleDaySections = sections;
    }

    setVisibleSomedaySections(sections: TaskSection[]) {
        this.visibleSomedaySections = sections;
    }

    /** Open an inline sub-editor (r/m/t keyboard actions) on a task. */
    openRowEditor(taskId: string, kind: RowEditorKind) {
        this.rowEditor = { taskId, kind };
    }

    /** Close the inline sub-editor without committing (Esc paths). */
    closeRowEditor() {
        this.rowEditor = null;
    }

    /** Ask the DaySection for `date` to focus its add-task input. */
    requestAddInputFocus(date: string) {
        this.addInputFocus = { date };
    }

    /** DaySection-side counterpart of requestAddInputFocus: claims the
     *  pending request when it targets this section's date. */
    consumeAddInputFocus(date: string): boolean {
        if (this.addInputFocus?.date !== date) return false;
        this.addInputFocus = null;
        return true;
    }

    /** Ask the user to confirm a destructive action through ConfirmModal
     *  (never window.confirm -- a blocking dialog freezes the whole app,
     *  including toasts and live sync). Resolves false when dismissed.
     *  The confirm button defaults to the locale's 'Delete' in the
     *  modal; callers with a different verb pass their own (already
     *  localized) label. */
    confirm(message: string, confirmLabel?: string): Promise<boolean> {
        // A second request while one is pending supersedes it.
        this.resolveConfirm(false);
        return new Promise(resolve => {
            this.confirmRequest = { message, confirmLabel, resolve };
        });
    }

    /** Settle the pending confirmation (ConfirmModal buttons, or its
     *  Modal's close paths). */
    resolveConfirm(ok: boolean) {
        const request = this.confirmRequest;
        this.confirmRequest = null;
        request?.resolve(ok);
    }

    openModal(modal: ModalType, params?: ModalParams) {
        this.activeModal = modal;
        this.modalParams = params ?? null;
    }

    closeModal() {
        this.activeModal = null;
        this.modalParams = null;
    }

    startEditing(taskId: string | null) {
        this.editingTaskId = taskId;
    }

    reset() {
        this.focusedTaskId = null;
        this.activeModal = null;
        this.modalParams = null;
        this.editingTaskId = null;
        this.rowEditor = null;
    }
}

export const uiStore = new UIStore();
