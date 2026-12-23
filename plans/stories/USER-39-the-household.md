# USER-39: The household (multi-user)

As an app user, I want my household to share one instance with me
-- shared appointments and chores, our own private runways -- so
that the unit of daily life is the unit of the system.

**Status**: planned
**Version**: v2.2.0

## Acceptance criteria

- [ ] Passwordless auth: passkeys (WebAuthn) primary, magic-link
      email fallback
- [ ] Sessions: short-lived JWTs + refresh rotation; httpOnly
      SameSite cookies, never localStorage
- [ ] All data scoped per user (tasks, projects, lists,
      preferences)
- [ ] A shared surface: appointments and chores marked shared read
      in both runways; each person's day list otherwise private
- [ ] Account deletion purges everything immediately; data
      minimization by design (no name, no phone, no picture)

## Notes

Re-targeted 2026-12-23 (was "multi-user auth"): the household is
the canon's unit ([../ideas.md](../ideas.md), ideas 50-55) and
ADR-035's stage 2 -- auth turns people from tags (ADR-014) into
entities, and the feed's horizon sharing gains a co-editing
present. Share the horizon, not the whole mind (idea 51). Runs
with OPS-10 (PostgreSQL at scale).
