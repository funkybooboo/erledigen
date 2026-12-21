# Stories

For anyone proposing, reading, or shipping a piece of work. When
you would read this: you are about to propose work, or you want to
know what a story should look like.

A story is one file here, named `<PREFIX>-NNN-short-title.md`. The
prefix names the role the story serves; the roles and their
prefixes are declared in [../README.md](../README.md) (ADR-017).

## The template

```markdown
# <PREFIX>-NNN: short title

As a <role>, I want <capability>, so that <benefit>.

**Status**: planned
**Version**: vX.Y.Z (or: repo infrastructure, outside the queue)

## Acceptance criteria

- [ ] Given <a state>, when <an action>, then <an outcome>.

## Notes

<the demand's origin, constraints, and anything the builder needs>
```

The house form also carries the reasoning where it earned its
place: links to the spec records behind the story, and as-built
notes when the build taught something worth recording.

## What makes a story healthy

- **Vertical.** The role can see the result. "Build the API" is
  not a story; "as a user, I can fetch my data over the API" is.
- **Checkable.** Every criterion is a given/when/then scenario, so
  done is a fact, not a feeling -- and the proof floor is
  [verify.md](../../docs/dev/standards/verify.md).
- **Small and independent.** A few focused sessions; no story
  waits on another. Split by finding the smaller user-visible
  slice, never by architectural layer.
- **Honest.** The story captures the need; the solution is
  negotiable until the build starts.
- **Cross-cutting.** Every proposal weighs accessibility, security,
  and reliability as part of its own design -- keyboard and
  screen-reader reach (ADR-022), what it exposes and what it
  parses, how it survives failure -- or records that it touches
  none of them.

A spike is a story too -- a BUILD-role story whose deliverable is
knowledge: research, a prototype, a comparison. Its record lands
in [../specs/](../specs/), and what it teaches graduates into a
story or an ADR.

## The lifecycle

1. **planned** -- proposed, queued on the [roadmap](../roadmap.md).
2. **doing** -- being built (the workflow:
   [../../docs/dev/workflows/build.md](../../docs/dev/workflows/build.md)).
3. **done** -- acceptance criteria met; the story file stays here
   as the record, and the dated record lands in
   [../history/](../history/)
   ([the ship workflow](../../docs/dev/workflows/ship.md)).

Every commit cites the story it serves in a `Story: <PREFIX>-NNN`
footer (commitlint-enforced via `.githooks/commit-msg`); every PR
states it too. The release bump commit (`chore(release)`) is the
one exemption -- it cites every story it ships.

A dead idea is removed completely -- the rule and its reasons live
in [../README.md](../README.md).
