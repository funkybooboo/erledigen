# USER-22: Words and controls that agree

As an app user, I want natural language and manual controls blended
into one surface, so that typing a schedule and clicking one can never
disagree.

**Status**: done (2026-12-23)
**Version**: v0.17.0

## Acceptance criteria

- [ ] Given a typed schedule, when the manual controls render, then
      they auto-populate and stay editable.
- [ ] Given a touched control, when it settles, then the text
      rewrites to the canonical phrase.
- [ ] Given the blend form, when anything changes, then the live
      hint always shows the understood schedule.

## As-built notes (2026-12-23)

- The agreement is mechanical in both directions through one origin
  flag: typing seeds the controls (the parse effect), and touching a
  control rewrites the text as the name plus the canonical phrase --
  the phrase the parser provably reads back to exactly those fields
  (canonicalSchedulePhrase, shared home beside the parser, its
  round-trip property unit-pinned for every schedule the grammar
  expresses).
- The schedule controls now cover the grammar (they could not
  "agree" with words they cannot represent): times render as one
  chip per time with an add-time input, the range end shows for a
  single time, and the monthly ordinal is a select shown exactly
  when monthly meets one weekday.
- The live hint (aria-live=polite) sits under the schedule in BOTH
  forms -- the Routines form and the task-detail adopt disclosure
  -- always naming the understood schedule in the display voice.
- The adopt disclosure seeds its times from the task's own start
  time, mirroring the server's adopt fallback.

## Notes

System rule 4 ("typed words and manual controls can never disagree")
made mechanical.

Cross-cutting: weighs accessibility -- the controls stay real
inputs reached by Tab with live announcements (ADR-022); touches
no new exposure or failure mode beyond the parser USER-21 fences.
