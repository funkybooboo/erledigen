# USER-20: One word for every repeat: routines

As an app user, I want "habit" and "recurring task" replaced by ONE
word everywhere -- routines -- so that there is nothing to unlearn
and one noun covers every repeat I live with.

**Status**: done (2026-12-23)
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

## As-built notes (2026-12-23)

- The snapshot rides version THREE, not two: ADR-012 was written
  when the writer emitted v1, but the v0.16.0 someday restructure
  (ADR-026) took the v2 slot first. The rename therefore bumps the
  writer to v3 (`routines` + `routineId`) and the restore path maps
  BOTH v1 and v2 forward (mapV1Forward, then the new mapV2Forward
  rename map). The ADR carries a dated addendum recording this.
- Storage migration 016 does the three renames plus the index
  rebuild (SQLite has no ALTER INDEX RENAME); the column rename
  targets the POST-rename table name -- caught by the migration
  chain failing red in the unit suite, the honest way.
- The rename sticks by enforcement: habit/habits/recurring joined
  the dead-words guard (record layers and the migrations directory
  exempt -- history names retired things verbatim), probed live.

## Notes

ADR-012. The routines concept: any repeat you live with -- "water the
plants every mon and wed at 8am", "pay rent monthly", "study every
weekday until the exam".

Cross-cutting: touches none of the three -- a rename, no new
surface, no new failure mode; the storage migration rides the
existing migration path.
