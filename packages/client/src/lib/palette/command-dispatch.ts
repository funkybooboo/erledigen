/**
 * Command palette: the command dispatch -- one function per
 * "/<command> <args>" the palette accepts, running against the live
 * stores and announcing every outcome. Split from the modal (DEV-14):
 * it outgrew "thin" at 150 lines, and as a module it is unit-testable
 * the way the pure matching rules are.
 *
 * The boundary with palette-commands.ts stays: THAT module is pure
 * (metadata + parsing, no stores); THIS one owns the effects. It
 * returns whether the palette should close -- a failure keeps the
 * query for a retry.
 */

import { resolveDatePhrase } from '@erledigen/shared';
import { container } from '#lib/app/container.ts';
import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
import {
    dateViewStore,
    notificationStore,
    preferencesStore,
    taskStore,
    uiStore,
} from '#lib/stores/index.ts';
import { createFromText, routineCreatedText } from '#lib/tasks/create-from-text.ts';
import { deleteTaskWithUndo } from '#lib/tasks/task-actions.ts';
import type { PaletteCommand } from './palette-commands';
import { findTaskByText, normalizeTagInput, parseMoveArgs, parseTagArgs } from './palette-commands';

/** Run one command with its typed argument. Returns whether the
 *  palette should close (failures keep the query for a retry). */
export async function dispatchPaletteCommand(
    command: PaletteCommand,
    args: string,
): Promise<boolean> {
    const today = container.clock.today();
    switch (command.id) {
        case 'add': {
            const result = await createFromText(args, { date: today });
            if (!result) {
                notificationStore.push(i18nStore.t('search.createFailed'), {
                    kind: 'error',
                });
                return false;
            }
            if (result.kind === 'routine') {
                notificationStore.push(routineCreatedText(result.schedule), { kind: 'success' });
            } else if (result.task.date === today) {
                notificationStore.push(i18nStore.t('search.addedToToday'), { kind: 'success' });
            } else if (result.task.date === null) {
                notificationStore.push(i18nStore.t('search.addedToSomeday'), { kind: 'success' });
            } else {
                notificationStore.push(
                    i18nStore.t('search.addedToDate', { date: result.task.date }),
                    {
                        kind: 'success',
                    },
                );
            }
            return true;
        }
        case 'complete': {
            const task = findTaskByText(taskStore.tasks, args);
            if (!task) {
                notificationStore.push(i18nStore.t('search.noMatch', { query: args }), {
                    kind: 'error',
                });
                return false;
            }
            const updated = await taskStore.update(task.id, { completed: true });
            if (!updated) {
                notificationStore.push(i18nStore.t('search.couldNotComplete'), { kind: 'error' });
                return false;
            }
            notificationStore.push(i18nStore.t('search.completed', { text: task.text }), {
                kind: 'success',
            });
            return true;
        }
        case 'delete': {
            const task = findTaskByText(taskStore.tasks, args);
            if (!task) {
                notificationStore.push(i18nStore.t('search.noMatch', { query: args }), {
                    kind: 'error',
                });
                return false;
            }
            const outcome = await deleteTaskWithUndo(task);
            if (outcome === 'failed') {
                notificationStore.push(i18nStore.t('search.couldNotDelete'), { kind: 'error' });
            }
            return outcome === 'deleted';
        }
        case 'move': {
            const parts = parseMoveArgs(args);
            if (!parts) {
                notificationStore.push(i18nStore.t('search.moveUsage'), { kind: 'error' });
                return false;
            }
            const task = findTaskByText(taskStore.tasks, parts.text);
            if (!task) {
                notificationStore.push(i18nStore.t('search.noMatch', { query: parts.text }), {
                    kind: 'error',
                });
                return false;
            }
            const date = resolveDatePhrase(parts.date, today);
            if (!date) {
                notificationStore.push(i18nStore.t('task.dateParseError', { value: parts.date }), {
                    kind: 'error',
                });
                return false;
            }
            const updated = await taskStore.update(task.id, { date });
            if (!updated) {
                notificationStore.push(i18nStore.t('search.couldNotMove'), { kind: 'error' });
                return false;
            }
            notificationStore.push(i18nStore.t('search.moved', { text: task.text, date }), {
                kind: 'success',
            });
            return true;
        }
        case 'go': {
            const date = resolveDatePhrase(args, today);
            if (!date) {
                notificationStore.push(i18nStore.t('task.dateParseError', { value: args }), {
                    kind: 'error',
                });
                return false;
            }
            dateViewStore.requestScroll(date, true);
            return true;
        }
        case 'tag': {
            const parts = parseTagArgs(args);
            if (!parts) {
                notificationStore.push(i18nStore.t('search.tagUsage'), { kind: 'error' });
                return false;
            }
            const tag = normalizeTagInput(parts.tag);
            if (!tag) {
                notificationStore.push(i18nStore.t('search.typeTagToAdd'), { kind: 'error' });
                return false;
            }
            const task = findTaskByText(taskStore.tasks, parts.text);
            if (!task) {
                notificationStore.push(i18nStore.t('search.noMatch', { query: parts.text }), {
                    kind: 'error',
                });
                return false;
            }
            if (!task.tags.includes(tag)) {
                const updated = await taskStore.update(task.id, { tags: [...task.tags, tag] });
                if (!updated) {
                    notificationStore.push(i18nStore.t('search.couldNotTag'), { kind: 'error' });
                    return false;
                }
            }
            notificationStore.push(i18nStore.t('search.tagged', { text: task.text, tag }), {
                kind: 'success',
            });
            return true;
        }
        case 'filter': {
            const tag = normalizeTagInput(args);
            if (!tag) {
                notificationStore.push(i18nStore.t('search.typeTagToFilter'), { kind: 'error' });
                return false;
            }
            preferencesStore.setTags([tag]);
            return true;
        }
        case 'clear':
            preferencesStore.clearAll();
            return true;
        case 'today':
            dateViewStore.requestScroll(today, true);
            return true;
        case 'someday': {
            const task = findTaskByText(taskStore.tasks, args);
            if (!task) {
                notificationStore.push(i18nStore.t('search.noMatch', { query: args }), {
                    kind: 'error',
                });
                return false;
            }
            const updated = await taskStore.update(task.id, { date: null });
            if (!updated) {
                notificationStore.push(i18nStore.t('search.couldNotMove'), { kind: 'error' });
                return false;
            }
            notificationStore.push(i18nStore.t('search.movedToSomeday', { text: task.text }), {
                kind: 'success',
            });
            return true;
        }
        case 'project':
            uiStore.openModal('projects');
            return true;
        case 'routine':
            uiStore.openModal('routines');
            return true;
        case 'settings':
            uiStore.openModal('settings');
            return true;
        case 'help':
            uiStore.openModal('help');
            return true;
        default:
            return false;
    }
}
