-- 017_routine_schedule_grammar.sql
-- The schedule grammar lands (USER-21): routines carry a times list
-- (one instance per time), an optional end time (a range), and the
-- monthly ordinal-weekday rule. start_time retires into times --
-- one vocabulary, no dead column; the data rides across as a
-- one-element list.

ALTER TABLE routines ADD COLUMN times TEXT;
ALTER TABLE routines ADD COLUMN end_time TEXT;
ALTER TABLE routines ADD COLUMN month_week_ordinal TEXT;

UPDATE routines SET times = json_array(start_time) WHERE start_time IS NOT NULL;
UPDATE routines SET times = '[]' WHERE start_time IS NULL;

ALTER TABLE routines DROP COLUMN start_time;
