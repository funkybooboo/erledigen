# Plan

For anyone about to propose or start a piece of work. When you
would read this: you have an idea, a need, or an answer to an open
question, and you are about to turn it into work.

## The admission rule

Nothing is done that does not make one of the three roles better
(ADR-017). The roles -- USE, HOST, BUILD -- are named in
[plans/README.md](../../../plans/README.md); if a piece of work
cannot say who it benefits, it is not work yet: it is an idea, and
it belongs in [plans/open-questions.md](../../../plans/open-questions.md)
until it can.

## Write the story

A story is one file in [plans/stories/](../../../plans/stories/) --
the format, the healthy-story rules, and the lifecycle all live in
[stories/README.md](../../../plans/stories/README.md), the format's
one home. What the workflow adds here:

- **Vertical slices.** A story delivers something its role can see.
  Splitting a big story is finding the smaller user-visible slice,
  not the architectural layer.
- **A criterion is a fact when done.** Checkboxes that flip, not a
  feeling.
- **Independent and small.** If a story needs another story done
  first, or cannot fit in a few focused sessions, split it.
- **Negotiable.** The story captures the need; how to meet it is a
  conversation between the roles and the builders.

A spike is a story too -- a BUILD-role story whose deliverable is
knowledge: research, a prototype, a comparison. Its record lands
in [plans/specs/](../../../plans/specs/README.md), and what it
teaches graduates into a story or an ADR.

## Queue it

The roadmap, [plans/roadmap.md](../../../plans/roadmap.md), is the
sole plan-of-record: the list, in order, is the plan. Add the story
where it should land -- edit the order whenever the order should
change. Versions release in numeric order; repo infrastructure may
run outside the queue when it serves the developer role directly,
and the roadmap records that too.

## Dead ideas

An idea that dies is removed completely, in every place it was
recorded. The rule and its reasons live in
[plans/README.md](../../../plans/README.md), the planning layer's
one home for it.

## After planning

Read [build.md](./build.md) before writing code.
