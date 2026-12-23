# USER-46: Someday ages

As an app user, I want parked items to age visibly, so that my
maybe list asks me to re-decide instead of becoming a museum.

**Status**: planned
**Version**: v0.21.0

## Acceptance criteria

- [ ] Given a someday item untouched, when time passes, then its
      age grows (derived from the task's last touch; any edit
      refreshes it).
- [ ] Given the someday panel, when items age, then they fade
      subtly -- no counts, no red, no shame (idea 59).
- [ ] Given the review lens, when items have gone stale, then they
      surface for keep / schedule / release.

## Notes

Ideas 32-35; ADR-032; the spec's rituals section. Zero new schema:
age derives from the existing last-touched stamp on every task.

Cross-cutting: fading respects AA contrast in both themes
(ADR-022); derivation only -- nothing to enter, nothing to lose.
