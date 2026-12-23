# ADR-035: Sharing Is a Feed Before It Is an App

Date: 2026-12-23

Status: Accepted (implements in v0.23.0; stage 2 re-targets v2.2.0)

## Context

The canon's group cluster ([../ideas.md](../ideas.md),
ideas 50-55) has no surface. ADR-014 settled the pre-auth shape --
people are tags -- and blessed a paper-family-calendar reading of
sharing, but the feed's realities constrain the design: Google
Calendar re-fetches subscribed calendar feeds every 12 to 24 hours
with no way to force it; Apple refreshes roughly hourly. A feed is
a horizon bridge (appointments, milestones, dates planned ahead),
not a live view of today. The self-hosted idiom is read-only,
tokenized calendar feeds -- the pattern the Vikunja community asks
for and Nextcloud serves -- while CalDAV is heavyweight,
alpha-quality even in mature products, and consumer calendars do
not render todo-format tasks at all.

## Decision

**Stage 1 (v0.23.0): the feed.**

- Revocable token calendar endpoints export tasks as calendar
  events: timed tasks as timed events, dated-untimed tasks as
  all-day events. Nothing rides the todo format.
- The feed serves the horizon, and the docs say so honestly:
  refresh follows the subscriber's app, up to a day on Google.
- `person:` and `waiting:` tag-kinds join the existing kind system
  (ADR-014 anticipated the first).
- A read-only week spread -- the fridge calendar -- serves anyone
  on the LAN: one glance, who is doing what, when.

**Stage 2 (v2.2.0): the group.** USER-39 re-titled: auth turns
people from tags into entities -- passkeys, per-user scoping, a
shared surface for any small group: a household, a work team, a
study group, or a mix. Shared items read in every member's
runway; each member's own list stays private.

## Rationale

- Idea 54: the shared system must survive its least interested
  member -- whoever needs the horizon subscribes from the calendar
  they already live in and never opens this app.
- Idea 75: nothing leaves the hardware without the owner asking --
  the owner creates the token, hands it out, and can revoke it.
- No sync machinery, no CalDAV, no auth surface for stage 1: a
  projection endpoint plus the existing tag-kind system.

## Consequences

### Positive

- The horizon is shareable now, with zero new accounts and zero
  new trust decisions beyond one revocable token.

### Negative

- A token URL is a bearer secret until revoked -- documented, not
  solved; the settings surface must make revocation one click.
- The live day is not the feed; over-promising staleness would be
  a lie the docs must never tell.
- Full co-editing waits for v2.2.0; requests for it sooner are
  answered by the re-target, not by stage-1 scope creep.
