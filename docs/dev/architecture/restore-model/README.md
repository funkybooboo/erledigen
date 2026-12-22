# Restore-path TLA+ model

A formal model of the JSON restore path (ADR-009) as the user
experiences it: what each connected screen shows before and after a
restore. TLC (the TLA+ model checker) enumerates every interleaving of
the three actors and reports the shortest path to any rule violation,
with states and steps labeled in the user's words via `view.mjs`.

## Actors

- **The server** -- replaces every application table in one
  transaction (ADR-009).
- **Device A** -- performs the restore, then refetches its own world;
  the server skips it when broadcasting (the realtime double-skip).
- **Device B** -- a bystander client that learns about the restore only
  through the `data:restored` broadcast.

## Rules (invariants)

- `ScreensMatchServer` -- once the restore notice has reached a
  device's screen, the screen shows what the server holds. The
  in-flight window before delivery is allowed; a store that never hears
  the notice is not.
- `RestoringDeviceHeals` -- once the restoring device's own refetch has
  run, its screen shows what the server holds.

Each routines store's wiring to the restore path is a free choice of the
model, so TLC explores both the wired and unwired worlds.

## What it proves

Both rules break, and the shortest paths are the two sides of the
defect class fixed in PR #25:

1. Bystander: *"device B gets the notice, but its routines store never
   hears it"* -> *"screen still shows deleted routines, forever"*.
2. Restoring client: *"device A's refetch list forgets the routines
   store"* -> *"screen still shows deleted routines after its own
   refetch"*.

The structural guard for this class is mechanical and runs in CI:
`tools/check-store-coverage.sh` fails when a server-backed store is
missing from either refetch path. This model is the proof behind that
rule, in the user's words.

Not modeled, verified by reading the code instead (honest about the
model's reach): a stale update against a row the restore deleted gets
an honest 404 (`notFoundError` in `routineRoutes.ts`).

## Running it

The model is checked and drawn by the `statechart` skill (vendored in
the operator's pi harness from pstack, MIT). From this directory, with
a scratch output folder OUTSIDE the repo:

```sh
~/.pi/agent/skills/statechart/scripts/statechart ErledigenRestore.tla \
    --config ErledigenRestore.cfg \
    --view view.mjs \
    --out /tmp/erledigen-restore-chart
```

The first run installs TLC and Java via nix or your system package manager (network required). The
output folder receives `chart.mmd` (Mermaid state diagram with
breaks/mayBreak marks in user words), `report.md` (shortest bug paths,
rules that hold), and `tlc.out` (raw TLC).

Re-run after changes to the restore path or the realtime model. The
expected verdicts: `TypeOK` and `NoDeadlock` hold; both user rules
break -- that is the demonstration, not a failure. If a change to the
wiring architecture makes the unwired branches unreachable, tighten the
model to match and note it here.

## Discipline

Write each rule the operator agrees to as an invariant, and never
weaken a rule to make it hold. (The first draft of this model
conditioned each rule on the store being wired, which made the unwired
world vacuously legal; TLC reported everything green and the bug was
in the rule, not the system. Unconditional rules are the honest ones.)
