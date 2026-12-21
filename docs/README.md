# Erledigen Documentation

For anyone opening this repo: the map of what to read and when.
When you would read this: first contact with the docs, or you need
a fact and cannot remember which file owns it.

## How docs work here

- **Every document is written for one kind of reader.** Documents
  are organized into role homes (ADR-020); a doc names its home.
- **Every document opens with two lines:** who it is for, and when
  you would read it. If a doc cannot answer both, it does not
  exist.
- **Each kind of truth has one home.** Every other mention links
  there instead of repeating it. Duplication is how docs lie.
- **Docs update with the code.** A change that changes behavior
  updates the doc in the same commit. A stale doc is a defect --
  fix it where you found it.

## Role homes

| Home | Serves |
|---|---|
| [use/](./use/) | the app user: what Erledigen is, how to work in it, notes, import/export. Non-technical. |
| [host/](./host/) | the operator: install and run an instance, configure it, upgrade it, back it up, monitor it. |
| [build/](./build/) | the developer: architecture, standards, process, workflows. Start at the [build docs index](./build/README.md). |

A repo discovers more roles as it grows: each new role gets a
prefix for its stories and a docs home like these three
([plans/README.md](../plans/README.md)).

## The when-to-read index

| Read | When |
|---|---|
| [build/getting-started.md](./build/getting-started.md) | a fresh clone, a new machine, or the dev stack will not come up |
| [build/workflows/README.md](./build/workflows/README.md) | before the first piece of work -- the shape of the whole loop |
| [build/workflows/plan.md](./build/workflows/plan.md) | before proposing or starting any piece of work |
| [build/workflows/build.md](./build/workflows/build.md) | before writing code |
| [build/workflows/ship.md](./build/workflows/ship.md) | when acceptance criteria pass |
| [build/workflows/fix.md](./build/workflows/fix.md) | when something breaks, fails a check, or gets corrected |
| [build/standards/code-standards.md](./build/standards/code-standards.md) | while writing any code |
| [build/standards/testing.md](./build/standards/testing.md) | while writing any test |
| [build/standards/accessibility.md](./build/standards/accessibility.md) | while building any user-facing surface |
| [build/standards/writing.md](./build/standards/writing.md) | while writing any file |
| [build/standards/documentation-standards.md](./build/standards/documentation-standards.md) | before adding or editing a doc |
| [build/guides/tooling.md](./build/guides/tooling.md) | before adding a check, a tool, or wondering what just fired |
| [use/README.md](./use/README.md) | as the app user -- working in Erledigen without touching code |
| [host/README.md](./host/README.md) | as the operator -- running an instance |

Everything the repo enforces is registered in
[RULEBOOK.md](../RULEBOOK.md). Everything this repo is and how to
start it is [README.md](../README.md).
