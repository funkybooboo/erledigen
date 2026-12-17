# ADR-027: No Storybook -- Components Are Verified in the App

Date: 2026-12-17

Status: Accepted

## Context

Storybook shipped with the client scaffold: a component workshop
running at port 6006, 28 story files, a build gate in CI, and the
whole @storybook family in the dependency tree. It never earned its
keep:

- The family carried security advisories twice (BUILD-6's audit
  sweep existed largely because of it).
- The build gate guarded nothing the black-box e2e suite and the
  axe-core a11y audit do not already guard -- they exercise the
  real components in the real app.
- The stories duplicated fixture data the real tests own; two
  sources for the same fixtures is how fixtures lie.

The operator called it (2026-12-17): not needed, a waste.

## Decision

Remove Storybook completely: the dependency family, .storybook/,
every story file, the scripts, the devenv tasks, the CI job, and
the required-check entry. Components are verified where they
live -- in the app, by the Playwright e2e + api suites and the
axe-core a11y audit -- and their fixtures live with the tests.

## Consequences

- The dependency tree and the audit surface shrink; CI loses a
  job and gains minutes.
- There is no isolated component-preview workflow; a developer
  who wants to see a component runs the dev stack and the e2e
  suite that renders it.
- If a future need for a component workshop proves real (not
  hypothetical), that is a new decision with a new ADR -- this one
  records what was tried and what it cost.

## Alternatives considered

- Keep it as a local-only convenience -- rejected: the dependency
  and advisory cost stays, only the CI job goes.
- Replace it with another workshop tool -- rejected: the app-level
  suites already cover the need.
