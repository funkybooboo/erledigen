# USER-21: A schedule grammar that says what I mean

As an app user, I want to write richer schedules in plain text -- tags
composed with the phrase in any order, until/starting dates, multiple
times a day, monthly rules, biweekly, quarterly, time ranges -- so
that what I type is what happens.

**Status**: planned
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

## Notes

Absorbs the UX-audit habit findings: tags+phrase composition was the
headline gap.

Cross-cutting: weighs security -- a new text-parsing surface, so
its input stays bounded and its regexes anchored (the existing NL
paths' fence); no new exposure beyond it, reliability rides the
existing generation path.
