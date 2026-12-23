# USER-54: The week spread

As an app user, I want the week on one page, so that anyone in
the group can see its shape in a glance -- the fridge calendar
and the wall board, with an engine.

**Status**: planned
**Version**: v0.23.0

## Acceptance criteria

- [ ] Given any week, when I open the spread, then its seven days
      read at a glance, person tags visible on their rows.
- [ ] Given the LAN, when anyone opens the app, then the spread
      reads the same truth -- single-user today, honest about it;
      shared editing is the v2.2.0 group, not this.

## Notes

Ideas 52, 55 (the fridge calendar: one glance says who is doing
what, when); ADR-035's stage 1; the spec's group section.
Re-scoped 2026-12-23 by ADR-037: the week spread is the app's
working surface from the redo onward, so this story becomes the
group's dressing on the surface that already exists -- person
tags visible on their rows here, full sharing at v2.2.0; the
read-only-on-the-LAN criterion stands.
Printing rides USER-35's print work.

Cross-cutting: the spread is a lens over days that already exist;
keyboard-navigable like every surface (ADR-022).
