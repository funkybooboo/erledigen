# The canon review

Written 2026-12-23, after the canon ([../ideas.md](../ideas.md)) was
recorded. It reviews erledigen idea by idea and shapes the five arcs
that answer what the review found. Every ADR and story from the
v0.20.0 through v0.23.0 arcs links here; this review is their shared
origin.

## What the review found

**Embodied.** The canon's core is already the shipped identity: one
home per thing (idea 9, rule 1), capture through one grammar
(idea 8, rule 3), arrival placement and manual sovereignty
(idea 57, ADR-013), repeats materializing as real tasks
(ideas 26-28, rule 9), sections and margin notes (ideas 24, 68),
lenses that read and never move (rule 8), and the scope refusals
(ADR-014) that keep the day list and the calendar two honest nouns.

**Half-held.**
- Someday parks without shame (idea 32) but nothing ever re-decides
  (ideas 33-35 unanswered).
- Stats count; they do not read a life (ideas 60-61).
- Streaks exist; their framing can shame (idea 30).
- The group is blessed as tags (ADR-014) but has no surface
  (ideas 50-55).
- Data exports and imports (ADR-008/009) but the format is not
  published, erasure is item-by-item, and the system does not back
  itself up (idea 74).

**Contradicted.** One direct contradiction: auto-rollover with a
lateness counter is debt with interest (ideas 20-21 say the
opposite; idea 59 forbids its tone).

**Untouched.** The ritual layer: nothing connects the runway to the
horizons (ideas 45-49); no review ever runs.

## The five arcs

### v0.20.0 -- the fresh page (answers the contradiction)

Unfinished work stays on its day, faded. A quiet strip at the top
of today surfaces what past days hold and offers each hand-written
item three verbs: keep (arrive on today, placed once), park (clears
the date, back to its list), release (soft delete, framed as a
decision). The
lateness meter and the silent midnight move retire; the move job
itself retires; no setting restores debt (idea 78). Routine
instances get no verbs -- a repeat is a chance, not an invoice
(idea 27); streak math already handles gaps.

Design points settled at build: strip persistence, the fading of
past days, the release reading in the review.

### v0.21.0 -- the rituals (answers the untouched layer)

A seeded routine, "Review the week", arrives Sunday -- plain data,
owned and editable like any routine; the seed never returns once
changed. Completing it, the rail icon, or a key opens the review
lens: last week's wins, slips and releases, adherence in make-up
framing, next week's density, the aging questions, any open
catch-up. Someday items carry an age (any touch refreshes it, a
review keep included) and fade; the review surfaces the stale.

Underneath, someday lists become tags of a `list:` kind (mirroring
`project:`): the panel keeps its look, the model loses its only
second organizing axis, and the export snapshot rides v4 with v3
mapping forward. Subtasks retire in the same version's breaking
pass: a multi-step thing is a project tag (its steps deserve days)
or a checklist in its task's notes (they do not yet).

### v0.22.0 -- the readings (answers the half-held mirror)

Stats becomes the mirror: adherence restated as consistency
("3 of the last 4 weeks") over the existing heatmap, per-tag
balance, a last-tended reading per tag (the most recent completed
task wearing it), day-load history, the day's weight visible on
today. Saved views: named filter sets (tags, completion, date
range), keyboard-switchable -- the rooms of one house (idea 76).
Zero new schema: every reading is a query over work that already
lives on days.

### v0.23.0 -- the group and the promises (answers the rest)

A revocable token calendar feed serves the horizon -- appointments
and milestones -- because subscribed feeds refresh on the calendar
app's schedule (Google: up to a day; the feed is a horizon bridge
by design, not a live view). Tasks export as calendar events (timed
tasks timed, dated-untimed all-day); consumer calendars do not
render tasks-as-todos, so nothing rides that format. `person:` and
`waiting:` tag-kinds. A read-only week spread -- the fridge
calendar -- for anyone on the LAN. The promises: daily self-backup
with retention; erase-everything that writes a final export and
then means it; the export format published field by field.

### v2.2.0 -- the group (re-targeted)

USER-39 re-titled: auth turns people from tags into entities --
passkeys, per-user scoping, a shared surface for any small group:
a household, a work team, a study group, or a mix.

## What stays out

No CalDAV, no live sync, no hour grid, no new top-level nouns.
The program's whole schema surface: one migration (someday lists
become tags) and three removals (rollover fields, someday entities,
subtasks). Everything else is lenses over what exists -- the
complex structures the canon wants, built on the simple ones the
identity already guarantees.
