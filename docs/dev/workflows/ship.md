# Ship

For anyone whose story just passed its acceptance criteria. When
you would read this: the work is done and it is time to make that
a fact, not a feeling.

## The ritual

1. **Ask the docs question.** Every code change asks: does a doc
   claim this change touches still hold? The doc updates ride the
   same PR as the code that changed the truth -- code, tests, and
   docs land together (the documentation standards' rule).
2. **Flip the story's status to done.** The story file stays in
   [plans/stories/](../../../plans/stories/) -- shipped stories
   are records, and the file is the record.
3. **Write the dated record.** One file in
   [plans/history/](../../../plans/history/README.md):
   `YYYY-MM-DD-<story-or-version>.md`. What shipped, what it
   changed for the role it serves, anything learned that a future
   reader needs.
4. **Add the changelog entry.** `CHANGELOG.md`, under the version
   the change ships in. Changelogs are for humans: curated, notable
   changes only -- not a git log dump. Entries link to the dated
   history record when a reader would want the detail.
5. **Release.** A version ships through a PR:
   `tools/release.sh` runs the gates, bumps the version everywhere,
   drafts the changelog PR, waits for the squash-merge, then tags
   the merge commit and creates the GitHub Release. The steps
   self-guard (RULEBOOK.md) -- trust them, do not hand-roll around
   them.

Versions release in numeric order; the roadmap is the plan of
record for what a version contains.

## After shipping

The roadmap's next story is already queued. If what you just
shipped taught the repo something -- a defect class, a rule that
proved itself, a guard that should exist -- that lands in
[fix.md](./fix.md) and [RULEBOOK.md](../../../RULEBOOK.md) before
the next story starts.
