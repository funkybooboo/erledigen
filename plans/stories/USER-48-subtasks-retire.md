# USER-48: Subtasks retire

As an app user, I want subtasks replaced by the two honest shapes
for multi-step work, so that every item lives flat in one home like
everything else.

**Status**: planned
**Version**: v0.21.0

## Acceptance criteria

- [ ] Given tasks with children, when the migration runs, then
      every child survives as a flat task wearing its parent's
      tags -- nothing is lost.
- [ ] Given task detail, when the version ships, then no subtasks
      panel, no parent field, no completion roll-up anywhere.
- [ ] Given the grammar and the docs, when the version ships, then
      the two honest shapes are what they say: a project tag for
      steps that deserve days, a checklist note for steps that do
      not yet.

## Notes

ADR-036; the operator confirmed the removal 2026-12-23. The
migration must run against real nested data, not just clean
fixtures.

Cross-cutting: importers keep accepting old shapes by flattening
them the same way (ADR-009's forward-compatibility clause).
