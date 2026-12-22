/**
 * SomedayList -- one list inside a Someday tab (USER-16, ADR-011).
 *
 * Lists are not tied to a date; tasks parked in them are undated
 * backlog. Plain lists carry no tag of their own -- a list under a
 * project tab inherits the project's tag (the tab carries it).
 */

export interface SomedayList {
    id: string;
    tabId: string;
    name: string;
    position: number;
    createdAt: string;
}

export type CreateSomedayListInput = {
    tabId: string;
    name: string;
    position: number;
};

export type UpdateSomedayListInput = Partial<{
    tabId: string;
    name: string;
    position: number;
}>;

/** The fixed id of the default list the migration seeds under the
 *  default tab (both named "Someday" -- the story's default tab +
 *  list). Unlike the tab, the list is deletable like any other. */
export const DEFAULT_SOMEDAY_LIST_ID = 'default-list';
