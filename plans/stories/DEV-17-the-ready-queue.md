# DEV-17: The ready queue

As a developer, I want the roadmap clean, current, and complete --
the pre-1.0 queue true, the v2 arc planned end to end, and the
queue's dead ideas actually dead -- so that the queue can be read
in one sitting and trusted as the plan.

**Status**: done (2026-12-23, ships with this PR)
**Version**: repo infrastructure, outside the queue

## Acceptance criteria

- [x] The v0.14.0 deferred slot is gone: time-awareness shipped
      where the user lives (times on tasks, arrival ordering, the
      week spread, the feed), and the dead-ideas convention --
      removed completely, git history is the archive -- finally
      applies to it.
- [x] USER-40 (capacity automation) is removed completely: it
      contradicted ADR-031 (debt framing), ADR-013 (continuous
      resort), idea 19 (advises, never forbids), and DEV-16's
      burial of the dependency concept. Its honest kernel --
      automation that respects my pace -- is recorded as a leaning
      on DEV-4.
- [x] The Now line names the actual next story (USER-23).
- [x] The v1.0 gate speaks the post-redo surface (the spread).
- [x] The v2 arc is planned end to end: six named versions with
      theses, from the automation surface to the hosted offering,
      with three new stories (USER-57, USER-58, USER-59) named by
      the operator 2026-12-23.

## Notes

Origin: the 2026-12-23 session, after PR #126 merged the canon and
the arcs. The operator confirmed both deaths and the v2 shape.

Cross-cutting: planning documents only -- no runtime surface, no
new edge, no failure mode.
