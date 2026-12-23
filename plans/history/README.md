# History

For anyone who wants to know what shipping looked like, or how to
write the next record. When you would read this: after a version's
stories flip done, or when history needs checking.

One dated record per shipped story. Most stories ship inside a
version release, and the version carries one record bundling its
stories, named `YYYY-MM-DD-vX.Y.Z.md`. Queue-less work (repo
infrastructure outside the release queue, the DEV-7 precedent)
ships on its own and carries its own record, named
`YYYY-MM-DD-<story>.md`. Each record carries what shipped and the
as-built notes, verbatim from the era -- the human-facing summary
lives in the [CHANGELOG](../../CHANGELOG.md), the living queue in
[../roadmap.md](../roadmap.md).

The split is retroactive (DEV-7, 2026-12-17): the records were
one file, plans/history.md, and keep their content verbatim. The
filename dates anchor to the closest recoverable record -- the git
tag, the release commit, or, for the versions that predate the tag
discipline, the last commit of the era -- and the early ones are
approximate by nature. Versions v0.14.0 and v0.15.0 were never
released: the time grid is deferred
([ADR-014](../adrs/ADR-014-scope-boundaries.md)) and the polish pass
runs last, so v0.13.2 is followed by v0.16.0.

| Version | Record |
|---|---|
| v0.1.0 | [2026-03-30](./2026-03-30-v0.1.0.md) |
| v0.2.0 | [2026-04-06](./2026-04-06-v0.2.0.md) |
| v0.3.0 | [2026-04-07](./2026-04-07-v0.3.0.md) |
| v0.4.0 | [2026-05-03](./2026-05-03-v0.4.0.md) |
| v0.4.1 | [2026-05-09](./2026-05-09-v0.4.1.md) |
| v0.5.0 | [2026-10-03](./2026-10-03-v0.5.0.md) |
| v0.6.0 | [2026-10-03](./2026-10-03-v0.6.0.md) |
| v0.7.0 | [2026-09-07](./2026-09-07-v0.7.0.md) |
| v0.8.0 | [2026-09-07](./2026-09-07-v0.8.0.md) |
| v0.9.0 | [2026-10-03](./2026-10-03-v0.9.0.md) |
| v0.10.0 | [2026-10-04](./2026-10-04-v0.10.0.md) |
| v0.10.1 | [2026-10-07](./2026-10-07-v0.10.1.md) |
| v0.11.0 | [2026-10-09](./2026-10-09-v0.11.0.md) |
| v0.12.0 | [2026-10-09](./2026-10-09-v0.12.0.md) |
| v0.13.0 | [2026-10-10](./2026-10-10-v0.13.0.md) |
| v0.13.1 | [2026-11-04](./2026-11-04-v0.13.1.md) |
| v0.13.2 | [2026-11-05](./2026-11-05-v0.13.2.md) |
| v0.16.0 | [2026-11-06](./2026-11-06-v0.16.0.md) |
| v0.17.0 | [2026-12-23](./2026-12-23-v0.17.0.md) |
| DEV-7 | [2026-12-17](./2026-12-17-DEV-7.md) |
| DEV-8 | [2026-12-17](./2026-12-17-DEV-8.md) |
| DEV-9 | [2026-12-21](./2026-12-21-DEV-9.md) |
| DEV-11 | [2026-12-21](./2026-12-21-DEV-11.md) |
| DEV-12 | [2026-12-21](./2026-12-21-DEV-12.md) |
| DEV-13 | [2026-12-22](./2026-12-22-DEV-13.md) |
| DEV-14 | [2026-12-23](./2026-12-23-DEV-14.md) |
