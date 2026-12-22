---------------------------- MODULE ErledigenRestore ----------------------------
(*
  Erledigen's JSON restore path (ADR-009), modeled from the user's point
  of view: what each connected screen shows before and after a restore.

  Actors:
    - The server: replaces every application table in ONE transaction.
    - Device A: the client that performs the restore. It refetches its
      own world after the 200; the server skips it when broadcasting
      (the realtime double-skip).
    - Device B: a bystander client, e.g. the app open on a phone. It
      learns about the restore only through the data:restored broadcast.

  Each device has a routines store whose wiring to the restore path is a
  free choice of the model. An unwired store is the defect class of
  pull request #25: the open Routines modal kept showing routines the
  restore had deleted, on both the bystander and the restoring client.

  Rules (each is an invariant; never weaken one to make it hold):
    - ScreensMatchServer: once the restore notice has reached a device's
      screen, the screen shows what the server holds. The transient
      in-flight window (notice sent but not yet delivered) is not a
      violation; a store that never hears the notice is.
    - RestoringDeviceHeals: once the restoring device's own refetch has
      run, its screen shows what the server holds.

  Verified by reading the code, not modeled (staying honest about the
  model's reach): a stale update against a row the restore deleted gets
  an honest 404 (notFoundError in routineRoutes.ts).

  The structural guard for this class is mechanical and in CI:
  tools/check-store-coverage.sh fails when a server-backed store is
  missing from either refetch path. This model is the proof of that
  rule, in the user's words.
\*)

CONSTANTS
  routinesOld, routinesNew          \* two snapshots; ids only exist in one lineage (ADR-009)

VARIABLES
  serverRoutines,                 \* what the server's tables hold
  restored,                     \* the restore transaction has committed
  inFlight,                     \* the data:restored notice is on its way to B
  bystanderSignal,              \* B has received the notice
  bystanderRoutinesWired,         \* B's routines store hears the restore notice
  bystanderRoutines,              \* what B's Routines screen shows
  originRefetched,              \* A's own post-restore refetch has run
  originRoutinesWired,            \* A's routines store is on the refetch list
  originRoutines                  \* what A's Routines screen shows

vars ==
  <<serverRoutines, restored, inFlight, bystanderSignal, bystanderRoutinesWired,
    bystanderRoutines, originRefetched, originRoutinesWired, originRoutines>>

Init ==
  /\ serverRoutines = routinesOld
  /\ restored = FALSE
  /\ inFlight = FALSE
  /\ bystanderSignal = FALSE
  /\ bystanderRoutinesWired \in {TRUE, FALSE}
  /\ bystanderRoutines = routinesOld
  /\ originRefetched = FALSE
  /\ originRoutinesWired \in {TRUE, FALSE}
  /\ originRoutines = routinesOld

(* You restore a backup on device A. The server validates strictly,
   writes the pre-restore backup file, swaps every table in one
   transaction, and queues one notice to every connected client except
   A itself. *)
Restore ==
  /\ ~restored
  /\ serverRoutines' = routinesNew
  /\ restored' = TRUE
  /\ inFlight' = TRUE
  /\ UNCHANGED <<bystanderSignal, bystanderRoutines, bystanderRoutinesWired,
                 originRefetched, originRoutines, originRoutinesWired>>

(* The notice reaches device B. A wired store refetches on receipt; an
   unwired store keeps whatever it had -- the screen lies from here on.
   Device A never takes this step: the server skips the origin. *)
DeliverSignal ==
  /\ inFlight
  /\ inFlight' = FALSE
  /\ bystanderSignal' = TRUE
  /\ IF bystanderRoutinesWired
       THEN bystanderRoutines' = serverRoutines
       ELSE bystanderRoutines' = bystanderRoutines
  /\ UNCHANGED <<serverRoutines, restored, bystanderRoutinesWired,
                 originRefetched, originRoutines, originRoutinesWired>>

(* A's own refetch runs after its 200. If the routines store is on the
   refetch list, the screen heals; if it was forgotten (the origin-side
   twin of #25), the refetch "succeeds" and the screen still lies. *)
OriginRefetch ==
  /\ restored /\ ~originRefetched
  /\ originRefetched' = TRUE
  /\ IF originRoutinesWired
       THEN originRoutines' = serverRoutines
       ELSE originRoutines' = originRoutines
  /\ UNCHANGED <<serverRoutines, restored, inFlight, bystanderSignal,
                 bystanderRoutinesWired, bystanderRoutines, originRoutinesWired>>

(* The user keeps using the stale screen. This action exists so the
   wrong state is stable and visible, not something the model hides by
   forcing a refetch. *)
UserKeepsBrowsingStaleScreen ==
  /\ restored
  /\ UNCHANGED vars

(* Valid end state: no further steps need to happen. *)
Done ==
  /\ restored /\ ~inFlight
  /\ UNCHANGED vars

Next ==
  Restore \/ DeliverSignal \/ OriginRefetch
  \/ UserKeepsBrowsingStaleScreen \/ Done

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ serverRoutines \in {routinesOld, routinesNew}
  /\ restored \in BOOLEAN
  /\ inFlight \in BOOLEAN
  /\ bystanderSignal \in BOOLEAN
  /\ bystanderRoutinesWired \in BOOLEAN
  /\ bystanderRoutines \in {routinesOld, routinesNew}
  /\ originRefetched \in BOOLEAN
  /\ originRoutinesWired \in BOOLEAN
  /\ originRoutines \in {routinesOld, routinesNew}

(* Rule: once the restore notice has reached a device's screen, the
   screen shows what the server holds. The in-flight window before
   delivery is allowed; a store that never hears the notice is not. *)
ScreensMatchServer ==
  (restored /\ bystanderSignal) => bystanderRoutines = serverRoutines

(* Rule: once the restoring device's own refetch has run, its screen
   shows what the server holds. *)
RestoringDeviceHeals ==
  (restored /\ originRefetched) => originRoutines = serverRoutines

=============================================================================
