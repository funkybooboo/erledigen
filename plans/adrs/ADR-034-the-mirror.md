# ADR-034: The Mirror -- Readings of a Whole Life

Date: 2026-12-23

Status: Accepted (implements in v0.22.0)

## Context

Stats today count: badges, streaks, totals. The canon
([../ideas.md](../ideas.md), ideas 60-61) asks the lens to answer
honest questions instead -- what did I actually do; what did I not
do, and was that my choice; is my life all chores. Idea 30 and the
streak research (broken streaks reduce engagement; make-up framing
increases it) forbid shame as a reading. Idea 59 makes tone a
design property.

## Decision

The Stats lens (USER-32's rename, v0.18.0) becomes the mirror:

- Routine adherence restated as consistency ("3 of the last 4
  weeks") over the existing heatmap, with make-up framing; raw
  numbers stay available in routine detail; no broken-streak reds.
- Per-tag balance over time -- the mix of a life, visible.
- A last-tended reading per tag: the most recent completed task
  wearing it (the garden question, idea 39).
- Day-load history and the day's weight on today (advising, never
  forbidding; idea 19).

Saved views join the same version: named filter sets
(tags, completion, date range), keyboard-switchable -- the rooms
of one house (idea 76).

Every reading is a query over work that already lives on days and
lists: no new model fields, no hand-entered anything (idea 61's
honesty clause).

## Rationale

- What the system measures is what the life becomes (idea 60): a
  scoreboard optimizes a chore machine; a mirror invites steering.
- Zero schema is not just elegance -- it is the honesty guarantee.
  Derived readings cannot drift from the truth they read.

## Consequences

### Positive

- The lens family (stats, review, project homes, someday panel)
  gains one shared grammar of readings.

### Negative

- Existing streak badges re-present; the re-presentation must not
  lose the raw data curious users want.
- Fading and phrasing must pass AA contrast and honest tone -- the
  readings are user-facing prose, not just numbers.
