# USER-23: The Routines modal

As an app user, I want a rebuilt Routines modal -- orderable cards,
NL-first creation, a detail view with the heatmap and trimmed stats --
so that managing every repeat in my life is one calm screen.

**Status**: done (2026-12-23)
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

## As-built notes (2026-12-23)

- Storage migration 018: position (backfilled from creation order)
  and paused land together; create assigns the next position at the
  end, and both repositories read ORDER BY position with creation
  settling ties -- the in-memory repo learned the order the honest
  way, its contract test failing red until it matched sqlite.
- The delete semantics changed to the audited truth: completed
  instances STAY as plain tasks (unstamped history); every other
  instance goes with the template. The locale's old "existing
  instances are kept" voice retired with it.
- Paused gates generation at the service (both the one-routine and
  the generate-all paths inherit it); instances stay real tasks,
  exactly as the story says.
- The cards reorder two ways that cannot disagree: drag (the
  TaskRow grip-armed pattern) and announced Move up/down buttons
  -- both feed one reorder path that rewrites positions 1..n.
- Trimmed stats: no instance count anywhere, and a routine with no
  completions shows no stat row at all -- in the cards and in the
  detail view alike.
- The budget carries the release's client half (grammar + blend +
  modal): +24 KiB release-scoped, measured 850.2 KiB.

## Notes

Absorbs the UX-audit habits findings: trimmed stats, obvious
per-occurrence edits, delete semantics.

Cross-cutting: weighs accessibility -- orderable cards must be
reorderable from the keyboard and announced (ADR-022, the
full-keyboard rule); no new exposure, reliability rides existing
paths.
