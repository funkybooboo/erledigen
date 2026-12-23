# ADR-036: Subtasks Retire

Date: 2026-12-23

Status: Accepted (implements in v0.21.0)

## Context

Subtasks shipped in v0.16.0 with parent completion roll-up.
Nesting is a second organizational axis competing with the two the
model already has: position on a day (sections, rule 6) and
membership across days (tags, rule 7). One home per thing
(idea 9) means a nested row is a task pretending to live in a
parent's drawer. The canon's preference is plain (ideas 72, 9):
power by composing simple parts, and the flat model's strength is
that every membership question is a tag query.

## Decision

Subtasks retire (v0.21.0, pre-1.0's one deliberate breaking pass
for this concept). A multi-step thing is one of two honest shapes:

- a project tag, when its steps deserve days of their own, or
- a checklist in the task's notes, when they do not yet.

The parent field, the roll-up, and the subtasks surface go.
Existing children migrate flat -- each becomes a real task wearing
its parent's tags -- nothing is lost. Importers keep accepting old
shapes by flattening them the same way.

## Rationale

- BuJo and GTD both answer multi-step work with "next step", never
  with a subtree; sections already group a day, tags already join
  across days, and a checklist note is already live markdown.
- The removal deletes a whole class of edge cases (ordering across
  nests, roll-up truth, drag targets inside parents) for the price
  of one migration.

## Consequences

### Positive

- One organizing truth per question: position on a day, membership
  across days, nothing else.

### Negative

- Task detail loses a panel and users lose a habit; the two honest
  shapes must be documented where the panel used to be.
- The migration is user-visible work on real data -- it must be
  exercised against messy snapshots, not just clean fixtures.
