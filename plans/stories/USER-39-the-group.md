# USER-39: The group (multi-user)

As an app user, I want my group -- a household, a work team, a
study group, or a mix -- to share one instance with me: shared
items in our common layer, private runways for the rest, so that
the unit of shared life and shared work is the unit of the
system.

**Status**: planned
**Version**: v2.2.0

## Acceptance criteria

- [ ] Passwordless auth: passkeys (WebAuthn) primary, magic-link
      email fallback
- [ ] Sessions: short-lived JWTs + refresh rotation; httpOnly
      SameSite cookies, never localStorage
- [ ] All data scoped per user (tasks, projects, lists,
      preferences)
- [ ] A shared surface: items marked shared (appointments, chores,
      tasks) read in every member's runway; each member's own day
      list otherwise private
- [ ] A group may be a family, a team, a class, or a mix -- the
      shared surface answers any of them (the fridge calendar, the
      wall board, and the study planner are one species)
- [ ] Account deletion purges everything immediately; data
      minimization by design (no name, no phone, no picture)

## Notes

Re-targeted 2026-12-23 (was "multi-user auth", briefly "the
household"): the group is the canon's unit
([../ideas.md](../ideas.md), ideas 50-56) and ADR-035's stage 2 --
auth turns people from tags (ADR-014) into entities. Share the
horizon, not the whole mind (idea 51). Open leaning recorded: one
group per instance ships first; a member belonging to several
groups at once (family + team) is its own story after v2.2.0.
Runs with OPS-10 (PostgreSQL at scale).
