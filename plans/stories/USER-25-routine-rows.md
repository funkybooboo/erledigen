# USER-25: Routine rows read as routine rows

As an app user, I want the day list to make routine instances obvious
and clickable -- the row icon opens the routine's detail, and rows
carry no decorative left-edge color -- so that recurring work is
identifiable without visual noise.

**Status**: done (2026-12-23)
**Version**: v0.17.0

## Acceptance criteria

- [ ] Given a row's recurrence icon, when it is clicked, then the
      Routines modal opens at that routine's detail (UX-audit
      finding: no more hunting through the modal).
- [ ] Given a routine instance row, when it renders, then it
      carries no left-edge coloring (UX-audit finding: the icon is
      the only marker).
- [ ] Given the detail, when the jump-back is used, then the
      routine's instances on days are reachable from it.

## As-built notes (2026-12-23)

- The recurrence icon is now a real, labeled BUTTON whose click
  opens the Routines modal straight at that routine's detail
  (openModal('routines', { routineId }) -- the same param pattern
  the Projects modal set). The row's own click paths keep their
  semantics (stopPropagation).
- The routine row's left-edge inset bar is gone: the icon --
  shape + accent + label -- is the only marker (criterion 2's
  non-color identification survives by being MORE than color).
  The priority-sort borders stay until USER-26 kills the mode
  with them, per ADR-013.
- The reachability half: the detail view lists the routine's
  instances the day list holds (the hydrated window, most
  recent first, bounded at 14 chips), each opening that task's
  detail -- row -> detail -> instance -> task detail -> day.

## Notes

ADR-013; the priority-sort left borders die with the sort mode
(USER-26).

Cross-cutting: weighs accessibility -- the icon stays a real
button with a label (ADR-022); removing the left-edge color must
not remove the non-color identification; touches no exposure or
failure mode.
