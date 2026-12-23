# USER-45: The weekly review arrives

As an app user, I want a weekly review that arrives like any other
routine, so that the moment that maintains everything is scheduled
by the system and owned by me.

**Status**: planned
**Version**: v0.21.0

## Acceptance criteria

- [ ] Given a fresh install, when it first runs, then a "Review the
      week" routine exists on Sunday -- plain data I can edit,
      move, or delete.
- [ ] Given the seeded routine deleted, when I open the app again,
      then the review lens remains and the seed never returns.
- [ ] Given the review lens, when opened from the rail or a key,
      then one scroll shows: last week's wins, slips and releases,
      adherence in make-up framing, next week's density, the aging
      questions, and any open catch-up.
- [ ] Given a someday item at review, when I choose keep, then its
      age refreshes (touching is touching).

## Notes

ADR-032; ideas 45-48; the spec's rituals section. The lens is
read-only derivation; the routine is the doorbell, not a debt.

Leanings recorded for build: section order; whether the lens links
into the day's note for a short written reflection; the seed's
exact schedule and whether it carries a tag.

The lens teaches itself (idea 81): its first appearance explains
its sections in its own voice. And its gentlest section is
looking back -- the done week, warmly (idea 87).

Cross-cutting: one column, keyboard-navigable, live regions for
its readings (ADR-022); no new inbound edge -- the lens queries
what exists.
