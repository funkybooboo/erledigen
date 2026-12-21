# USER-22: Words and controls that agree

As an app user, I want natural language and manual controls blended
into one surface, so that typing a schedule and clicking one can never
disagree.

**Status**: planned
**Version**: v0.17.0

## Acceptance criteria

- [ ] Given a typed schedule, when the manual controls render, then
      they auto-populate and stay editable.
- [ ] Given a touched control, when it settles, then the text
      rewrites to the canonical phrase.
- [ ] Given the blend form, when anything changes, then the live
      hint always shows the understood schedule.

## Notes

System rule 4 ("typed words and manual controls can never disagree")
made mechanical.

Cross-cutting: weighs accessibility -- the controls stay real
inputs reached by Tab with live announcements (ADR-022); touches
no new exposure or failure mode beyond the parser USER-21 fences.
