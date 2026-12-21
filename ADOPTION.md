# Adoption

For anyone wondering what came from the house template, what
diverged on purpose, and how to keep up.
When you would read this: a template release landed, or a piece of
this repo's shape needs its why.

The house template (v2.1.1) is the base this repo's shape was
adopted from (DEV-7, 2026-12-17; the house-form port, DEV-9,
2026-12-21). This file is the living map: what is adopted, what
deliberately diverges, and the keep-up procedure. The dated
records of each adoption live in
[plans/history/](./plans/history/).

## Adopted

- The toolbelt (`tools/`) and the guards: lint gate, rulebook,
  commitlint, selftest -- wired by `.githooks/` and devenv
- The planning layer: the roadmap queue, stories, ADRs, specs,
  history, open questions
- The docs map and the role homes, with the writing and
  documentation standards
- The house story form: criteria are given/when/then checkboxes;
  every proposal weighs accessibility, security, and reliability,
  or records that it touches none; records keep their era prose
  verbatim while identifiers follow living names
- The proof floor: [docs/dev/standards/verify.md](./docs/dev/standards/verify.md)

## Deliberate divergences

- The roles are user, operator, developer (USER-nn, OPS-nn,
  DEV-nn); the docs homes are docs/user, docs/operator, docs/dev
- The roadmap groups stories into versions: releases have a
  cadence and a gate (`tools/release.sh`), so the queue is
  versioned, not a flat list
- History holds both forms: version records for releases
  (`YYYY-MM-DD-vX.Y.Z.md`) and story records for queue-less work
  (`YYYY-MM-DD-<story>.md`)
- No converge or fleet-verify workflow: this repo ships an app,
  not a fleet; the suites are the proof

## Keeping up

Compare the adopted release against the latest; port what still
fits, reconcile the rest. A ported piece proves itself here (the
selftest, the gates) before it lands, and this map records the
delta.
