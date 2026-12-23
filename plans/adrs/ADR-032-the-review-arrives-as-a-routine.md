# ADR-032: The Review Arrives as a Routine

Date: 2026-12-23

Status: Accepted (implements in v0.21.0)

## Context

The canon's ritual layer is untouched ([../ideas.md](../ideas.md),
ideas 45-49): nothing connects the runway to the horizons. Someday
parks unvisited (ideas 33-35); stats count without reading
(ideas 60-61); the weekly moment that maintains every other idea
does not exist. GTD's keystone, the bullet journal's migration,
and Sunsama's rituals all converge on the same shape: a recurring
moment of stepping back, short and kind, or the whole edifice
quietly rots.

## Decision

One seeded routine, "Review the week", arrives Sunday -- plain
data, owned and editable like any routine; the seed never returns
once changed or deleted. The review lens -- a read-only surface,
reachable any time by rail icon or key -- pre-computes from what
exists:

- last week's wins (completions worth noting)
- slips and releases (what the catch-up strip and the week's
  decisions made)
- routine adherence, in make-up framing
- next week's density
- the aging questions (stale someday items surfaced for keep /
  schedule / release)
- any open catch-up

Touching a someday item -- any edit, or a deliberate keep at
review -- refreshes its age. The lens is never a queue (ADR-014,
clause 4): completing the routine requires nothing, and visiting
the lens clears nothing.

## Rationale

- Idea 47: the system schedules its own upkeep -- the moment that
  maintains everything is exactly the moment a busy week eats
  first, so it arrives like any other repeat.
- As data, not code, the user owns even the ritual (rule 10's
  spirit): schedule it Saturday, delete it, or ignore the
  doorbell; the lens stands regardless.
- Every section is a query over work that already lives on days
  and lists (rule 8, rule 11): no new entity, no new entry, no
  second truth to maintain.

## Consequences

### Positive

- The someday panel, the stats, and the routines stop being
  furniture and become a practice.
- Zero new schema; the lens composes the catch-up strip (ADR-031),
  the aging clock, and existing streak math.

### Negative

- A bootstrap seed lands with the version (a default routine row);
  seeds are new territory -- the seeding must be idempotent and
  must never fight a user's deliberate change.
- The lens's sections are leanings recorded in USER-45, settled at
  build, not promises.
