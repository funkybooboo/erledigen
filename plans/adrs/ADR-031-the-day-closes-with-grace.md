# ADR-031: The Day Closes With Grace -- Undone Is Not Debt

Date: 2026-12-23

Status: Accepted (implements in v0.20.0)

## Context

v0.8.0 shipped auto-rollover: a job moves every unfinished task
onto today (midnight, 9am, or manual) and a lateness counter
accrues from the date the task was first planned. Dogfooding and
the idea canon ([../ideas.md](../ideas.md)) agree this is the one
place the product contradicts itself:

- Ideas 20-21: every day deserves a genuine fresh start; undone is
  not debt. The counter is an invoice meter.
- Idea 59: tone is a design property; red counters teach avoidance
  of the tool itself.
- The behavioral evidence points one way: temporal landmarks
  measurably boost goal pursuit (the fresh-start effect), while
  visible broken streaks reduce subsequent engagement and
  "make it up today" framing increases it.
- The product's own metaphor disagrees with the feature: a paper
  calendar never moves a line and never counts your failures. The
  unfinished stays where it was written, fading, until you decide.

## Decision

**Unfinished work stays on its day.** Past days render their
unfinished rows faded -- honest history, never moved silently.

What past days hold surfaces once, as a catch-up strip on today:
each hand-written item carries three verbs -- keep (arrives on
today, placed once per ADR-013), park (clears its date, back to
its list),
release (soft delete, framed as a decision, later read by the
review as a choice made). The strip is a lens: it can be ignored,
and hand moves always remain available.

- The lateness meter retires; nothing counts your lateness
  anywhere.
- The rollover move job retires; no job silently transfers
  obligation.
- The app-wide rollover preferences and the per-task rollover
  field retire with it.
- No setting restores silent transfer (idea 78: the enshrined
  ideas are never sold back as options).
- Routine instances get no catch-up verbs: a repeat is a chance,
  not an invoice (idea 27); streak math already handles gaps.

## Rationale

- The catch-up strip is a pure query (past date, unfinished, not
  trashed) over existing mutations (move, date-clear, trash): no
  new
  model, only removals and one lens -- the grace arc rides on
  structures the identity already guarantees.
- The verbs honor rule 11 exactly: keep places an arrival once;
  nothing reorders; nothing rewrites handwriting.
- Teuxdeux's die-off, the bullet journal's migration, and the
  fresh-start research all say the same thing: kindness here is
  engineering, not softness.

## Consequences

### Positive

- Every day starts as a new page, always; the past stays honest.
- The system's daily emotional character changes from invoice to
  fresh start, which is the canon's deepest promise.

### Negative

- A breaking behavior change for existing workflows -- pre-1.0's
  one deliberate breaking pass for the rollover concept.
- The lateness fields ride snapshots forward-compatibly but mean
  nothing; restore must accept them without honoring them.
