# USER-43: The catch-up moment

As an app user, I want what past days hold surfaced once on today
-- keep, park, or release -- so that my day starts as a fresh page
I write, not an invoice I inherit.

**Status**: planned
**Version**: v0.20.0

## Acceptance criteria

- [ ] Given hand-written tasks unfinished on past days, when today
      renders, then a quiet strip at the top of today lists them,
      each with three verbs: keep, park, release.
- [ ] Given keep, when I choose it, then the task arrives on today
      placed once (ADR-013) and never moves again.
- [ ] Given park, when I choose it, then the task loses its date
      and returns to its list.
- [ ] Given release, when I choose it, then the task soft-deletes,
      and the review lens later reads releases as choices made.
- [ ] Given routine instances unfinished on past days, when the
      strip renders, then they carry no verbs.
- [ ] Given the strip, when I ignore it and drag by hand, then
      everything works exactly as before.

## Notes

ADR-031; ideas 20-22; the spec's fresh-page section
([../specs/the-canon-review.md](../specs/the-canon-review.md)).
The strip is a lens (ADR-014, clause 4), never a queue.

Leanings recorded for build, not promises: strip persistence
(leaning: always visible, visually quiet); the exact wording of
the three verbs; how past days fade their unfinished rows.

The strip teaches itself (idea 81): its first appearance
explains the three verbs in its own voice, and never nags again.

Cross-cutting: every verb keyboard-operable and announced politely
(ADR-022); the strip reads existing data and parses nothing new;
it derives, so it adds no failure mode of its own.
