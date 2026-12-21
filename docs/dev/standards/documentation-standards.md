# Documentation Standards

For anyone adding or editing a document. When you would read this:
a change needs a new doc, or an old one needs to change.

## What a doc is

A document answers one reader's question. It is not a dump, a
journal, or a place to think out loud.

## The rules

1. **A doc names its reader.** The reader homes are the role
   directories under `docs/` (ADR-020) -- [use/](../../user/) for
   the app user, [host/](../../operator/) for the operator,
   [build/](../) for the developer. A doc that serves no named
   reader does not exist.
2. **A doc opens with two lines:** who it is for, and when you
   would read it. New docs do this from here on; older ones catch
   up as they are touched.
3. **Docs update with the code.** The change that changes behavior
   updates the doc in the same commit, the same PR. A stale doc is
   a defect -- fix it where you found it.
4. **Link, don't repeat.** Each fact has one home; every other
   mention links there. Duplication is how docs lie -- two copies
   drift apart and one of them wins by being wrong.
5. **Know your kind.** Reference describes what exists; a how-to
   walks a task; an explanation says why. A file should know which
   one it is.
6. **Examples are load-bearing.** A short, real example beats a
   paragraph of description. Never document a feature, command, or
   file that does not exist in the repo.
7. **Directories are plural** unless they name one thing:
   `workflows/`, `guides/`, `specs/`, `stories/` hold many; a role
   home (`docs/user/`, `docs/operator/`, `docs/dev/`) is named for
   the singular role it serves; a mass noun (`history/`) is one
   thing. Same rule outside docs: `tools/`, `tests/`, not
   `tool/`.
8. **The reader is a human.** Write for a person who has never
   seen this repo or its history. Agents are not a second
   audience -- they read the same docs on a human's behalf, so
   there is one layer of documentation, never a parallel
   agent-facing one. (AGENTS.md is the one router that points
   agents at these docs; it holds no rules itself.)

## The writing itself

- **Plain text in Git** -- version controlled, reviewable,
  searchable with grep; no wikis or external tools.
- **Plain ASCII** -- printable ASCII only (0x20-0x7E): no emoji,
  smart quotes, or box-drawing characters; use `--` for dashes and
  `->` for arrows.
- **Clarity over cleverness** -- simple, direct language; to the
  point.
- **One H1 per file**, ATX headers (`#`), no skipped levels.
- **Dash lists**, 2-space nesting; code blocks always name their
  language.
- **Soft line-length limit of 100 characters** (long URLs,
  tables, and code blocks exempt).
- Links must resolve -- `devenv tasks run quality:links` (lychee)
  runs in CI.
- Spelling must pass `devenv tasks run quality:spellcheck`
  (cspell; add project terms to `cspell.json`).
- Dev docs state project-specific facts and traps, not generic
  tutorials -- the internet already has those.

## Where things live

```
docs/
|-- README.md              # role router: use, host, build
|-- use/                   # the app user
|-- host/                  # the operator (install, configuration, upgrade, backup, monitoring)
|-- build/                 # the developer
    |-- README.md          # the dev-home index
    |-- getting-started.md # setup, devenv tasks, running the app
    |-- standards/         # what good code, tests, docs, and prose look like
    |-- workflows/         # the loop: plan, build, ship, fix, operate + the CI pipeline
    |-- guides/            # the toolbelt map; feature guides as they appear
    |-- architecture/      # architecture.md + the restore model (ADRs live in plans/adrs/)
plans/
|-- identity.md            # the product constitution
|-- roadmap.md             # the queue; the list is the plan
|-- stories/               # one file per story (USER/OPS/DEV-nn)
|-- specs/                # the reasoning behind stories
|-- adrs/                 # ADRs: decisions already made
|-- open-questions.md     # decisions not yet made; raw story input
|-- history/              # one dated record per shipped version
tests/README.md            # how to run each test suite
RULEBOOK.md               # every enforced rule, its enforcer, its proof
```

Every document is exactly what its name says and names its role; if
a fact lives in two places, one of them is wrong. When a document
stops being true, fix it or delete it.

The writing itself -- prose, comments, one sentence per line,
ASCII -- is its own standard:
[writing.md](./writing.md) governs every file in the repo, docs
included.

## ADRs

Significant architecture and product decisions are recorded as
immutable ADRs in [plans/adrs/](../../../plans/adrs/README.md)
(numbered sequentially, ADR-001, ADR-002, ...). ADRs are never
edited after acceptance -- a new decision gets a new ADR. See that
directory's README for the format and index.

## Dual perspective

A feature is documented for each role it touches, in that role's
home:

- **`docs/user/`** -- what the feature does, how to use it, keyboard
  shortcuts, tips. Non-technical.
- **`docs/operator/`** -- what the feature means for running an
  instance (config, resources, upgrade/backup impact).
- **`docs/dev/`** -- how it is implemented, why, the API, edge
  cases, and the traps. See
  [architecture.md](../architecture/architecture.md) for the
  current layout of this knowledge.
