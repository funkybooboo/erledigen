# USER-20: One word for every repeat: routines

As an app user, I want "habit" and "recurring task" replaced by ONE
word everywhere -- routines -- so that there is nothing to unlearn
and one noun covers every repeat I live with.

**Status**: planned
**Version**: v0.17.0

## Acceptance criteria

- [ ] Given any surface of the app, when the rename lands, then
      "habit" and "recurring task" appear nowhere: entity
      RecurringTask -> Routine; routes /api/recurring-tasks ->
      /api/routines; task field recurringTaskId -> routineId; WS
      recurringTask:generated -> routine:generated; Habits modal ->
      Routines modal; "Make recurring" -> "Make routine" -- one
      deliberate breaking pass (pre-1.0).
- [ ] Given a database from before the rename, when the server
      starts, then storage migrations carry it:
      recurring_tasks -> routines, recurring_task_stats ->
      routine_stats, tasks.recurring_task_id -> tasks.routine_id.
- [ ] Given a v1 export snapshot, when it is restored, then it
      maps forward, and the v2 export carries routines + routineId
      (ADR-008's version-2 clause; both versions keep working).

## Notes

ADR-012. The routines concept: any repeat you live with -- "water the
plants every mon and wed at 8am", "pay rent monthly", "study every
weekday until the exam".

Cross-cutting: touches none of the three -- a rename, no new
surface, no new failure mode; the storage migration rides the
existing migration path.
