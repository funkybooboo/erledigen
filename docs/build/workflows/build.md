# Build

For anyone turning a story into a change. Human or agent. When you
would read this: a story sits at the top of the roadmap and you are
about to write code.

## The loop

1. **Branch short-lived from main, in a `wt` worktree.**
   `<type>/<short-description>`. Branches that live days drift;
   merge back fast. The full worktree mechanics:
   [git-workflow.md](../standards/git-workflow.md).
2. **Write the failing test first.** One test per acceptance
   criterion, named for the behavior it proves. Red means you have
   a target. The full doctrine:
   [testing.md](../standards/testing.md) and
   [philosophy.md](../standards/philosophy.md).
3. **Red, green, refactor.** Minimum code to pass; then improve the
   code while it stays green. Do not skip the refactor -- green
   tests over messy code is not done.
4. **Update the docs in the same change.** A change that changes
   behavior updates the doc that describes the behavior. Same
   commit, same PR. The docs standards:
   [documentation-standards.md](../standards/documentation-standards.md).
5. **Commit small and often.** Each commit is one complete logical
   change, Conventional Commits, and cites its story in a
   `Story: <ID>` footer -- `tools/commitlint.sh` rejects anything
   else (`.githooks/commit-msg`).
6. **Open a small PR.** Under ~400 changed lines where you can.
   The PR states the story it serves; reviewers read the diff in
   one sitting.

## The pipeline is the judge

The hooks fire on every commit (secrets, staged Biome/cspell, the
repo lint gate, the message form); pre-push type-checks; CI runs
the full pipeline on every push -- the same commands
([ci-cd-pipeline.md](./ci-cd-pipeline.md), the local mirror
`devenv tasks run ci:all`).
**Green means shippable; red means work stops until it is fixed.**
A red build is never an inconvenience to route around -- it is the
system doing its job.

## Dependencies and updates

- Advisories are triaged the moment they are seen -- they never
  wait for a release to be looked at (ADR-025; the audit gate).
- Pins roll deliberately (`devenv update` for the runtime,
  `devenv tasks run maintain:update-deps` for the JS tree) and
  never ahead of compatibility: a pin that outruns what it supports
  is a defect, not freshness.
- Every roll is a small, story-cited commit, and the gate runs on
  it.

## Review

The PR checklist, for the reviewer (even when the reviewer is you,
later):

- Every acceptance criterion is met and visible in the diff
- Tests prove the behavior, not the implementation
- Names say what they mean; no comment explains what code should say
- Errors are handled, not swallowed
- Docs updated with the change; no dead links
- Nothing snuck in that the story does not cover -- that is a new story

When the criteria pass, read [ship.md](./ship.md).
