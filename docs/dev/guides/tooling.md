# Tooling

For anyone about to run, add to, or wonder about the repo's tools
and guards. Human or agent. When you would read this: before
calling a tool, before adding a check, or when something just
fired and you want to know what.

## The guards, and when they run

| Guard | Runs when | What it checks |
|---|---|---|
| `.githooks/pre-commit` | every commit | `tools/secret-scan.sh` (gitleaks on staged changes -- a tool failure reports the scan did not happen, never a false finding), then Biome + cspell on staged files (lint-staged), then the repo lint gate |
| `.githooks/commit-msg` | every commit | the message, via `tools/commitlint.sh`: Conventional Commits + the `Story:` footer (ADR-017) |
| `.githooks/pre-push` | every push | the type-check across all packages |
| `tools/lint.sh` (`guard:lint`) | pre-commit, and CI on every push | shell syntax, ASCII, compose/workflow YAML, the grep-c trap, dead words (no retired tool name returns in living docs), the rulebook -- the structure checks that need no JS toolchain |
| `tools/rulebook.sh check` (`guard:rulebook-check`) | inside the lint gate, and CI | every enforced rule has an enforcer and a live proof; the table is never empty |
| `tools/selftest.sh` (`guard:selftest`) | before landing a guard change, and CI on every push | fires every guard on a staged real violation, then passes clean |
| `tools/check-store-coverage.sh` (`quality:store-coverage`) | CI on every PR | every server-backed store sits on both refetch paths (the #25 defect class) |
| Biome / cspell / lychee / tsc / svelte-check | CI on every push (`quality:*` tasks) | the package-side checks: lint + format, spelling, link resolution, types, Svelte diagnostics |
| CI (`.github/workflows/ci.yml`) | every push and PR | all of the above plus the dockerized unit + e2e suites, the build + bundle budget, `bun audit` |

Hooks are wired once per clone by `devenv shell`
(`git config core.hooksPath .githooks`). `--no-verify` is an escape
hatch whose use is recorded in the rulebook, not a convenience.

## The toolbelt

Every tool is a script in `tools/`; each one's header comment says
what it does, why it exists, and how to call it. They find the
repo root themselves -- run them from anywhere, including other
worktrees.

| Tool | What it does |
|---|---|
| `tools/commitlint.sh` | validates commit messages: Conventional Commits, the `Story: USER/OPS/DEV-nn` footer, the `chore(release)` exemption |
| `tools/rulebook.sh` | `add` a rule row, `list` them, `check` them; check fails on an empty table, an incomplete row, or an expired exemption |
| `tools/lint.sh` | the repo lint gate -- shell syntax, ASCII, YAML, the grep-c trap, dead words, the rulebook |
| `tools/selftest.sh` | fires every guard on a staged real violation, then runs the gate clean; the proofs behind the rulebook, rerunnable |
| `tools/ci.sh` | the full local CI mirror (`ci:all`) |
| `tools/test-stack.sh` | the dockerized test orchestration behind `test:unit` / `test:e2e` / `test:all` |
| `tools/build.sh` | package builds + the client bundle-size budget |
| `tools/build-images.sh` | docker image builds: `dev`, `test`, `prod`, or `all` (arg-taking: run the script) |
| `tools/release.sh` | the release sequence: gates, bump, changelog PR, tag, GitHub Release (arg-taking) |
| `tools/changelog.sh` | release-note drafts from the commit log (arg-taking) |
| `tools/update-version.sh` | bumps the version everywhere (arg-taking) |
| `tools/update-deps.sh` | the safe dependency-update pass |
| `tools/doctor.sh` | pre-flight: profile, pins, version sync, docker, ports, repo state |
| `tools/check-store-coverage.sh` | both-refetch-paths proof for server-backed stores |
| `tools/nuke-db.sh` | permanently delete a stack's DB volume (arg-taking, asks first) |
| `tools/clean-repo.sh` | remove all build artifacts, caches, node_modules |
| `tools/lib.sh` | shared helpers; sourced by the others, never executed |

## How to add a check

When a defect teaches a rule (the method:
[../workflows/fix.md](../workflows/fix.md)):

1. Add the check to `tools/lint.sh` (or as a type error, a test, a
   structural change -- the least skippable mechanism that works).
2. Prove it fires on the real historical defect.
3. Add the rulebook row: `tools/rulebook.sh add "rule" "enforcer"
   "proof sha"`.
4. CI runs the gate, so nothing else needs wiring.

## The self-test

Every guard's proof is one command: `tools/selftest.sh`
(`devenv tasks run guard:selftest`) stages real violations, watches
each check fire and name its violation, cleans up, and passes the
full gate. Run it after changing any guard; CI runs it on every
push. A check that stops firing is caught by the self-test, not by
the next real defect.

## devenv tasks

`devenv tasks list` lists them; `devenv.nix` defines them, and
`devenv.lock` hash-pins every tool they run. The namespaces:
`app:` (the docker stacks), `deps:` (the JS tree), `quality:`
(the package-side checks), `guard:` (the repo's own gates), `test:`
(the suites), `build:` (the artifacts), `maintain:` (the upkeep),
`ci:` (the local mirror).

The runtime principle (v2): everything the repo's tasks and guards
invoke -- bash, the text utilities, git, bun, gitleaks, lychee --
comes from `packages` in devenv.nix, locked by the flake, never
from the machine. Editors and human-shell conveniences stay system
concerns. `tools/lib.sh` makes it real from any shell: it re-execs
its caller under the profile's pinned bash and puts the profile's
bin first on PATH, so a script or hook run from a bare shell runs
on the locked runtime without anyone entering the shell first.

Two pins stay deliberate and are kept in sync by
`devenv tasks run maintain:doctor`: `BUN_VERSION` in the Dockerfile
tracks the lock's bun, and `PLAYWRIGHT_VERSION` matches the
`@playwright/test` in `bun.lock`.
