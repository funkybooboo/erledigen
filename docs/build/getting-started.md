# Getting Started

For a developer setting up a working copy of Erledigen for the
first time. When you would read this: a fresh clone, a new machine,
or the dev stack will not come up.

## Prerequisites

Before you begin, make sure you have the following installed:

- [nix](https://determinate.systems/nix-installer/) -- the package manager behind the locked dev environment
- [devenv](https://devenv.sh) -- the project's runtime and task registry: bun, gitleaks, lychee, and the bash/text utilities the tools/ scripts invoke are hash-pinned by `devenv.lock`
- Docker (or podman + a `docker` wrapper) with compose support -- the dev, prod, and test stacks all run in containers. On rootless podman with btrfs storage, `mount_program` must be set under `[storage.options.overlay]` in `storage.conf` or image builds fail.

```bash
# Install devenv (any Linux/macOS with nix installed)
nix profile add nixpkgs#devenv

# One-time setup: build the locked profile, wire the git hooks
devenv shell
```

Once inside the shell (or with `.devenv/profile/bin` on PATH), every
task and guard runs on the pinned tools -- never on whatever the
machine happens to have.

## Installation

1.  **Clone the repository:**

    ```bash
    git clone https://github.com/funkybooboo/erledigen.git
    cd erledigen
    ```

2.  **Install dependencies:**

    ```bash
    devenv tasks run deps:install
    ```

## Configuration

Containers get their configuration from compose environment entries with `${VAR:-default}` overrides, so no `.env` file is required to start. For local (non-docker) runs, there are `.env.example` files in `packages/client` and `packages/server` you can copy:

```bash
cp packages/server/.env.example packages/server/.env
cp packages/client/.env.example packages/client/.env
```

The relevant variables:

| Variable | Where | Default | Purpose |
|----------|-------|---------|---------|
| `PORT` | server | `4000` | API/WebSocket server port |
| `CORS_ORIGIN` | server | `*` | CORS allowed origins |
| `STORAGE_ADAPTER` | server | `sqlite` | `sqlite` (persistent) or `memory` (ephemeral; forced in test runs) |
| `DB_PATH` | server | `./data/erledigen.db` (dev container: `/data/erledigen.db`) | SQLite database file |
| `RATE_LIMIT_RPM` | server | `600` | Requests per minute per client |
| `LOG_FORMAT` | server | `text` in dev, `json` in prod | Log line format (`json` for log collectors; see ADR-004) |
| `LOG_LEVEL` | server | `debug` in dev, `info` in prod | Minimum log level |
| `METRICS_ENABLED` | server | `true` | Expose `/api/metrics` (Prometheus text format) and record request metrics; `false` removes the endpoint (see ADR-005) |
| `APP_VERSION` | server | `0.0.0` | Version reported by `/api/health` and the `erledigen_build_info` metric |
| `JOB_POLL_INTERVAL_MS` | server | `1000` | Job runner poll interval (see ADR-002) |
| `JOB_MAX_ATTEMPTS` | server | `3` | Attempts before a job is marked dead |
| `JOB_RETRY_BASE_DELAY_MS` | server | `5000` | Backoff base: the Nth failed attempt retries after 2^N x this |
| `JOB_TIMEOUT_MS` | server | `30000` | Per-attempt job handler timeout |
| `VITE_API_URL` | client | `http://localhost:4000` | API server URL the browser uses |
| `VITE_PORT` | client | `3000` | Client dev server port |

## Running the Application

The app runs in containers; `devenv tasks run app:dev` is the easiest way to start:

```bash
devenv tasks run app:dev
```

This starts the docker dev stack (server + client, attached). Source is bind-mounted, so code edits are picked up live by `bun --watch` (server) and vite HMR (client) -- no rebuild needed. The dev database lives in the `dev-data` named volume, never in the repo. After changing dependencies, run `devenv tasks run app:dev-refresh` to rebuild the dev images. To blow the dev DB away entirely, run `tools/nuke-db.sh -- dev` (stops the stack and deletes the volume; a fresh schema is created on the next start).

> The dev stack publishes ports 3000/4000 on the host -- stop any locally-running servers first (the `predev` bun script does this when running outside docker).
>
> **These scripts kill whatever holds ports 3000/4000, without asking**:
> `predev` (3000+4000) and `pretest:e2e*` (4000). Never run them while a dev
> stack or manual server on those ports belongs to someone else -- check
> `lsof -ti:3000,4000` first. (The prod stack never collides: single
> published port, default 8080. `devenv tasks run ci:all` no longer starts or kills any
> local servers -- its tests run in the dockerized test stack.)

### Run one service at a time

The dev stack's services are just compose services -- start either one
attached directly (no dedicated task for this):

```bash
docker compose up server
docker compose up client
```

### Production stack

```bash
devenv tasks run app:prod        # build + start (detached), single published port (default 8080, behind Caddy)
devenv tasks run app:prod-logs   # follow logs
devenv tasks run app:prod-stop   # stop (prod-data volume is kept)
tools/nuke-db.sh -- prod   # PERMANENTLY delete the prod DB (stops the stack, deletes prod-data)
```

## Development URLs

*   **Client**: `http://localhost:3000`
*   **Server**: `http://localhost:4000`
*   **Health Check**: `http://localhost:4000/api/health`
*   **OpenAPI spec**: `http://localhost:4000/openapi.json` (or `/openapi.yaml`)
*   **API explorer**: `http://localhost:4000/api/docs` -- Swagger UI over the
    spec, served by the API server (ADR-024); `/api/docs` also works behind
    the prod proxy, unlike the root-level spec URLs
*   **Storybook**: `http://localhost:6006` (`devenv tasks run app:storybook` -- local, not dockerized)

## Available Tasks

All tasks are run via `devenv tasks run <task>`. Arg-taking operations
(nuke-db, build-images, update-version, release, changelog) run their
script directly -- the scripts find the repo root themselves.
App-running tasks (dev, prod, tests) execute in containers and never
touch your host environment; repo-management tasks (install, format,
lint, type-check, build, clean, ci) run locally against the working
tree. Anything with real logic behind it lives in the `tools/` scripts
-- devenv tasks are thin aliases over those, so you can also call the
scripts directly.

### Dependencies
| Task | Description |
|------|-------------|
| `devenv tasks run deps:install` | Install all dependencies (`bun install`) |
| `devenv tasks run deps:install-ci` | Install with a frozen lockfile (what CI uses) |
| `devenv tasks run deps:install-playwright` | Install Playwright browsers (local runs only; the docker test image bundles Chromium). Arch Linux hosts: run `tools/setup-playwright-arch.sh` first -- it bridges the system libs Playwright's browsers expect |

### Dev / prod servers (dockerized)
| Task | Description |
|------|-------------|
| `devenv tasks run app:dev` | Start the docker dev stack (server + client, attached) |
| `devenv tasks run app:dev-refresh` | Rebuild dev images and recreate dev containers (after changing dependencies) |
| `devenv tasks run app:prod` / `devenv tasks run app:prod-stop` / `devenv tasks run app:prod-logs` | Build+start / stop / follow the docker prod stack |
| `tools/nuke-db.sh` | PERMANENTLY delete the dev or prod database: stops the stack, deletes the `dev-data` / `prod-data` volume (`--yes` skips the typed confirmation) |
| `devenv tasks run app:storybook` | Start Storybook (port 6006, local) |

### Code quality (local)
| Task | Description |
|------|-------------|
| `devenv tasks run quality:format` | Format all files with Biome (auto-fix) |
| `devenv tasks run quality:lint` | Lint all files with Biome (auto-fix) |
| `devenv tasks run quality:check` | Check lint + format without auto-fix (CI mode) |
| `devenv tasks run quality:spellcheck` | Spell-check the codebase with cspell |
| `devenv tasks run quality:links` | Verify all markdown/source links resolve (lychee) |
| `devenv tasks run quality:secrets` | Scan the working tree for secrets (gitleaks) |
| `devenv tasks run quality:types` | Type-check all packages |
| `devenv tasks run quality:svelte` | Svelte diagnostics (a11y, unused CSS, runes misuse) -- fails on warnings |
| `devenv tasks run maintain:security` | Run `bun audit` |

### Testing
| Task | Description |
|------|-------------|
| `devenv tasks run test:unit` | Run all unit tests in a container |
| `devenv tasks run test:e2e` | Run Playwright e2e + api tests in the docker test stack |
| `devenv tasks run test:all` | Run unit tests + Playwright e2e + api tests in the docker test stack |
| `devenv tasks run test:watch` | Run unit tests in watch mode (local) |
| `devenv tasks run test:coverage` | Run unit tests with coverage (local) |

The docker test stack (`compose.test.yaml`) is fully self-contained: no bind mounts, no named volumes, `STORAGE_ADAPTER=memory`, and the bundled Chromium from the Playwright image. Local Playwright runs (`bun run test:e2e`) auto-start an ephemeral in-memory server; `bun run test:e2e:no-server` skips spawning servers and attaches to an already-running stack.

### Build / clean / CI / release / maintenance
| Task | Description |
|------|-------------|
| `devenv tasks run build:packages` | Build the app packages locally (server via bun build, client via vite) + client bundle-size budget (`tools/build.sh`) |
| `tools/build-images.sh` | Build docker images without starting a stack: `dev` / `test` / `prod` / `all` (`tools/build-images.sh`) |
| `devenv tasks run build:storybook` | Build Storybook |
| `devenv tasks run maintain:clean` | Remove all build artifacts, caches, and node_modules (`tools/clean-repo.sh`; `-n` for a dry run) |
| `devenv tasks run ci:all` | Full local CI mirror -- mirrors GitHub Actions, fully dockerized tests (`tools/ci.sh`) |
| `tools/update-version.sh` | Bump the version in all four package.json files + bun.lock: `major` / `minor` / `patch` / `X.Y.Z` (`tools/update-version.sh`) |
| `tools/release.sh` | Cut a release through a PR: quality gates + version bump + CHANGELOG section, then a tag on the merge commit + the GitHub Release; `--notes-file` is required -- the section, the tag, and the release all carry one hand-written text (`tools/release.sh`; `--full` adds the dockerized integration suite) |
| `devenv tasks run maintain:doctor` | Pre-flight environment check: tool pins, cross-file version sync (mise.toml/Dockerfile/bun.lock), docker, ports, repo state (`tools/doctor.sh`) |
| `devenv tasks run maintain:update-deps` | Update dependencies the safe way (per-workspace `bun update`; `--fresh` re-resolves the lockfile to pull transitive fixes; gates after) (`tools/update-deps.sh`) |
| `tools/changelog.sh` | Generate release-note drafts from the commit log; `--write` prepends the section to CHANGELOG.md, `--notes-file` ships a hand-written final (`tools/changelog.sh`) |

---

## Contributing

- **Bug reports**: [Open an issue](https://github.com/funkybooboo/erledigen/issues) with as much detail as possible.
- **Feature requests**: [Open an issue](https://github.com/funkybooboo/erledigen/issues) to discuss the idea first.
- **Pull requests**: Fork the repo, create a branch, make your changes, run `bun run validate`, then submit a PR. See [git-workflow.md](../standards/git-workflow.md) for branching conventions and commit standards.
