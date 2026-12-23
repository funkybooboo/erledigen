# ADR-033: Someday Lists Are Tags

Date: 2026-12-23

Status: Accepted (implements in v0.21.0)

## Context

Rule 7's own exception clause -- "someday lists carry no tags of
their own" -- makes someday lists the only grouping in the model
that is not a tag: a second organizing axis, with its own entities
(SomedayTab, SomedayList) and its own membership field
(somedayListId, v0.16.0). ADR-011 already made projects tags;
someday is the odd structure out. The canon (ideas 9, 57, 72, 76)
is plain about the cost: two join keys means two of everything --
filtering, coloring, gathering -- and someday work cannot
participate in the rooms of one house.

## Decision

A someday list is a tag of a `list:` kind, mirroring how a project
owns a `project:`-prefixed tag. The panel keeps its look: lists
render as sections, unlisted items last. Tabs become preference
groupings (or the tab layer dies if single-tab usage is the honest
reality -- settled at build from the operator's own usage).

- SomedayTab, SomedayList, and the task's someday-list field
  retire.
- The export snapshot rides v4 with v3 mapping forward.
- A someday item created bare carries no list tag and renders
  unlisted.

This supersedes the second clause of ADR-010 rule 7 (the join key
is now unconditionally the only one; the clause's intent -- someday
items organize like everything else -- survives by finally being
true of the model itself).

## Rationale

- One join key everywhere: someday items become filterable,
  colorable, and gathered by projects, views, and the mirror
  exactly like day tasks; idea 76's rooms work across the whole
  house at once.
- Read-time organization (idea 72): the model stops carrying a
  second axis nobody queries.
- The panel was already a lens over its lists; it stays a lens,
  now over tags.

## Consequences

### Positive

- The model loses two entities and one membership field; every
  membership question in the product becomes a tag query.
- Saved views (v0.22.0) and the aging clock work uniformly.

### Negative

- A breaking migration -- pre-1.0's one deliberate breaking pass
  for this concept; importers, sanitizers, snapshot versioning,
  and e2e churn together in one version.
