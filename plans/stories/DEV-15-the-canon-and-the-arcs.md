# DEV-15: The canon and the arcs

As a developer, I want the canon and its five answering arcs
recorded in the planning layer, so that every story, ADR, and doc
from here forward cites a numbered idea instead of an opinion.

**Status**: done (2026-12-23, ships with this PR)
**Version**: repo infrastructure, outside the queue

## Acceptance criteria

- [x] The canon exists ([../ideas.md](../ideas.md)): every idea
      numbered, marked enshrined or recommended, and the planning
      README lists it.
- [x] The review spec exists
      ([../specs/the-canon-review.md](../specs/the-canon-review.md))
      and every arc ADR and story links it.
- [x] ADRs 031-036 record the settled decisions, each citing canon
      ideas.
- [x] The v0.20.0-v0.23.0 stories exist, queued on the roadmap,
      thin and honest, with design points recorded as leanings.
- [x] The roadmap queues the arcs after the UI redo and re-titles
      v2.2.0 as the household.

## Notes

Origin: the 2026-12-23 session. The canon was written first and
approved by the operator section by section; the arcs were
proposed against it; the operator confirmed the three open calls
(subtasks retire, the sequencing, one PR). Everything lands
together: the canon, the review, the ADRs, the stories, the
roadmap.

Cross-cutting: planning documents only -- no runtime surface, no
new edge, no failure mode.
