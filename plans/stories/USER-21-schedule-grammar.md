# USER-21: A schedule grammar that says what I mean

As an app user, I want to write richer schedules in plain text -- tags
composed with the phrase in any order, until/starting dates, multiple
times a day, monthly rules, biweekly, quarterly, time ranges -- so
that what I type is what happens.

**Status**: done (2026-12-23)
**Version**: v0.17.0

## Acceptance criteria

- [ ] Given a phrase with tags and a recurrence in either order
      ("water plants #home every mon and wed" == "water plants
      every mon and wed #home"), when it is parsed, then both
      readings produce the same routine.
- [ ] Given "until <date>" or "starting <date>", when the phrase is
      parsed, then the routine carries the bound.
- [ ] Given "twice a day" or multiple times ("at 9am and 5pm"),
      when parsed, then times[] grows from a single startTime, one
      instance per time.
- [ ] Given "the first/last <weekday> of the month", "biweekly",
      "quarterly", or a time range ("4 to 5pm"), when parsed, then
      the schedule is exactly what the words said.
- [ ] Given the parser, when any phrase runs through it, then it
      stays trailing-only, ordered anchored regexes, fully
      unit-tested (the Bun backtracking rule in code-standards).

## As-built notes (2026-12-23)

- The model grew three fields: times[] (one instance per time,
  bounded at ROUTINE_MAX_TIMES = 8), endTime (the range), and
  monthWeekOrdinal (first/second/third/fourth/last + a single
  daysOfWeek entry). startTime retired INTO times -- migration 017
  carries the data across as a one-element list, and the v1/v2
  snapshot maps do the same (v3 was never released, so the new
  fields ride v3 without a fourth version).
- Generation idempotency keys on date AND time now: re-running a
  window skips exactly the pairs that exist, and a multi-time day
  holds one instance per time (api-proven).
- "twice a day" completes only with its times -- a multiplicity
  promise without times is not a schedule, and the parse honestly
  falls back to a plain task.
- A time range must stand alone ("at 4 to 5pm", never inside a
  list); a year-less bound date resolves against the caller's
  today (parseRecurrence's new optional second argument).
- The clause peels use tempered captures (one lookahead level,
  no nested optionals -- safe under the Bun backtracking rule);
  the order-sensitivity bug they fix ("until jan 31 starting feb 1"
  swallowed both clauses) is pinned by the either-order test.
- The budget paid the grammar's price: +12 KiB (measured
  830.9 KiB against 812) -- a 1 KiB margin is no margin for the
  USER-22 blend still shipping in this release.

## Notes

Absorbs the UX-audit habit findings: tags+phrase composition was the
headline gap.

Cross-cutting: weighs security -- a new text-parsing surface, so
its input stays bounded and its regexes anchored (the existing NL
paths' fence); no new exposure beyond it, reliability rides the
existing generation path.
