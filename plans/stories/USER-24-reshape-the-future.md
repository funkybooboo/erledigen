# USER-24: Schedule edits reshape the future, never the past

As an app user, I want editing a routine's schedule to offer deleting
uncompleted future instances and regenerating them on the new schedule,
so that my history stays exactly what happened and my future matches
what I now intend.

**Status**: done (2026-12-23)
**Version**: v0.17.0

## Acceptance criteria

- [ ] Given a schedule edit, when it is saved, then it offers to
      reshape future instances -- deleting uncompleted ones and
      regenerating on the new schedule; completed history is never
      touched.
- [ ] Given an until date, when generation passes it, then
      generation stops and an "ended" state shows.
- [ ] Given pause/resume, when either is used, then the semantics
      are manual and reversible.
- [ ] Given the whole path, when anything regenerates, then
      history stays immutable (system rule 9).

## As-built notes (2026-12-23)

- The offer is a confirm dialog on a CHANGED schedule (the detector
  compares every schedule field -- a renamed routine never reshapes).
  Accepting calls POST /api/routines/:id/reshape; declining keeps
  the hand-written future exactly as it is, with no new-schedule
  generation alongside it.
- The server reshape deletes uncompleted instances from the given
  date on (past uncompleted stay -- they are what the user left
  behind) and regenerates through the standard horizon on the
  saved schedule. Idempotency holds: the deleted date+time pairs
  leave the instance set, so regeneration recreates exactly the
  new schedule's instances, never doubles (unit-pinned).
- History is immutable end to end (rule 9): the removed list never
  carries a completed task, and the api + e2e proofs hold one
  completed instance through a reshape untouched.
- The ended state shows: a past until date reads "Ended" on the
  card and in the detail (a future one still reads the date).
- The route is OpenAPI-documented -- the route-parity guard caught
  its absence red before the spec ever shipped.

## Notes

ADR-012, ADR-013. Generation is idempotent and client-driven (v0.8.0
decision stands -- no queued generation job).

Cross-cutting: weighs reliability -- regeneration must stay
idempotent (the existing findByRecurringTaskId skip rule), or
edits would double-create instances; no new exposure, no new a11y
surface beyond USER-23's.
