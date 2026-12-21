# USER-23: The Routines modal

As an app user, I want a rebuilt Routines modal -- orderable cards,
NL-first creation, a detail view with the heatmap and trimmed stats --
so that managing every repeat in my life is one calm screen.

**Status**: planned
**Version**: v0.17.0

## Acceptance criteria

- [ ] Given the Routines modal, when cards are reordered (drag or
      keyboard), then the routine order persists, each card showing
      name, canonical schedule, streak, paused/ended state.
- [ ] Given creation, when it opens NL-first, then the blend form
      (USER-22) carries it.
- [ ] Given a routine's detail, when it opens, then it shows the
      heatmap, trimmed stats (no instance count, no empty stats for
      fresh routines), until field, pause/resume (generation stops;
      instances stay real tasks), editable start date (affects
      future generation only), richer monthly rules.
- [ ] Given a per-occurrence edit, when one day's instance changes,
      then the template is never touched (instances are real tasks).
- [ ] Given delete, when it is chosen, then past completed
      instances stay and the rest are removed.

## Notes

Absorbs the UX-audit habits findings: trimmed stats, obvious
per-occurrence edits, delete semantics.

Cross-cutting: weighs accessibility -- orderable cards must be
reorderable from the keyboard and announced (ADR-022, the
full-keyboard rule); no new exposure, reliability rides existing
paths.
