# CI/CD Pipeline

For anyone changing the repo's checks or wondering what a red CI
run means. When you would read this: a gate failed, or you are
about to add one. The real workflow lives in
[`.github/workflows/ci.yml`](../../../.github/workflows/ci.yml)
and is mirrored locally by `devenv tasks run ci:all`.

## Quality Gates

Merging to `main` is blocked unless all gates pass:

| Gate | Task | What it checks |
|------|------|----------------|
| Lint + format | `devenv tasks run quality:check` | Biome in CI mode (no auto-fix): lint, formatting, import order |
| Hygiene | `devenv tasks run quality:spellcheck` / `check-links` / `scan-secrets` | cspell over the codebase, lychee over markdown/source links, gitleaks over the tree |
| Types | `devenv tasks run quality:types` | TypeScript strict mode across all three packages (tsc for shared/server; svelte-kit sync + tsc for client) |
| Unit tests | `devenv tasks run test:unit` | All Bun unit tests (dockerized); repository contract suites run against BOTH adapters, so SQL bugs are caught here |
| E2E | `devenv tasks run test:e2e` | Playwright browser specs + black-box `api` project against the self-contained docker test stack (`compose.test.yaml`, `STORAGE_ADAPTER=memory`, bundled Chromium); includes the axe-core accessibility audit (page + every modal, both themes, zero WCAG 2.1 A/AA violations); 1 retry allowed |
| Build | `devenv tasks run build:packages` | Server + client compile; client bundle (browser payload in `packages/client/build/client`) <= 800 KiB |
| Storybook | `devenv tasks run build:storybook` | Storybook builds |
| Security | `devenv tasks run maintain:security` | `bun audit` -- the workflow job is `continue-on-error` (the run stays green for reporting), but the branch ruleset lists Security Audit as a required check, so a red audit blocks PR merges; green means patched (ADR-025) |

## GitHub Actions Workflow

Every job installs nix, pulls the devenv binary cache, and builds the
locked profile (bun/lychee/gitleaks come from `devenv.lock`), then
installs dependencies via `devenv tasks run deps:install-ci` (frozen
lockfile), then:

| Job | Steps |
|-----|-------|
| `quality-checks` | `quality:check` -> `quality:spellcheck` -> `quality:links` -> `quality:secrets` -> `guard:lint` -> `guard:rulebook-check` -> `quality:store-coverage` -> `quality:types` -> `quality:svelte` |
| `selftest` | `deps:install-ci` then `guard:selftest` -- every guard fires on a staged real violation, then the gate passes clean |
| `unit-tests` | `devenv tasks run test:unit` (dockerized Bun unit tests) |
| `e2e-tests` | `devenv tasks run test:e2e` -- builds and boots the self-contained compose.test.yaml stack (no host servers; the stack mounts nothing, so the exit code is the only artifact) |
| `build` | `devenv tasks run build:packages` + client bundle <= 800 KiB check |
| `storybook-build` | `devenv tasks run build:storybook` |
| `security` | `devenv tasks run maintain:security` (`bun audit`, `continue-on-error` on the job; the ruleset still requires the check to pass for merges -- ADR-025) |
| `all-checks` | gate job -- fails if any required job failed or was cancelled |

## Deployment

There is no `deploy.yml` yet: Erledigen is self-hosted via

```bash
docker compose -f compose.prod.yaml up -d --build
```

-- a single published port (default 8080) behind a Caddy proxy; see the root
[README](../../../README.md) and `devenv tasks run app:prod` / `prod-logs` / `prod-stop`.
A staged deployment workflow (build artifact -> deploy -> smoke test) is the
target design if a hosted deployment is ever added.

## Local Mirror

`devenv tasks run ci:all` runs everything CI runs, including e2e + api + build + the
bundle-size check. Run it before opening a PR. The whole pipeline is
dockerized (`tools/ci.sh`): no local servers are started or killed, so it
is safe to run next to a dev stack.
