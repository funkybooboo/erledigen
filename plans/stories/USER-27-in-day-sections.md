# USER-27: Sections are heading tasks

As an app user, I want a task whose text starts with "# " (for
example "# Morning") to render as a section header inside the day,
with its own inline add beneath it, so that I can structure a day the
way a paper calendar does.

**Status**: planned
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

## Notes

ADR-013; grounds the in-day sections the v0.10.0 title renderer
prepared.

Cross-cutting: weighs accessibility -- section headers announce
as headings, and the section/task sequence stays one focus order
(ADR-022); the "# " prefix rides the existing safe-by-construction
renderer (ADR-015), no new exposure.
