# AGENTS.md

Erledigen -- self-hosted task app (daily list + Someday panel + habits).
Monorepo: `packages/shared` (types, utils, errors, adapter interfaces used by
both sides), `packages/server` (Bun HTTP + WS), `packages/client` (SvelteKit +
Svelte 5 runes).

This file is only a router. Every piece of project knowledge -- workflow,
standards, architecture, gotchas -- lives in the documentation, shared by
humans and agents alike. Do not add content here; update the docs and keep
these pointers accurate. (One exception: the rule ledger at the bottom is
agent rules with their enforcers, validated by `mise run ledger-check`.)

## Start here

- Doc index: [docs/build/README.md](docs/build/README.md)
- Workflow -- `wt` worktrees, branches, pull requests, commit rules:
  [docs/build/standards/git-workflow.md](docs/build/standards/git-workflow.md)
- How everything runs (mise tasks, docker stacks, ports):
  [mise.toml](mise.toml), [README.md](README.md),
  [docs/build/process/getting-started.md](docs/build/process/getting-started.md)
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
- Sharing a checkout with another session (avoid; use `wt`) -- safety rules:
  "Appendix: Sharing a Single Checkout" in git-workflow.md

## Rule ledger

Each row pairs a recurring defect class with what enforces it now.
Managed by `tools/ledger.sh`; validated on every PR by CI. The proof
column names the historical defect commit(s) the enforcer was proven
against.

| rule | enforcer | proof |
|---|---|---|
| server-backed stores sit on both refetch paths (WS restore subscription + refetchAllStores) | tools/check-store-coverage.sh via mise run store-coverage | 511783e |
| release steps self-guard: verdict wait, main checkout before fast-forward, UTC stamps, committed version stamp | tools/release.sh and tools/changelog.sh guarded sequence | e4ce67b afa2c9c 49cd652 9f7a624 |
| the roadmap is the sole plan-of-record; doc claims catch up in the release close-out | roadmap-as-sole-tracker structure (plans/roadmap.md) | 93152c6 267c9e1 458a766 |
| image builds are exercised on every PR, not just at release | CI e2e job builds compose.test.yaml images from scratch | f7af575 |
