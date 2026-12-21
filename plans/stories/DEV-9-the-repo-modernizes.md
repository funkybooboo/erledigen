# DEV-9: The repo modernizes

As a developer, I want the repo's roles, roadmap, records, and
standards brought to the current house form -- nothing old holding
the work back -- so that every file reads the way the repo actually
runs.

**Status**: doing
**Version**: repo infrastructure (outside the release queue -- it
serves the developer role directly, the DEV-7 precedent)

## Acceptance criteria

- [ ] Given the three roles, when the rename lands, then they are
      user (USER-nn), operator (OPS-nn), developer (DEV-nn)
      everywhere: story files and their headers, the docs homes
      (docs/user, docs/operator, docs/dev), the commitlint
      prefixes, and every identifier mention -- records included,
      their era prose kept verbatim.
- [ ] Given plans/roadmap.md, when it is read, then it is the queue
      only: two intro lines, a Now line, and version sections
      holding flat story lists; the policy lines live in
      plans/README.md's conventions.
- [ ] Given the repo root, when a contributor wonders what came
      from the house template, then ADOPTION.md answers: what is
      adopted, what deliberately diverges and why, and how to keep
      up.
- [ ] Given any claim of done, when it is made, then the proof
      floor is on record: docs/dev/standards/verify.md, ported
      from the house form.
- [ ] Given the five UX leftovers (someday feel, settings, logo
      coloring, the adopt path, the calendar view), when the mock
      round runs, then it probes each -- recorded in USER-42's
      Notes.
- [ ] Given the task model's dead `state` field, when v0.18.0
      opens, then its removal story is queued and linked.

## Notes

The operator's 2026-12-21 rulings: the roles take the house
vocabulary (user/operator/developer, homelab's shape); the
roadmap simplifies to a version-grouped queue with no preamble;
ADOPTION.md becomes the living template map (the adoption story
leaves DEV-7's record); dead ADRs are removed completely and
survivors reworded, per a classification the operator rules on;
the proof floor ports as its own standard. Records keep their
era's prose verbatim -- identifier renames are wording, not
decision rewrites (writing standard, rule 7).

Cross-cutting: touches none of the three -- no app surface, no
exposure, no failure mode; its fence is the guards themselves.
