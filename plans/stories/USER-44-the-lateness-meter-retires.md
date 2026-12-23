# USER-44: The lateness meter retires

As an app user, I want the lateness counter and the silent midnight
move gone, so that nothing in my system accrues my failures or
decides for me while I sleep.

**Status**: planned
**Version**: v0.20.0

## Acceptance criteria

- [ ] Given unfinished tasks on past days, when any amount of time
      passes, then nothing moves and nothing counts: no job, no
      counter, no red.
- [ ] Given the rollover move job, when v0.20.0 ships, then it no
      longer exists (the queue's other jobs stand).
- [ ] Given the rollover preferences (app-wide and per-task), when
      the version ships, then they exist nowhere in model,
      sanitize, settings, or docs.
- [ ] Given a snapshot carrying the lateness fields, when restored,
      then it restores fine and the fields mean nothing.
- [ ] Given any settings screen, when I look for a way to bring the
      silent move back, then there is none (idea 78).

## Notes

ADR-031. The removal half of the grace arc; USER-43 is the
building half. The e2e suite re-learns the world where the past
stays put.

Cross-cutting: removal work -- the preferences sanitizer drops the
fields safely; snapshots stay forward-compatible (ADR-008/009).
