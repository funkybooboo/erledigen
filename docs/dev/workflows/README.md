# Workflows

For anyone meeting this repo's way of working for the first time.
When you would read this: before the first piece of work, or when
the workflow files make sense individually but the shape they form
is unclear.

From first principles, this repo is a machine that turns intentions
into shipped improvements for three named roles -- the app user, the
operator, the developer (ADR-017) -- without regressions. Day to
day, that is one outer loop, run over and over:

```
      intend -----------> build -----------> ship ---------> operate
         ^                  |                 |                |
         |                  |                 |                |
         |                  v                 v                v
     plan the next       the story          the story       the stacks run
     piece of work        changes, the       flips done,     what the repo
         ^                hooks fire on      the record      declares
         |                every commit       lands, docs
         |                  |                pass                |
         |                  |                  |                  |
         +------------------+------------------+------------------+
                 learn: every defect upgrades the guards
```

The states, each owned by one document:

| State | The document |
|---|---|
| Intend | [plan.md](./plan.md) |
| Build | [build.md](./build.md) |
| Ship | [ship.md](./ship.md) |
| Operate | [operate.md](./operate.md) |
| Learn | [fix.md](./fix.md), invoked from wherever something went wrong |

Verify is not a state you enter -- it is the floor under every
other one: the hooks run on every commit (secrets, staged quality,
the repo lint gate, the message form), CI runs the same commands
on every push, and green means go, red stops work (the pipeline:
[ci-cd-pipeline.md](./ci-cd-pipeline.md)).

Two recorders cut across every state, invoked from wherever they
are needed:

- **Decide** -- a significant choice becomes an ADR right where it
  happens ([plans/adrs/](../../../plans/adrs/README.md)).
- **Document** -- the docs update in the same change that changes
  behavior ([documentation-standards.md](../standards/documentation-standards.md)).

A day in the life, one pass through the loop:

- Read the roadmap's top.
- No story there? Plan writes one; a spike's knowledge lands in
  [plans/specs/](../../../plans/specs/README.md).
- Build changes the code in a `wt` worktree, the hooks firing on
  every commit.
- The criteria pass; ship flips the story done and the dated
  record lands in [plans/history/](../../../plans/history/README.md).
- Operate runs what shipped: the compose stacks come up, the
  operator docs carry the care and feeding, and the next defect
  goes to fix.md -- which upgrades the guards so the next pass
  through the loop cannot repeat it.

The project's needs trump the template: adapt the loop, but keep a
loop.
