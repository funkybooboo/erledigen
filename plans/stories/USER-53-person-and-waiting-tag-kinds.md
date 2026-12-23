# USER-53: Person and waiting tag-kinds

As an app user, I want person and waiting as first-class tag
kinds, so that who a thing is for and what I am owed are colored,
filterable facts.

**Status**: planned
**Version**: v0.23.0

## Acceptance criteria

- [ ] Given tag kinds, when I create `person:` or `waiting:` kinds,
      then they resolve, color, and filter exactly like priority
      and project do today.

## Notes

ADR-014 anticipated the person kind ("a person: tag-kind may be
added later for color semantics"); ADR-035 carries both. Small by
design: two rows in the existing kind system, zero new machinery.
The `waiting` kind gives delegated work its home (idea 53) without
nagging built in.

Cross-cutting: touches none of the three -- kind rows in an
existing system.
