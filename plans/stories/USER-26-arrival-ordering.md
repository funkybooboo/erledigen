# USER-26: Arrivals placed once, then my order is sovereign

As an app user, I want fresh tasks and routine instances to arrive in a
sensible position (routine order, time, or the bottom) and to then stay
exactly where I put them, so that nothing ever reorders my day behind
my back.

**Status**: planned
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

## Notes

ADR-013: automation only ever positions arrivals, never existing
rows. System rule 5 made real.

Cross-cutting: weighs reliability -- arrival placement must be
idempotent and must not reorder on re-render or refetch (the
store-coverage paths are its fence); no new exposure; no new a11y
surface.
