# USER-49: Stats read a life

As an app user, I want the stats lens to read my whole life back to
me, so that looking in the mirror makes me steer, not sprint.

**Status**: planned
**Version**: v0.22.0

## Acceptance criteria

- [ ] Given routine adherence, when I read it, then it speaks
      consistency ("3 of the last 4 weeks") with make-up framing --
      never a broken-streak red; raw numbers stay available in
      routine detail.
- [ ] Given any tag, when I wonder when I last tended it, then the
      lens shows the most recent completed task wearing it.
- [ ] Given past months, when I look, then day-load history shows
      how heavy my days actually were.
- [ ] Given completions across tags, when I look, then the balance
      of a life is visible -- chores against family against play.

## Notes

ADR-034; ideas 30, 31, 60-61; the spec's readings section. Every
reading is a query over work that already lives on days; zero new
model fields, and nothing is hand-entered -- the readings cannot
drift from the truth they read.

Cross-cutting: AA contrast and honest tone throughout (ADR-022,
idea 59); derivation only -- no new inbound edge.
