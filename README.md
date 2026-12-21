# Erledigen

A self-hosted task manager. One scrolling day list; recurring
tasks generate their own instances; work without a date parks in a
Someday panel until you place it. "Erledigen" is German for
*to get done*.

Tasks live in your own SQLite database. Every change syncs to every
open window over WebSocket. No accounts, no analytics, no
telemetry -- a written policy, in any deployment mode
([docs/user/privacy.md](./docs/user/privacy.md)).

[![CI](https://github.com/funkybooboo/erledigen/actions/workflows/ci.yml/badge.svg)](https://github.com/funkybooboo/erledigen/actions/workflows/ci.yml)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-blue.svg)](./LICENSE)

![The Erledigen daily list with the Someday panel open](docs/assets/screenshot.png)

## Why Erledigen?

- **One day list** -- days stack and load as you scroll; add and
  edit inline; a month minimap keeps your position.
- **Recurring tasks generate their instances** -- type "water
  plants every friday at 9am" once; instances appear on each date
  with streaks and a completion heatmap. Recurring tasks can wear
  tags.
- **A Someday panel** -- undated work in lists you name; a fresh
  install owns one default tab. Toggle with `Cmd/Ctrl+\`.
- **Tags are the whole organization system** -- `#p1`/`#p2`/`#p3`
  priorities, `project:`-prefixed project tags, and free-form tags;
  one filter covers all of them. There are no other settings to
  configure.
- **Markdown renders as you type** -- task titles, task notes, and
  per-day notes; only the line under the cursor shows raw syntax.
- **Keyboard-first** -- vim-style navigation, `g`-sequences for
  modals, `1`/`2`/`3`/`0` for priority, `Cmd/Ctrl+Z` undo. Every
  control is reachable by `Tab`; hovering a control shows its
  binding.
- **Accessibility** -- WCAG 2.1 AA, enforced by an automated
  axe-core audit in CI on every page and modal, both themes.
- **Live sync** -- every mutation broadcasts to every connected
  window instantly.
- **Import/export** -- a canonical JSON snapshot of all data
  (tasks including the trash, Someday tabs and lists, projects,
  recurring tasks, holidays, day notes, preferences); restore on a
  fresh instance; import from Todoist, Things 3, CSV, and iCal.
- **Also included** -- sub-tasks with completion roll-up,
  incomplete tasks rolling forward marked late, project milestones,
  holidays with `.ics` import, a soft-delete trash, themes and
  accent schemes.

The [user docs](./docs/user/README.md) cover all of it.

## One grammar everywhere

Every input -- day list, Someday panel, command palette -- accepts
the same text: the task first, then qualifiers.

| You type | You get |
|----------|---------|
| `buy milk tomorrow` | A task on tomorrow's list |
| `team sync next monday #p1` | A task on next Monday, priority `#p1` |
| `stretch daily at 8am` | A recurring task, with instances every day at 8:00 |
| `/go next monday` | The list scrolled to next Monday |

## Run it

### Self-hosted

Any Docker host, one published port, data in a named volume:

```bash
git clone https://github.com/funkybooboo/erledigen.git
cd erledigen
docker compose -f compose.prod.yaml up -d --build
```

Open `http://localhost:8080` (override the port with `PROD_PORT`). A
Caddy reverse proxy fronts the whole stack, SQLite persists in the
`prod-data` volume, and prebuilt images are published to GHCR on every
release. `docker compose -f compose.prod.yaml down` stops the stack
and keeps your data.

### Development

This project uses [devenv](https://devenv.sh) on nix as its locked
runtime and task registry (bun, gitleaks, and lychee are pinned by
`devenv.lock`; one `devenv shell` builds the profile and wires the
git hooks). Install [nix](https://determinate.systems/nix-installer/)
first, then:

```bash
devenv tasks run deps:install   # dependencies
devenv tasks run app:dev       # docker dev stack: client on :3000, server on :4000
```

#### Common tasks

| Command | What it does |
|---------|--------------|
| `devenv tasks run app:dev` | Start the docker dev stack (server + client) |
| `devenv tasks run app:prod` / `prod-stop` | Build + start / stop the docker prod stack |
| `devenv tasks run app:dev-refresh` | Rebuild dev images after changing dependencies |
| `tools/nuke-db.sh` | Permanently delete the dev or prod database volume |
| `devenv tasks run quality:lint` / `format` | Biome lint / format (auto-fix) |
| `devenv tasks run quality:types` | Type-check all packages |
| `devenv tasks run test:unit` | Run all unit tests in a container |
| `devenv tasks run test:e2e` | Playwright e2e + api tests in the docker test stack |
| `devenv tasks run build:packages` | Build all packages + client bundle-size budget |
| `devenv tasks run ci:all` | Full local CI mirror |
| `devenv tasks run maintain:doctor` | Pre-flight environment check |
| `tools/release.sh` | Cut a release: gates + version bump + PR + tag |

App-running tasks (dev, prod, tests) execute in containers and never
touch your host environment. The [full task list](./docs/dev/getting-started.md)
lives in the developer docs.

## Docker

One multi-stage `Dockerfile` at the repo root; compose picks the stage
via `build.target`:

| Stage | Used by | What it is |
|-------|---------|------------|
| `development` | dev stack, test services | bun + workspace deps + source |
| `production-server` | prod stack | minimal bun runtime + server bundle |
| `production-client` | prod stack | node runtime + SvelteKit adapter-node build |
| `e2e` | e2e runner (test stack) | mcr.microsoft.com/playwright + bun + source |

**Dev** (`compose.yaml`): source is bind-mounted, so code edits are
picked up live. The dev DB lives in the `dev-data` named volume,
never in the repo.

**Prod** (`compose.prod.yaml`): built artifacts behind a Caddy
reverse proxy on a single port (default 8080). Client and API are
same-origin by default; pass an absolute `VITE_API_URL` build arg
for a split-origin deployment.

**Tests** (`compose.test.yaml`): self-contained -- no bind mounts,
no published ports, `STORAGE_ADAPTER=memory`, Chromium bundled in
the runner image.

Version pins to keep in sync: `BUN_VERSION` in the `Dockerfile`
should track the bun in `devenv.lock` (the doctor warns on drift);
`PLAYWRIGHT_VERSION` must match the `@playwright/test` version in
`bun.lock`.

## Layout

```
erledigen/
|-- packages/
|   |-- client/   # SvelteKit frontend (scoped CSS, Svelte 5 runes)
|   |-- server/   # Bun REST API + WebSocket server
|   \-- shared/   # Types, adapter interfaces, constants, domain logic
|-- docs/         # User, operator, and developer documentation
|-- tests/        # Playwright e2e + api suites
|-- tools/        # Build, test, release, and maintenance scripts
|-- deploy/       # Caddy edge proxy for the prod stack
|-- plans/        # Roadmap and planning docs
\-- package.json
```

Client and server both talk to `@erledigen/shared` -- the same
types and the same adapter interfaces, so the API contract cannot
drift between the two sides. Testing: Bun unit tests, Playwright
e2e + api; Biome for lint and format.

## Documentation

*   [User docs](./docs/user/README.md) -- introduction, design, notes,
    keyboard reference, import/export, privacy
*   [Operator docs](./docs/operator/README.md) -- install, upgrade,
    backup, monitoring
*   [Architecture](./docs/dev/architecture/architecture.md) -- how
    the app is built
*   [Getting started](./docs/dev/getting-started.md) -- setup
    and every task
*   [Code standards](./docs/dev/standards/code-standards.md) -- how
    the code is written
*   [Testing](./docs/dev/standards/testing.md) -- the test layers
*   [Git workflow](./docs/dev/standards/git-workflow.md) -- worktrees,
    PRs, commits
*   [Roadmap](./plans/roadmap.md) -- the release queue
*   [Adoption](./ADOPTION.md) -- what came from the house template,
    what deliberately diverges

## Contribute

Start with [CONTRIBUTING.md](./CONTRIBUTING.md), then the
[getting started guide](./docs/dev/getting-started.md).

## License

Erledigen is released under the [AGPL-3.0-only license](./LICENSE)
(ADR-016). Found a
security issue? See [SECURITY.md](./SECURITY.md).
