# BUILD-8: Storybook retires

As a developer, I want the component workshop gone -- its build,
its dependency tree, its CI job, and its 28 story files -- so that
the repo carries only what the app and its guards actually use.

**Status**: doing
**Version**: repo infrastructure (outside the release queue -- it
serves the developer role directly, ADR-017)

## Acceptance criteria

- [ ] No storybook package remains in either package.json; the
      lockfile drops the whole @storybook family
- [ ] .storybook/, every *.stories.ts file, the storybook/build-
      storybook scripts, the devenv tasks, the CI job, and every
      tool/ doc reference are gone
- [ ] ADR-027 records the rejection: components are verified in
      the app (Playwright + axe), not in a parallel workshop
- [ ] The ruleset drops Storybook Build from the required checks
- [ ] CI is green without it; the audit tree is lighter for it

## Notes

The operator's call (2026-12-17), on the back of the Rust-research
conversation: Storybook never paid for itself here -- its family
carried advisories (BUILD-6), its build gate guarded nothing the
e2e + a11y suites do not already guard, and its stories duplicated
fixtures the real tests own. A dead weight is removed completely.
