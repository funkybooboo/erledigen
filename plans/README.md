# Plans

The planning layer: how work is proposed, prioritized, and recorded.
For anyone proposing work or wondering where a piece of planning
lives. When you would read this: before proposing work, or when you
cannot remember which file holds which kind of truth.

| Path | What it holds |
|------|---------------|
| [identity.md](./identity.md) | the product constitution: the identity + the eleven system rules (immutable; ADR-010 / ADR-014) |
| [ideas.md](./ideas.md) | the idea canon: the enshrined ideas the system guarantees and the recommended way of living it hosts; the upstream of the rules and the ADRs |
| [roadmap.md](./roadmap.md) | the queue: the work, in order. The list is the plan |
| [stories/](./stories/) | one file per user story, named by role + number; the format and lifecycle are in [stories/README.md](./stories/README.md) |
| [specs/](./specs/) | the reasoning behind stories: research, reviews, the shape of a solution |
| [adrs/](./adrs/) | ADRs: decisions already made, one numbered record each |
| [open-questions.md](./open-questions.md) | decisions not yet made; raw story input, kept verbatim |
| [history/](./history/) | one dated record per shipped version |

## Roles pick prefixes

Work serves roles; the roles are named here (ADR-017), and each
matches its documentation home (ADR-020):

- **USER-nn** -- the app user. Docs home: [../docs/user/](../docs/user/)
- **OPS-nn** -- the operator. Docs home: [../docs/operator/](../docs/operator/)
- **DEV-nn** -- the developer. Docs home: [../docs/dev/](../docs/dev/)

A repo discovers more roles as it grows: each new role gets a
prefix for its stories and a docs home like these three.

## The workflow

1. Work is proposed as a story file (or a change to one).
2. The roadmap queues it into a version; versions release in
   numeric order (release process: `tools/release.sh`).
3. Every commit cites its story in a `Story: <ID>` footer
   (commitlint-enforced); every PR states it too.
4. When the version ships, its stories flip to done; the dated
   record lands in [history/](./history/) and the CHANGELOG.

## Conventions

- Numeric order: always complete the lowest incomplete version
  before starting anything higher. The polish pass (v0.18.0)
  lands before the redo (v0.19.0) on purpose: it polishes the
  bones -- rows, drag, filters -- so the redo re-lays good
  interactions instead of repainting bad ones. Repo
  infrastructure may run outside the queue when it serves the
  developer role directly.
- Pre-1.0 allows one deliberate breaking pass per concept; after
  v1.0.0, breaking changes need a new major version.
- The dependency policy (ADR-025): advisories land on the triage
  order; they never wait for a release to be triaged.
- The roadmap's Now line moves in the same pull request that
  changes the head of the queue -- the queue's truth ships with
  the work.
- ADRs are the record for decisions; stories are the record for
  demand. If a "why" question has no ADR, write one; if a "for
  whom" question has no story, write one before building.

## Dead ideas

An idea that dies is removed completely: the story file, the
roadmap line, any spec records -- git history is the archive. The
repo records no dead ideas.
