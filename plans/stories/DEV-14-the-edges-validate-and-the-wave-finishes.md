# DEV-14: The edges validate and the wave finishes

**Status**: done
**Version**: repo infrastructure (outside the release queue -- the
DEV-7/DEV-12/DEV-13 precedent)

## Problem

Two classes of debt survived the DEV-13 pass, found by the
post-merge research sweep:

1. **Cast-and-pray edges.** ADR-028 proved the HTTP edge (zod at
   every route), but the other three inbound edges still trust:
   the client's WS wire (`JSON.parse(...) as WsServerMessage`,
   handlers fed unvalidated objects), the DB row edge (nine bare
   `as UserPreferences[...]` casts in the sqlite preferences repo;
   JSON columns parsed wholesale), and importer files (the restore
   importer's preferences collections are presence-checked, not
   member-checked -- `[1, "banana"]` restores as `tagKinds`; the
   CSV mapping param casts unchecked field names; the Things
   importer is presence-then-cast).
2. **The unfinished wave, plus ledger gaps.** The DEV-13 story
   promised SomedayPanel's list-section extract; it never shipped
   (the panel still owns its list CRUD inline). TaskRow's three
   sub-editors and five modals (Projects, TaskDetail, Habits,
   Search, Filter) remain fused. And tests/README claims
   per-domain service coverage that six services do not have.

## Solution

Four phases, one PR, each green before the next:

1. **Shared validators born (ADR-030)** -- the union guards
   promoted from the restore importer to their real home
   (`types/user-preferences.ts`) with a `sanitizeUserPreferences`
   (junk falls back to defaults); an `isWsServerMessage` guard
   (envelope + per-event payload invariants) in the websocket
   types home. Unit tests for both.
2. **Every consumer switches** -- sqlite prefs repo: casts die,
   poisoned-row contract tests prove the default fallback; restore
   importer: collections get member validation, scalars dedupe
   against the shared guards; CSV mapping validates field names;
   the Things importer gets a real guard; the client WS edge
   validates-then-builds, malformed broadcasts dropped with a
   warn.
3. **The test ledger tells the truth** -- tag-service gets a unit
   suite (merge dedupe, rewrite, delete orchestration); the five
   thin services get one delegation test each so tests/README's
   existing claim simply becomes true; the stale count fixed; a
   one-line note in the done DEV-13 story records the criterion
   that closes here.
4. **The wave finishes** -- SomedayPanel's list section (DEV-13's
   unmet criterion, first split), TaskRow's sub-editors, and the
   five fused modals split on the SettingsModal discipline (no
   size rule; a new domain gets a new panel). DateMinimap and
   DayList judged on cohesion during the pass -- split only if
   genuinely multi-domain.

Then ship: rulebook rows with watched-fire proofs for the new
guards, docs follow the code, CHANGELOG, full gates, CI e2e green,
dated record (2026-12-23-DEV-14.md, operator-named), merge on the
operator's word.

## Criteria (all are scenarios)

- `rg ' as UserPreferences' packages/` returns nothing outside
  tests; `rg 'as WsServerMessage' packages/client` returns
  nothing.
- A poisoned preferences row (junk enum strings, junk JSON
  columns) reads back as defaults -- contract test proves it.
- A malformed WS broadcast (unknown event, junk payload) is
  dropped with a warn, never reaches a store handler -- unit
  test proves it.
- The restore importer rejects or defaults junk preferences
  collections member-by-member -- fixture test proves it.
- `tag-service.test.ts` exists and proves the merge dedupe.
- Every service has at least one direct unit test.
- SomedayPanel's list sections live in `components/someday/`;
  TaskRow's sub-editors in `components/tasks/`; each split modal
  renders its domains from a `components/<domain>/` directory.
- `svelte-check` + `tools/build.sh` green after every split; full
  gates green after every phase.
- CI e2e green on the final head.

## Notes

- The wave's judged end (no bounds meant every MULTI-DOMAIN surface,
  not every long file): FilterModal stays -- its three fieldsets are
  one domain (the active filter preferences); DateMinimap and
  DayList stay -- cohesive single-domain virtual-scroll surfaces.
  SearchModal split its LOGIC (the 150-line command dispatch to the
  palette home) but kept its surface: the two listboxes share one
  row chrome, and prop-soup panels would be decomposition for its
  own sake.
- Full entity validation on the WS wire (zod schemas for every
  event payload) would duplicate the server's OpenAPI schemas by
  hand -- a drift risk bigger than the edge it guards. The guard
  validates the envelope strictly and per-event payload invariants
  (the id-like strings every handler needs); that kills the cast,
  not the type system's budget.
- DEV-10 (`state` field removal, v0.18.0) stays queued; USER-20
  (routines rename, v0.17.0) ships next after this.
- Dependency bumps (biome 2.6, playwright 1.66, axe 4.14) stay
  out of scope -- behavior-affecting, deserve their own look.
