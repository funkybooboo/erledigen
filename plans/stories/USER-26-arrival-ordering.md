# USER-26: Arrivals placed once, then my order is sovereign

As an app user, I want fresh tasks and routine instances to arrive in a
sensible position (routine order, time, or the bottom) and to then stay
exactly where I put them, so that nothing ever reorders my day behind
my back.

**Status**: done (2026-12-23)
**Version**: v0.17.0

## Acceptance criteria

- [ ] Given fresh instances on a day, when they arrive, then
      routine order drives their arrival position.
- [ ] Given a task created with a time, when it lands, then it
      slots in by time among the day's timed tasks; untimed
      arrivals land at the bottom.
- [ ] Given a dragged row, when the drag settles, then that
      placement is mine forever -- both rules apply to ARRIVALS
      only, never to existing rows.
- [ ] Given the priority sort mode, when v0.17.0 ships, then it is
      RETIRED (a v0.6.0-style reversal): continuous sorts violate
      manual sovereignty; p1/p2/p3 stay as colored tags.

## As-built notes (2026-12-23)

- The priority sort mode is RETIRED (ADR-013's v0.6.0-style
  reversal): sortMode's union shrinks to 'manual', the Filter
  modal's sort section dies, DayList stops sorting, the TaskRow
  priority borders die, and sortTasksForView with its rank helper
  leave the codebase entirely. p1/p2/p3 stay as colored tags.
  A snapshot carrying the retired word restores as 'manual' --
  the sanitize path maps the unknown to the only mode, and the
  repository contract test now proves it with an explicit
  junk-from-the-wire cast.
- The contract suite caught a parity bug in the wake: the
  in-memory preferences repo never sanitized its reads (the
  sqlite one does, since DEV-14) -- it now runs the same shared
  sanitizeUserPreferences on get (ADR-030 parity restored).
- Arrivals placed once: a dated, timed task slots BY TIME among
  its day's timed positioned rows, renumbering the day densely
  while preserving every existing row's displayed order exactly
  (automation places arrivals; handwriting stays put). Untimed
  arrivals sink (position stays null). Routine instances land
  in card order for free: the repos read ORDER BY position
  (USER-23), generate-all iterates in card order, and the
  unplaced tail's createdAt tie-break preserves that order --
  unit-pinned with a two-routine card-order test.
- The bundle got SMALLER: the mode's death outweighs the slot
  logic (measured 852.0 KiB, sixteen under the ceiling).

## Notes

ADR-013: automation only ever positions arrivals, never existing
rows. System rule 5 made real.

Cross-cutting: weighs reliability -- arrival placement must be
idempotent and must not reorder on re-render or refetch (the
store-coverage paths are its fence); no new exposure; no new a11y
surface.
