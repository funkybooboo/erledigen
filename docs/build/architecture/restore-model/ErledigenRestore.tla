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

  Each device has a habits store whose wiring to the restore path is a
  free choice of the model. An unwired store is the defect class of
  pull request #25: the open Habits modal kept showing habits the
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
  an honest 404 (notFoundError in recurringTaskRoutes.ts).

  The structural guard for this class is mechanical and in CI:
  tools/check-store-coverage.sh fails when a server-backed store is
  missing from either refetch path. This model is the proof of that
  rule, in the user's words.
\*)

CONSTANTS
  habitsOld, habitsNew          \* two snapshots; ids only exist in one lineage (ADR-009)

VARIABLES
  serverHabits,                 \* what the server's tables hold
  restored,                     \* the restore transaction has committed
  inFlight,                     \* the data:restored notice is on its way to B
  bystanderSignal,              \* B has received the notice
  bystanderHabitsWired,         \* B's habits store hears the restore notice
  bystanderHabits,              \* what B's Habits screen shows
  originRefetched,              \* A's own post-restore refetch has run
  originHabitsWired,            \* A's habits store is on the refetch list
  originHabits                  \* what A's Habits screen shows

vars ==
  <<serverHabits, restored, inFlight, bystanderSignal, bystanderHabitsWired,
    bystanderHabits, originRefetched, originHabitsWired, originHabits>>

Init ==
  /\ serverHabits = habitsOld
  /\ restored = FALSE
  /\ inFlight = FALSE
  /\ bystanderSignal = FALSE
  /\ bystanderHabitsWired \in {TRUE, FALSE}
  /\ bystanderHabits = habitsOld
  /\ originRefetched = FALSE
  /\ originHabitsWired \in {TRUE, FALSE}
  /\ originHabits = habitsOld

(* You restore a backup on device A. The server validates strictly,
   writes the pre-restore backup file, swaps every table in one
   transaction, and queues one notice to every connected client except
   A itself. *)
Restore ==
  /\ ~restored
  /\ serverHabits' = habitsNew
  /\ restored' = TRUE
  /\ inFlight' = TRUE
  /\ UNCHANGED <<bystanderSignal, bystanderHabits, bystanderHabitsWired,
                 originRefetched, originHabits, originHabitsWired>>

(* The notice reaches device B. A wired store refetches on receipt; an
   unwired store keeps whatever it had -- the screen lies from here on.
   Device A never takes this step: the server skips the origin. *)
DeliverSignal ==
  /\ inFlight
  /\ inFlight' = FALSE
  /\ bystanderSignal' = TRUE
  /\ IF bystanderHabitsWired
       THEN bystanderHabits' = serverHabits
       ELSE bystanderHabits' = bystanderHabits
  /\ UNCHANGED <<serverHabits, restored, bystanderHabitsWired,
                 originRefetched, originHabits, originHabitsWired>>

(* A's own refetch runs after its 200. If the habits store is on the
   refetch list, the screen heals; if it was forgotten (the origin-side
   twin of #25), the refetch "succeeds" and the screen still lies. *)
OriginRefetch ==
  /\ restored /\ ~originRefetched
  /\ originRefetched' = TRUE
  /\ IF originHabitsWired
       THEN originHabits' = serverHabits
       ELSE originHabits' = originHabits
  /\ UNCHANGED <<serverHabits, restored, inFlight, bystanderSignal,
                 bystanderHabitsWired, bystanderHabits, originHabitsWired>>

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
  /\ serverHabits \in {habitsOld, habitsNew}
  /\ restored \in BOOLEAN
  /\ inFlight \in BOOLEAN
  /\ bystanderSignal \in BOOLEAN
  /\ bystanderHabitsWired \in BOOLEAN
  /\ bystanderHabits \in {habitsOld, habitsNew}
  /\ originRefetched \in BOOLEAN
  /\ originHabitsWired \in BOOLEAN
  /\ originHabits \in {habitsOld, habitsNew}

(* Rule: once the restore notice has reached a device's screen, the
   screen shows what the server holds. The in-flight window before
   delivery is allowed; a store that never hears the notice is not. *)
ScreensMatchServer ==
  (restored /\ bystanderSignal) => bystanderHabits = serverHabits

(* Rule: once the restoring device's own refetch has run, its screen
   shows what the server holds. *)
RestoringDeviceHeals ==
  (restored /\ originRefetched) => originHabits = serverHabits

=============================================================================
