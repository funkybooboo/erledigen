/**
 * ThingsJsonImporter -- Things 3 JSON exports (ADR-009).
 *
 * Additive source: every to-do becomes a NEW task; existing data is
 * never touched. The accepted document is the array shape produced by
 * `things-cli --json ...` (built on things.py / the thingsapi JSON
 * schema): a top-level JSON array of task dictionaries with fields
 *
 *   uuid, type ('to-do'|'project'|'heading'), title, subtitle, notes,
 *   status ('incomplete'|'completed'|'canceled'), start
 *   ('Inbox'|'Anytime'|'Someday'), start_date/deadline ('yyyy-MM-dd'),
 *   stop_date/created/modified ('yyyy-MM-dd HH:MM:SS'), reminder_time
 *   ('HH:MM'), tags (array of titles), checklist (array of item dicts
 *   with title + status).
 *
 * Mapping notes:
 * - Only type 'to-do' imports; 'project'/'heading' rows are skipped
 *   with a warning (Erledigen projects are a different entity kind --
 *   the JSON restore is the lossless path).
 * - start_date maps to the task date; to-dos without one (Someday,
 *   Inbox, dateless Anytime) import to the Someday list.
 * - reminder_time maps to startTime (Things has no end time).
 * - deadline has no Erledigen field: it is appended to the notes
 *   ("Deadline: yyyy-MM-dd") instead of being dropped.
 * - checklist items become sub-tasks (completed/canceled status kept).
 * - 'canceled' to-dos import into the trash (Erledigen's closest
 *   equivalent of Things' canceled bucket): restorable, never lost.
 */

import { TASK_CONSTRAINTS } from '../../tasks/task-constraints';
import type { ImportedTask, ImportIssue, ParsedTasks } from '../../types/import';
import { ImportValidationError } from './import-validation-error';
import type { Importer } from './importer';

const MAX_WARNINGS = 100;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The expected Things 3 export entry shape (documentation, not a
 *  type to cast through -- ADR-030: the entry stays
 *  Record<string, unknown> and every field earns its type through a
 *  guard before use). Recognized keys: uuid, type, title, subtitle,
 *  notes, status, start, start_date, deadline, reminder_time, tags,
 *  checklist (each item: title, status), items, index. */
function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export class ThingsJsonImporter implements Importer<ParsedTasks> {
    readonly format = 'things-json';

    import(source: string): ParsedTasks {
        let parsed: unknown;
        try {
            parsed = JSON.parse(source);
        } catch {
            throw new ImportValidationError('Not a valid JSON document');
        }
        if (!Array.isArray(parsed)) {
            throw new ImportValidationError(
                'Not a Things 3 JSON export: expected a top-level array of to-dos',
            );
        }

        const tasks: ImportedTask[] = [];
        const warnings: ImportIssue[] = [];
        const warn = (source: number, message: string): void => {
            if (warnings.length < MAX_WARNINGS) warnings.push({ source, message });
        };

        for (const [index, entry] of parsed.entries()) {
            const source = index + 1;
            if (!isRecord(entry)) {
                warn(source, 'non-object entry skipped');
                continue;
            }
            const type = typeof entry['type'] === 'string' ? entry['type'] : 'to-do';
            const title = typeof entry['title'] === 'string' ? entry['title'].trim() : '';
            const status = typeof entry['status'] === 'string' ? entry['status'] : 'incomplete';

            if (type === 'project' || type === 'heading') {
                warn(source, `${type} "${title}" skipped (only to-dos import)`);
                continue;
            }
            if (type !== 'to-do') {
                warn(source, `unknown type "${type}" skipped`);
                continue;
            }
            if (title === '') {
                warn(source, 'to-do without a title skipped');
                continue;
            }
            if (title.length > TASK_CONSTRAINTS.MAX_TEXT_LENGTH) {
                warn(
                    source,
                    `title longer than ${TASK_CONSTRAINTS.MAX_TEXT_LENGTH} characters skipped`,
                );
                continue;
            }

            let date: string | null = null;
            if (typeof entry['start_date'] === 'string' && ISO_DATE.test(entry['start_date'])) {
                date = entry['start_date'];
            } else if (entry['start_date'] !== undefined && entry['start_date'] !== null) {
                warn(
                    source,
                    `start_date "${String(entry['start_date'])}" is not a yyyy-MM-dd date; imported undated`,
                );
            }

            let startTime: string | null = null;
            if (entry['reminder_time'] !== undefined && entry['reminder_time'] !== null) {
                if (
                    typeof entry['reminder_time'] === 'string' &&
                    /^\d{2}:\d{2}$/.test(entry['reminder_time'])
                ) {
                    startTime = entry['reminder_time'];
                } else {
                    warn(
                        source,
                        `reminder_time "${String(entry['reminder_time'])}" is not an HH:MM time; ignored`,
                    );
                }
            }

            const tags = Array.isArray(entry['tags'])
                ? entry['tags'].filter((tag): tag is string => typeof tag === 'string')
                : [];
            if (
                Array.isArray(entry['tags']) &&
                entry['tags'].some(tag => typeof tag !== 'string')
            ) {
                warn(source, 'some tags were not strings; ignored');
            }

            let notes = typeof entry['notes'] === 'string' ? entry['notes'].trim() : '';
            if (typeof entry['subtitle'] === 'string' && entry['subtitle'].trim() !== '') {
                notes =
                    notes === ''
                        ? entry['subtitle'].trim()
                        : `${entry['subtitle'].trim()}\n${notes}`;
            }
            if (typeof entry['deadline'] === 'string' && ISO_DATE.test(entry['deadline'])) {
                notes = `${notes}\nDeadline: ${entry['deadline']}`.trim();
            }

            const subtasks: ImportedTask[] = [];
            if (Array.isArray(entry['checklist'])) {
                for (const raw of entry['checklist']) {
                    if (!isRecord(raw)) continue;
                    const itemTitle = typeof raw['title'] === 'string' ? raw['title'].trim() : '';
                    if (itemTitle === '') continue;
                    const itemStatus =
                        typeof raw['status'] === 'string' ? raw['status'] : 'incomplete';
                    subtasks.push({
                        text: itemTitle,
                        notes: null,
                        date: null, // checklist items have no own schedule
                        startTime: null,
                        endTime: null,
                        tags: [],
                        completed: itemStatus === 'completed',
                        canceled: itemStatus === 'canceled',
                        subtasks: [],
                    });
                }
            }

            tasks.push({
                text: title,
                notes: notes === '' ? null : notes,
                date,
                startTime,
                endTime: null,
                tags,
                completed: status === 'completed',
                canceled: status === 'canceled',
                subtasks,
            });
        }

        return { tasks, warnings };
    }
}
