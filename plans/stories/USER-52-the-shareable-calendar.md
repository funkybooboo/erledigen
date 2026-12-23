# USER-52: The shareable calendar

As an app user, I want a revocable calendar feed of my horizon, so
that the people I share commitments with see the appointments and
milestones that concern us, from the calendars they already live
in.

**Status**: planned
**Version**: v0.23.0

## Acceptance criteria

- [ ] Given settings, when I create a feed, then a token URL serves
      my chosen scope and I can revoke it any time.
- [ ] Given timed tasks, when exported, then they are timed
      calendar events; dated-untimed tasks are all-day events; both
      render in consumer calendars (nothing rides the todo format).
- [ ] Given a revoked token, when fetched, then the feed answers
      nothing.
- [ ] Given the docs, when they subscribe, then they state the
      truth: refresh follows their app's schedule (Google: up to a
      day), so this is the horizon, not the live day.

## Notes

ADR-035; ideas 50-55; the spec's group section. The token is a
bearer secret until revoked -- documented plainly. The feed is
personal: each member needing the horizon subscribes from
wherever they already live -- a spouse's calendar app, a
teammate's, a classmate's. Leanings for
build: the feed's diet (leaning: appointments by default, wider
diets optional); one feed or several named ones.

Cross-cutting: the token endpoint is unauthenticated by design --
it must serve exactly its scope and nothing more; the settings
surface makes revocation one click.
