# OPS-13: Scheduled self-backup

As an operator, I want the instance to back itself up on a
schedule, so that a decade of trusted data survives my mistakes and
the system's.

**Status**: planned
**Version**: v0.23.0

## Acceptance criteria

- [ ] Given the job queue, when the backup job runs, then a full
      export snapshot lands in the configured directory with
      retention enforced.
- [ ] Given operator docs, when restore is needed, then the
      runbook covers it end to end -- from a backup file back to a
      running instance.

## Notes

Idea 74 (the system protects its owner from itself); ADR-002's
queue gains a job type. Leanings for build, not promises: on by
default, daily, keep 14, a `backups/` directory beside the
database.

Cross-cutting: backup failures warn loudly without blocking the
app; the directory is operator-owned and documented in
[docs/operator](../../docs/operator/).
