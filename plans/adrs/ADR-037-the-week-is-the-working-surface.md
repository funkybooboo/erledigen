# ADR-037: The Week Is the Working Surface

Date: 2026-12-23

Status: Accepted (implements in v0.19.0, the UI redo)

## Context

The shipped day list is a continuously-scrolling ribbon of day
sections: one gesture reaches any day, and the month minimap maps
position. Dogfooding, Teuxdeux's week spread (the product's stated
base), and the canon all push the other way. The week is the
natural planning unit (idea 49); boundaries create the fresh-start
effect (idea 20); a week seen at once makes day-load honest by
comparison (ideas 18-19); a group reads a week at a glance
(idea 52); printing wants a bounded page (USER-35); the phone
wants a bounded, light surface (idea 80). The ribbon serves doing
but not choosing -- and a book, the product's own metaphor, has
bounded pages, not infinite scroll.

## Decision

The scrollable ribbon retires -- not as a default with an escape
hatch, but entirely (idea 78: one opinion per question). The
working surface is a **bounded week spread**:

- Seven days by default, today anchored and visually emphasized:
  the week for choosing, today for doing, one screen.
- A single honest preference: spread length -- 1, 3, 5, or 7 days.
  The lengths serve screens as much as lives: 1 is the today
  focus, 5 the work week, 7 the group week, and the shorter
  lengths are how the spread re-flows across device classes --
  wide monitor to laptop to tablet to phone, smaller devices
  defaulting shorter (ideas 80, 82).
- Navigation: previous/next week and a persistent today anchor;
  the calendar lens stays the far jump, and it becomes the drop
  target for parked items -- the one interaction the ribbon owned.
- With the main surface changing, the redo goes back to the
  drawing board for every zone, not just the list: where the
  lenses live (the icon rail is one candidate, not a given), where
  the someday panel lives (a right panel is one candidate; a
  drawer or sheet another), whether a bottom bar exists at all,
  and what a modal becomes on a phone. The spread is the center
  the other zones arrange around.

## Rationale

- Boundaries are load-bearing: a page that ends is what makes the
  Sunday-night review and Monday's fresh start real. A ribbon
  never closes anything.
- The week seen at once is the group surface already queued
  (USER-54 re-scoped: group dressing on the surface that now
  exists) and the printable page (USER-35).
- The ribbon's jobs each have a better home: tomorrow is always
  visible on the spread; the month's shape is the calendar lens
  (USER-31); far days are the grammar and the calendar jump; the
  one owned interaction -- dropping a parked item on a far day --
  moves to the calendar lens, already the jump surface.
- Revival clause: if lived experience after the redo demands the
  ribbon, a superseding ADR brings it back. Nothing is dogma (the
  ADR-014 pattern).

## Consequences

### Positive

- The planning unit and the display unit agree; load is honest by
  looking; fresh starts are structural.
- One layout to build, test, and carry to every screen -- not two.
- The redo becomes a true re-lay with a center to arrange around,
  and the device classes (idea 80) get their answer in the same
  decision.

### Negative

- The most identity-adjacent change of the redo: more felt than
  any arc story. The mock round must include bounded-spread
  candidates, judged by eyeballs before anything ships.
- The minimap's fate opens (week strip or retirement -- a
  mock-round question).
- e2e navigation relearns; drag-to-far-day is rebuilt on the
  calendar lens.
