# DEV-13: The code finishes its sentences

**Status**: done
**Version**: repo infrastructure (outside the release queue -- the
DEV-7/DEV-12 precedent)

## Problem

DEV-12 renamed the ports but stopped at the type level: call sites
kept the old names (`dateProvider` lived on in both containers,
every constructor, and 31 client uses). Deeper: API shapes are
defined twice (shared types + zod schemas) and bridged with casts
guarded by a parity suite that exists only because the two can
drift; route layering varies per domain (services for four, none
for five, tasks bypasses its own); the client fused six settings
domains into one 1533-line modal and constructs its services in
four different idioms.

## Solution

Six phases, one PR, each phase green before the next:

1. **Naming last mile** -- `dateProvider` -> `clock` at every call
   site; `_metricsAdapter` -> `metrics`; `WebSocketServiceImpl` ->
   `WebSocketService`; the `storageAdapter` accessor renamed (the
   `STORAGE_ADAPTER` env var is an external contract and stays);
   `GENERATE_HORIZON_DAYS`/`ADOPT_HORIZON_DAYS` become one shared
   constant. The lint guard learns identifier rules (retired
   `dateProvider`; `Adapter`/`Impl` suffixes banned in code
   identifiers) with selftest probes.
2. **Type-source collapse** -- shared types stay the single source;
   every zod schema proves compile-time equivalence (an `Equals`
   assertion per schema); route casts die; `input-parity.test.ts`
   retires (its job becomes the compiler's). `route-parity`
   stays -- registration vs docs is a different axis. An ADR
   records the decision.
3. **Server uniformity** -- every domain gains a service; routes
   take a uniform deps object and never touch repositories; all
   wiring is born in the container (a lazy helper collapses the
   552-line boilerplate); the bootstrap slims to orchestration.
   An ADR records the services rule.
4. **Client decomposition** -- SettingsModal splits into per-domain
   panels; SomedayPanel's tab strip and resize
   machinery extract; the copy-pasted inline-form state machine
   becomes one helper; `upsert` deduplicates; a store registry
   replaces +layout's 18 hand-listed init/destroy lines; the three
   rogue singletons move into the container. No size rule --
   the splits are the discipline.
5. **Domain debt** -- `TaskFilter` collapses the five generic
   selectors (rules stay named); TagService gains transactional
   bulk writes; `constants.ts` dissolves into domain homes;
   `groupTasksByDate` indexes children (O(n^2) -> O(n)) with
   orphan placement documented; the restore importer's `as
   unknown as` chains become real type guards; the WS ping edge
   is investigated live, then wired or deleted.
6. **Guards + docs + ship** -- rulebook rows with watched-fire
   proofs; architecture.md and code-standards follow the code;
   full gates + CI e2e; CHANGELOG; the dated record lands at ship.

## Ledger correction (2026-12-23)

The list-section extract promised below shipped in DEV-14 (the
operator's ruling on the gap found by the research sweep); the
story text above is corrected to what shipped here. Everything
else in the criteria landed in this story.

## Criteria (all are scenarios)

- `rg 'dateProvider' packages/` returns nothing (code or comment).
- `tsc`, `svelte-check`, and `tools/build.sh` green after every
  phase -- tsc alone never certifies Svelte code (the DEV-12
  lesson).
- Every route file: deps object, zero repository imports.
- `input-parity.test.ts` deleted; `bunx tsc` still proves the
  schema/type overlap via the assertions.
- A new domain's wiring is born in one place (the container), its
  registration one line, its store one registry entry.
- The naming guard fires on identifier probes; selftest green.
- CI e2e green on the final head.

## Notes

- `route-parity.test.ts`, the OpenAPI registry pattern, and the
  preferences store's field mirroring stay as-is: guarded,
  deliberate, or working -- noted, not planned.
- DEV-10 (`state` field removal, v0.18.0) stays queued and ships
  after this; DEV-13 touches the Task schema only at assertion
  level.
