-- 018_routine_order_pause.sql
-- The Routines modal rebuild's storage half (USER-23): the card
-- order and the pause. position backfills from creation order
-- (created_at, id tiebreak) so existing installs land in the
-- order their cards already rendered.

ALTER TABLE routines ADD COLUMN position INTEGER;
ALTER TABLE routines ADD COLUMN paused INTEGER NOT NULL DEFAULT 0;

UPDATE routines SET position = (
    SELECT COUNT(*) FROM routines r2
    WHERE r2.created_at < routines.created_at
       OR (r2.created_at = routines.created_at AND r2.id < routines.id)
);
