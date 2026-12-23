# USER-42: The UI redo -- mock first, then re-skin the app

As an app user, I want the interface rebuilt around a direction I
have actually seen and chosen -- not one guessed at -- so that the
app I look at every day feels like the calendar book it is.

**Status**: planned
**Version**: v0.19.0 (opens the arc; the redo's component stories
split out of the chosen direction and join this version)

## Acceptance criteria

### The mock round (first)

- [ ] Quick, throwaway mocks exist for each candidate direction --
      stand-alone HTML or throwaway routes on a branch, never
      merged as production code. They are built for eyeballing,
      not for correctness: no tests, no a11y pass, no wiring.
- [ ] Each mock is looked at in the dev stack (or as a static page)
      and judged against the lived app, side by side.
- [ ] The findings land in
      [plans/specs/](../specs/README.md) as the redo's spec: what
      each direction tried, what worked, what the chosen direction
      is, and why.
- [ ] The chosen direction, if it sets a standing look (tokens,
      type scale, density, motion), gets its ADR; the rejected
      mocks are removed completely -- git history is the archive.
- [ ] The operator names the winner. Nothing proceeds on a
      direction nobody chose.
- [ ] The mock round includes bounded week-spread candidates
      (ADR-037) and a phone-size candidate per direction: the redo
      is judged from wide monitor to laptop to tablet to pocket
      (ideas 80, 82), with smaller devices defaulting to shorter
      spreads.

### The redo (after the direction is chosen)

- [ ] The full UI is rebuilt in the chosen direction: every surface
      -- the week spread, someday, the lenses, settings -- re-laid
      and re-skinned, with the old look gone completely.
- [ ] The eleven identity rules hold throughout (ADR-010,
      ADR-014): same nouns, same homes, same one grammar. The
      layout goes back to the drawing board -- every zone's
      placement is open: where the lenses live (the rail is one
      candidate, not a given), where someday lives (right panel,
      drawer, sheet), whether a bottom bar exists at all, what a
      modal becomes on a phone -- but no new concepts ride in on
      the redo; those are separate stories.
- [ ] WCAG 2.1 AA stays true (ADR-022): the axe-core audit passes
      with zero violations on every page and modal, both themes.
- [ ] Behavior does not regress: the Playwright e2e + api suites
      pass unchanged (selectors and flows updated only where the
      redo renames them, never to weaken what they prove).
- [ ] The redo splits into component stories in v0.19.0 as the
      spec makes the slices visible; this story closes when the
      last of them ships.

## Notes

The operator's intent (2026-12-17): quick mocks to test things and
see what is liked, then the full UI redo. The mock round is the
point -- the current look was never chosen, it accreted; this time
the direction is picked from things that were actually seen.

The frame the redo works inside: the automated paper calendar
(ADR-010) and its scope boundaries (ADR-014) are immutable; the
October audit's "calendar book vibes" line is the north star the
polish pass (v0.18.0, USER-37) is already walking toward -- the redo
takes it the rest of the way. Queue order stands: v0.17.0 routines
first, v0.18.0 polish on the near-final surfaces, then this arc.

The mock round must also probe the five surfaces the operator
ruled open (2026-12-21): someday's feel after the v0.16.0
rework, the settings surface, logo-derived default coloring, the
"Make routine" adopt path's placement and feel, and whether the
calendar's density view is the month-at-a-glance the operator
meant -- each mock round candidate answers them or names what
still feels off.

The redo's spec cites the canon ([../ideas.md](../ideas.md)): the
chosen direction leaves homes for the arcs that follow -- a rail
seat for the review lens, a today header that can carry the day's
weight, a stats lens that will grow into the mirror (the canon
review, [../specs/the-canon-review.md](../specs/the-canon-review.md)).

The mock round includes a phone-size candidate, and the chosen
direction passes the phone test (idea 80): the day list, capture,
and crossing off work one-handed on a pocket screen.

2026-12-23, ADR-037: the week spread is the working surface, and
with the main surface changing, every zone goes back to the
drawing board -- where the lenses live, where someday lives,
whether a bottom bar exists, what a modal becomes on a phone. The
spread lengths (1/3/5/7) serve screens as much as lives: wide
monitor to laptop to tablet to pocket, smaller devices defaulting
shorter.
