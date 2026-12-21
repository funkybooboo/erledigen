# AGENTS.md

Erledigen -- self-hosted task app (daily list + Someday panel + habits).
Monorepo: `packages/shared` (types, utils, errors, adapter interfaces used by
both sides), `packages/server` (Bun HTTP + WS), `packages/client` (SvelteKit +
Svelte 5 runes).

This file is only a router. Every piece of project knowledge -- workflow,
standards, architecture, gotchas -- lives in the documentation, shared by
humans and agents alike. Do not add content here; update the docs and keep
these pointers accurate. Every enforced rule pairs with its enforcer and
proof in [RULEBOOK.md](RULEBOOK.md), managed by `tools/rulebook.sh` and
validated on every PR by CI.

## Setup

```bash
devenv shell          # one-time setup: builds the locked runtime, wires git hooks
devenv tasks run deps:install   # then install the JS dependencies
```

## Commands

```bash
devenv tasks run guard:lint         # the lint gate: shell syntax, ascii, yaml, dead words, rulebook
devenv tasks run guard:selftest    # every guard fired on a real violation, then green
devenv tasks run test:unit          # the unit suites; devenv tasks list shows the rest
devenv tasks run app:dev           # the dev stack, containers and all
```

## Start here

- Doc index: [docs/build/README.md](docs/build/README.md)
- Workflow -- `wt` worktrees, branches, pull requests, commit rules:
  [docs/build/standards/git-workflow.md](docs/build/standards/git-workflow.md)
- The loop -- intend, build, ship, operate, learn; guards the floor:
  [docs/build/workflows/README.md](docs/build/workflows/README.md)
- How everything runs (devenv tasks, docker stacks, ports):
  [devenv.nix](devenv.nix), [README.md](README.md),
  [docs/build/getting-started.md](docs/build/getting-started.md)
- Test layers and how to run them: [tests/README.md](tests/README.md)
- Conventions: [code-standards.md](docs/build/standards/code-standards.md) and
  [testing.md](docs/build/standards/testing.md)
- Architecture and ADRs: [architecture.md](docs/build/architecture/architecture.md)
  (ADRs are immutable; a new decision gets a new ADR)

## Read before working in an area

- Client (`packages/client`) -- Svelte 5 gotchas that have shipped bugs here:
  "Svelte-Specific Standards" in code-standards.md
- Server, data layer, or parsers -- Bun/runtime gotchas: "Bun Runtime
  Gotchas" in code-standards.md
- Domain model, API routes, stores, realtime -- surprising domain facts:
  "Domain Model Notes" in architecture.md
- Running tests or e2e -- flake triage and the isolated verification stack:
  "Notes" in tests/README.md
- Restore/realtime path (ADR-009) -- the TLA+ model of what each screen
  shows, and how to re-run it:
  [restore-model/README.md](docs/build/architecture/restore-model/README.md)
- What fires when, and how to add a check -- the toolbelt map:
  [guides/tooling.md](docs/build/guides/tooling.md)
- Every enforced rule and its proof: [RULEBOOK.md](RULEBOOK.md)
- Sharing a checkout with another session (avoid; use `wt`) -- safety rules:
  "Appendix: Sharing a Single Checkout" in git-workflow.md

## Rulebook

The rule ledger lives in [RULEBOOK.md](RULEBOOK.md) now -- same table,
same contract (a rule with no enforcer is a bug; an enforcer never
watched fire is a guess), managed by `tools/rulebook.sh` and checked
by CI on every PR.
