# USER-58: A place in every group

As an app user, I want to belong to several groups at once -- my
family, my work team, my class -- so that one instance carries
every shared life I am part of, without forcing them into one pot.

**Status**: planned
**Version**: v2.3.0

## Acceptance criteria

- [ ] Given the group (v2.2.0), when a second group is created,
      then each group owns its shared surface, its members, and
      its invitations.
- [ ] Given me in two groups, when I open my week, then shared
      items from both groups read in my one runway, each carrying
      its group's chip.
- [ ] Given a group I leave, when I leave it, then my own work
      stays mine and the group's shared truth stays with the group
      (idea 74: leaving is as easy as staying, at every scale).

## Notes

The leaning recorded in USER-39 graduates: one group per instance
shipped first (v2.2.0); this is the multi-group follow-through.
Ideas 50-56 unchanged -- each group is still a small group sharing
a horizon, never a whole mind (idea 51).

Cross-cutting: per-group scoping extends the v2.2.0 data model
without forking it; invitations are validated edges like any
other inbound data (ADR-028, ADR-030).
