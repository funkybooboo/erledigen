# DEV-18: The version shape

As a developer, I want every planned version in the same shape and
the queue's one unnamed purpose named -- v1.0.0 stated as the
stability promise, v2.x as sibling sections like the rest -- so
that the roadmap reads as one document with one logic, from
v0.17.0 to v2.5.0.

**Status**: done (2026-12-23, ships with this PR)
**Version**: repo infrastructure, outside the queue

## Acceptance criteria

- [x] The v1.0.0 section states its purpose: the stability promise
      -- pre-1.0's breaking passes are all spent by v0.23.0, so
      1.0 means the single-user product is complete and trusted,
      and the 2.x era's breaking changes arrive as legitimate
      majors. (Was "the gate", purpose unstated.)
- [x] v2.x is eight sibling sections in the house form (thesis +
      numbered stories), not a bulleted list under an umbrella:
      the automation surface, the pocket and the pings, the group,
      the group grows, the bridges, the hosted offering.
- [x] The plans/README conventions line no longer cites the dead
      v0.14.0 deferral, and records the polish-before-redo
      rationale instead of the ambiguous "runs last".
- [x] The full story audit found no other mismatch: every planned
      story queued, every version label true to its roadmap slot,
      every done story genuinely shipped.

## Notes

Origin: the 2026-12-23 session, PR #127's follow-through. The
operator confirmed the shape and named this story.

Cross-cutting: planning documents only.
