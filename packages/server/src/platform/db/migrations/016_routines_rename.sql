-- 016_routines_rename.sql
-- The routines rename (USER-20, ADR-012): one deliberate breaking
-- pass, pre-1.0. Three renames, data preserved in place; SQLite's
-- RENAME carries foreign-key references along. The index is the one
-- exception -- SQLite has no ALTER INDEX RENAME, so it drops and
-- rebuilds (the tasks table is single-user-small).

ALTER TABLE recurring_tasks RENAME TO routines;
ALTER TABLE recurring_task_stats RENAME TO routine_stats;
ALTER TABLE routine_stats RENAME COLUMN recurring_task_id TO routine_id;
ALTER TABLE tasks RENAME COLUMN recurring_task_id TO routine_id;

DROP INDEX idx_tasks_recurring_task_id;
CREATE INDEX idx_tasks_routine_id ON tasks(routine_id);
