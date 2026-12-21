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
| [user/](./user/) | the app user: what Erledigen is, how to work in it, notes, import/export. Non-technical. |
| [operator/](./operator/) | the operator: install and run an instance, configure it, upgrade it, back it up, monitor it. |
| [dev/](./dev/) | the developer: architecture, standards, process, workflows. Start at the [dev docs index](./dev/README.md). |

A repo discovers more roles as it grows: each new role gets a
prefix for its stories and a docs home like these three
([plans/README.md](../plans/README.md)).

## The when-to-read index

| Read | When |
|---|---|
| [dev/getting-started.md](./dev/getting-started.md) | a fresh clone, a new machine, or the dev stack will not come up |
| [dev/workflows/README.md](./dev/workflows/README.md) | before the first piece of work -- the shape of the whole loop |
| [dev/workflows/plan.md](./dev/workflows/plan.md) | before proposing or starting any piece of work |
| [dev/workflows/build.md](./dev/workflows/build.md) | before writing code |
| [dev/workflows/ship.md](./dev/workflows/ship.md) | when acceptance criteria pass |
| [dev/workflows/fix.md](./dev/workflows/fix.md) | when something breaks, fails a check, or gets corrected |
| [dev/standards/code-standards.md](./dev/standards/code-standards.md) | while writing any code |
| [dev/standards/testing.md](./dev/standards/testing.md) | while writing any test |
| [dev/standards/verify.md](./dev/standards/verify.md) | before claiming anything works -- the proof floor |
| [dev/standards/accessibility.md](./dev/standards/accessibility.md) | while building any user-facing surface |
| [dev/standards/writing.md](./dev/standards/writing.md) | while writing any file |
| [dev/standards/documentation-standards.md](./dev/standards/documentation-standards.md) | before adding or editing a doc |
| [dev/guides/tooling.md](./dev/guides/tooling.md) | before adding a check, a tool, or wondering what just fired |
| [use/README.md](./user/README.md) | as the app user -- working in Erledigen without touching code |
| [host/README.md](./operator/README.md) | as the operator -- running an instance |

Everything the repo enforces is registered in
[RULEBOOK.md](../RULEBOOK.md). Everything this repo is and how to
start it is [README.md](../README.md).
