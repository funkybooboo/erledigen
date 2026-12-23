# USER-54: The week spread

As an app user, I want the week on one page, so that anyone in the
house can see its shape in a glance -- the fridge calendar, with
an engine.

**Status**: planned
**Version**: v0.23.0

## Acceptance criteria

- [ ] Given any week, when I open the spread, then its seven days
      read at a glance, person tags visible on their rows.
- [ ] Given the LAN, when anyone opens the app, then the spread
      reads the same truth -- single-user today, honest about it;
      shared editing is the v2.2.0 household, not this.

## Notes

Ideas 52, 55 (the fridge calendar: one glance says who is doing
what, when); ADR-035's stage 1; the spec's household section.
Printing rides USER-35's print work.

Cross-cutting: the spread is a lens over days that already exist;
keyboard-navigable like every surface (ADR-022).
