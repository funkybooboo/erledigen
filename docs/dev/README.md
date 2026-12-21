# Build

For developers -- how to work on erledigen itself.

## Start Here

- [Getting Started](./getting-started.md) -- setup, devenv tasks, running the app
- [The Workflows](./workflows/README.md) -- the shape of the whole loop: intend, build, ship, operate, learn
- [Architecture](./architecture/architecture.md) -- monorepo, adapter pattern, domain model notes
- [Philosophy](./standards/philosophy.md) -- feature-by-feature, TDD, core principles

## Standards

- [Code Standards](./standards/code-standards.md) -- TypeScript, naming, Svelte and Bun gotchas
- [Testing](./standards/testing.md) -- test layers, contract suites, tools, flake triage
- [Verify](./standards/verify.md) -- what "done" means: the proof floor, and the rule that a claim names the check it rode
- [Accessibility](./standards/accessibility.md) -- the WCAG 2.1 AA standard, the CI gates, and the manual screen reader protocol
- [Internationalization](./standards/i18n.md) -- message files, plural/format rules, and adding a language
- [Git Workflow](./standards/git-workflow.md) -- wt worktrees, commits, PRs
- [Documentation Standards](./standards/documentation-standards.md) -- how these docs are written
- [Writing Standards](./standards/writing.md) -- how every file in the repo is written: prose, comments, stories

## Workflows

- [Plan](./workflows/plan.md) -- before proposing or starting a piece of work
- [Build](./workflows/build.md) -- before writing code
- [Ship](./workflows/ship.md) -- when acceptance criteria pass
- [Fix](./workflows/fix.md) -- when something breaks, fails a check, or gets corrected
- [Operate](./workflows/operate.md) -- when this repo runs a service or a deployment
- [CI/CD Pipeline](./workflows/ci-cd-pipeline.md) -- quality gates, GitHub Actions, deployment

## Guides

- [Tooling](./guides/tooling.md) -- the guards and the locked runtime: what fires when, how to add a check

## Decisions

- [ADRs](../../plans/adrs/README.md) -- immutable records of significant decisions
