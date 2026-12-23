# USER-50: The day's weight

As an app user, I want to see how much my day holds, so that
adding the eighteenth promise is a decision, not a surprise.

**Status**: planned
**Version**: v0.22.0

## Acceptance criteria

- [ ] Given today, when it holds many promises, then its weight
      shows on the page -- advising, never forbidding.
- [ ] Given the calendar's month view, when days carry weight,
      then their density reads there too (riding USER-31's density
      work).

## Notes

Idea 19; the spec's readings section; Personal Kanban's visibility
rule, softened to advice. The weight is a count already in the
data -- no new truth, only a new place it shows.

Cross-cutting: nothing new parses; a visible count, not a
calculating engine.
