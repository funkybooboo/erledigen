# USER-59: Assignment pings

As a group member, I want a shared item assigned to me to be able
to reach me outside the app -- opt-in, scarce, and kind -- so that
"you said you would" arrives as a courtesy, never a nag.

**Status**: planned
**Version**: v2.3.0

## Acceptance criteria

- [ ] Given a shared item assigned to me, when its time nears,
      then a ping may reach me -- only if I asked for pings, and
      only through the channel I chose (idea 79).
- [ ] Given the interruptions ADR (written with USER-38), when
      this story builds, then assignments inherit its rules:
      appointments guarded first, no chore-poking by default, kind
      wording, never a second inbox (ADR-014, clause 4).
- [ ] Given pings I regret, when I turn them off, then silence is
      immediate and total.

## Notes

Idea 79 governs; idea 53 (delegation needs a home) is the
demand's origin -- "waiting for" gains a voice only at the moment
it matters. The ADR written for USER-38 extends here; no second
interruption philosophy is invented.

Cross-cutting: the same push/email machinery USER-38 ships;
per-user channel consent is data-minimized (no history of pings
kept beyond delivery).
