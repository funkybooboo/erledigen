# Changelog

What shipped, written for the app's users and operators -- not the
commit log. Each section is drafted from the commit log by
tools/changelog.sh, written by hand at release time (tools/release.sh
--notes-file), and shipped verbatim as the GitHub Release; the story
trail lives in plans/history/.

## [Unreleased]

### Changed
- Developer tooling: the edges validate and the wave finishes
  (DEV-14) -- every inbound edge now proves its data before the
  type system speaks: poisoned preference rows read back as
  shipped defaults (never typed lies), malformed WebSocket
  broadcasts are dropped with a warn and never reach a store, the
  restore importer validates collection members (and caught a
  drifted local guard accepting a value the shared union never
  had), and the CSV/Things importers reject junk instead of
  casting it. The client's fused surfaces finish decomposing:
  SomedayPanel's list sections, TaskRow's inline editors, and the
  Projects/TaskDetail/Habits modals split on the SettingsModal
  discipline; every service carries direct proof (tag-service's
  merge dedupe included). No behavior change intended; all unit
  suites green, e2e green in CI.
- Developer tooling: the code finishes its sentences (DEV-13) --
  shared types are the API source with compile-time schema parity
  (three real OpenAPI drifts fell out on first compile and were
  fixed); every domain has a service, routes take one registration
  shape, and all wiring is born in the container; the five generic
  task finders collapse into one TaskFilter; tag operations run as
  one bulk transaction; the constants drawer dissolves into domain
  homes; the Settings modal becomes a shell with four domain panels
  and the client's services are container-born. No behavior change
  intended; all unit suites green, e2e green in CI.
- Developer tooling: the codebase reads one way (DEV-12) -- no
  `adapters/` or `utils/` drawers in any package; ports are plain
  role nouns (Clock, ConfigSource, Exporter, Importer, Translator,
  Metrics) with Technology + Role adapters; kebab-case everywhere,
  PascalCase only for .svelte components; the server is
  feature-sliced with `platform/` and `transfer/`; the client
  gains `app/`, `api/`, and domain modules. No behavior change;
  all 1066 unit tests green.
- Developer tooling: the packages lose their utils drawers (DEV-11)
  -- the server's five helpers join the HTTP adapter, presentation,
  and middleware; shared's domain logic gets the homes it always
  was (dates, recurrence, tags, markdown, projections). No behavior
  change; the shared barrel's surface is byte-identical. The record:
  [plans/history/2026-12-21-DEV-11.md](./plans/history/2026-12-21-DEV-11.md)
- Developer tooling: the repo modernizes (DEV-9) -- the roles take
  the house vocabulary (USER/OPS/DEV story prefixes; docs/user,
  docs/operator, docs/dev), the roadmap becomes a simple
  version-grouped queue with a Now line, ADOPTION.md maps what
  came from the house template, and "done" gains its proof floor
  (docs/dev/standards/verify.md: a claim names the check it
  rode). Nothing app-facing changes. The record:
  [plans/history/2026-12-21-DEV-9.md](./plans/history/2026-12-21-DEV-9.md)
- Developer tooling: the repo-shape adoption of the house template
  (DEV-7) -- a nix-locked devenv runtime replaces mise (bun moves
  1.3.14 -> 1.4.5, the images with it), the commit hooks and the
  rulebook replace husky's npm commitlint and the AGENTS.md ledger,
  and CI gained the guards' self-test. Nothing app-facing changes.
  The record:
  [plans/history/2026-12-17-DEV-7.md](./plans/history/2026-12-17-DEV-7.md)
- Developer tooling: Storybook is removed with its whole surface
  (DEV-8, ADR-027) -- 145 fewer packages in the dependency tree,
  one fewer CI job. Components are verified by the e2e + a11y
  suites, as before. The record:
  [plans/history/2026-12-17-DEV-8.md](./plans/history/2026-12-17-DEV-8.md)

## [v0.16.0](https://github.com/funkybooboo/erledigen/compare/v0.13.2...v0.16.0) - 2026-11-06

Projects became umbrellas: a project is a named tag plus its metadata,
gathering related work instead of containing it. The v0.9.0 board is
reversed -- the Kanban, Activate, and the dependency locks are gone;
the date is the only bridge between parked work and the calendar.

- Someday is tabs of lists. Parked work keeps a home, and every
  install owns a default tab -- nothing sits invisible. Creating a
  project auto-creates its tab.
- Dragging parked work onto a day keeps its list; clearing the date
  returns it home. Deleting a project now says so: the tasks are not
  deleted, they keep the tag.
- Projects have a home: backlog by list, scheduled by day, habits
  with their streaks, and the ten most recent done -- plus the hill in
  three phases, and one grammar input for all of it.
- Milestones draw on their days: a project's start, due, and
  completion dates appear as quiet calendar banners -- and an overdue
  project keeps its due note on today until it is marked complete.
- Export snapshot v2: the someday restructure rides the export
  format, and restores map v1 documents forward.
- Habits can wear tags: the typed-input path never extracted them,
  and the inline tag parser reads interior colons the way its docs
  always claimed.

## [v0.13.2](https://github.com/funkybooboo/erledigen/compare/v0.13.1...HEAD) - 2026-11-05

### Fixes

- **build:** bump bun to 1.3.14 -- kit 3 builds die in the images (#93)

### Everything else

- **plans:** v0.13.1 moves to history -- v0.16.0 is next (#92)

## [v0.13.1](https://github.com/funkybooboo/erledigen/compare/v0.13.0...HEAD) - 2026-11-05

### Features

- **server:** serve Swagger UI at /api/docs over the OpenAPI spec (ADR-024) (#88)

### Everything else

- **plans:** DEV-5 done -- v0.13.1 is ready to release (#89)
- **deps:** audit-green sweep -- zod, Storybook, fast-uri, SvelteKit 3 (ADR-025) (#90)
- **plans:** v0.13.0 moves to history -- v0.13.1 is next (#87)
- **api:** consolidate on the Playwright api suite; remove Bruno (ADR-024) (#80)

## [v0.13.0](https://github.com/funkybooboo/erledigen/compare/v0.12.0...HEAD) - 2026-10-10

### Features

- **i18n:** locale-aware date display, RTL-ready layout (#84)
- **i18n:** Settings, Habits, Task detail, Summary, Projects render through the locale layer (#83)
- **i18n:** modals batch one render through the locale layer (#81)
- **i18n:** shell surfaces render through the locale layer (#79)
- **i18n:** first-party adapter, JSON locale files, completeness gate (#78)

### Everything else

- **i18n:** v0.13.0 close-out -- stories done, docs catch up (#85)
- **plans:** v0.12.0 moves to history -- v0.13.0 is next (#77)

## [v0.12.0](https://github.com/funkybooboo/erledigen/compare/v0.11.0...HEAD) - 2026-10-09

### Features

- **client:** no mouse-only interactions remain (#71)
- **client:** every input labeled, every failure announced (#70)
- **client:** AA contrast for the light theme and tag chips (#69)

### Fixes

- **build:** keep ignoring the vite build output (#75)
- **tools:** release.sh returns to main before fast-forwarding (#68)

### Everything else

- **plans:** v0.12.0 close-out -- stories done, docs catch up (#74)
- **a11y:** axe-core in CI, zero violations per run (#73)
- **a11y:** WCAG 2.1 AA is the standard, with the manual protocol (#72)
- **plans:** v0.11.0 moves to history -- v0.12.0 is next (#67)

## [v0.11.0](https://github.com/funkybooboo/erledigen/compare/v0.10.1...HEAD) - 2026-10-09

### Features

- **keyboard:** custom shortcut remapping with conflict warnings (#63)
- **prefs:** empty-day visibility and the filter fresh start (#62)
- **prefs:** font size, row density, and the completion flash (#61)
- **client:** purposeful animations, reduced motion respected everywhere (#60)
- **tags:** manage tags in one screen (#59)
- **tags:** tags carry colors (#58)
- **prefs:** accent schemes drawn from the logo (#57)
- **client:** theming gets its own modal on the icon rail (#56)

### Fixes

- **tools:** changelog.sh stamps release sections in UTC (#54)
- **tools:** release.sh waits for check verdicts before merging (#51)

### Everything else

- **plans:** v0.11.0 close-out -- stories done, docs catch up (#65)
- **use:** the privacy commitment, stated plainly (#64)
- refresh the app screenshots for the v0.10.1 era (#55)
- **plans:** v0.10.1 moves to history -- v0.11.0 is next (#53)
- **adr:** the CLI is the automation surface -- no MCP server (ADR-021) (#52)

## [v0.10.1](https://github.com/funkybooboo/erledigen/compare/v0.10.0...HEAD) - 2026-10-06

### Features

- the host platform -- published images, Helm chart, graceful shutdown, probes (#48)
- **tools:** release.sh cuts releases through a PR end to end (#43)

### Fixes

- **server:** stamp day-note created/updated from one clock read (#40)

### Everything else

- **plans:** v0.10.1 close-out -- every story done (#49)
- **commitlint:** enforce the Story footer; PR + issue templates by role (#47)
- docs by role -- use, host, build (ADR-020) (#46)
- **plans:** the roadmap becomes user stories (ADR-017) (#45)
- **adr:** platform-era decisions (ADR-016..020) + AGPL-3.0-only relicensing (#44)
- repo-wide truth pass -- stale claims, missing features, voice (#41)
- manifest + lint hygiene -- tests join CI, one TS version, audit clean (#42)
- **plans:** two new UX-audit findings get their roadmap homes (#39)

Release notes, newest first. Every release appends its section here via
`tools/changelog.sh --write` (see `tools/changelog.sh`).