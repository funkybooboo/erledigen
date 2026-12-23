# USER-27: Sections are heading tasks

As an app user, I want a task whose text starts with "# " (for
example "# Morning") to render as a section header inside the day,
with its own inline add beneath it, so that I can structure a day the
way a paper calendar does.

**Status**: done (2026-12-23)
**Version**: v0.17.0

## Acceptance criteria

- [ ] Given a task whose text starts with "# ", when the day
      renders, then it renders as a section header in the day list
      (same syntax as the v0.10.0 live-markdown titles).
- [ ] Given a section, when it renders, then its own inline add
      sits beneath it.
- [ ] Given sections and tasks, when the day is read, then they
      are one manual sequence; a task belongs to the section above
      it by position.
- [ ] Given "#word" with no space, when text is parsed, then it
      stays a tag (no collision with sections).

## As-built notes (2026-12-23)

- Sections are a RENDERING of real tasks -- no model change, no
  migration: "# " starts the text, the v0.10.0 title renderer
  already bolds it, and the row announces role="heading" with no
  checkbox or grip. "#word" keeps its tag semantics -- the space
  is the syntax, no collision by construction (e2e-pinned).
- The section's own inline add sits beneath the heading and
  creates through a new afterTaskId placement hint on the create
  input: the server lands the arrival directly after the anchor,
  renumbering the day densely while preserving every existing
  row's displayed order (the same renumber the drag machinery
  performs -- USER-26's machinery, one more caller). An unknown
  anchor sinks the arrival instead of failing it: the add's
  meaning survives a deleted heading.
- One manual sequence: sections and tasks are one list, one focus
  order, drag moves them all the same way.

## Notes

ADR-013; grounds the in-day sections the v0.10.0 title renderer
prepared.

Cross-cutting: weighs accessibility -- section headers announce
as headings, and the section/task sequence stays one focus order
(ADR-022); the "# " prefix rides the existing safe-by-construction
renderer (ADR-015), no new exposure.
