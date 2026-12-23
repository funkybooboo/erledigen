# DEV-16: The dormant field leaves

As a developer, I want the dormant dependency field -- dead since
the v0.9.0 reversal, kept only as documented dormancy -- retired
from the model entirely, so that nothing ships a concept the
product has already refused.

**Status**: planned
**Version**: v0.21.0

## Acceptance criteria

- [ ] Given the task model's dormant dependency field, when
      v0.21.0's breaking pass runs, then the field is gone from
      the types, the schema, the import validators, and the
      snapshot writer -- with old snapshots restoring cleanly
      (the field is accepted and ignored, ADR-009's
      forward-compatibility clause).
- [ ] Given the codebase, when the version ships, then no reference
      to the field remains outside migration history.

## Notes

The v0.9.0 reversal (ADR-011) left the field dormant on purpose:
"so a future reversal costs a slice instead of a rebuild." The
canon's model answer arrived instead -- dependencies between tasks
are tags, sections, and the review's questions; no reversal is
coming (ideas 72, 78). Retirement rides v0.21.0's breaking pass,
the version already carrying the model's other funerals
(ADR-033, ADR-036).

Cross-cutting: removal work only -- no new surface, no new edge.
