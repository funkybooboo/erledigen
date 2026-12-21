# DEV-10: The model drops its dead field

As a developer, I want the task model's unused `state` field
('ready' | 'scheduled' | 'done' | null) removed from the types and
every path that still reads it defensively, so that the model
carries only what the app is.

**Status**: planned
**Version**: v0.18.0

## Acceptance criteria

- [ ] Given the shared types, when the field is removed, then no
      read of `task.state` remains in packages/, and the UI's
      truth stays what it already was: position and completion.
- [ ] Given a snapshot exported before the removal, when it is
      restored, then the restore tolerates the field (ignored,
      like every other key the app no longer reads) and the task
      lands intact.
- [ ] Given the JSON export, when it is written, then no `state`
      key appears, and the snapshot version takes its next bump
      (v3 rides USER-20's rename in v0.17.0; this takes v4) with
      restore accepting every earlier version.
- [ ] Given the docs, when the field leaves, then
      architecture.md's domain notes and the import validator's
      description say so.

## Notes

The field is a v0.9.0 board relic: no screen reads it since the
board's v0.16.0 reversal (ADR-011) -- only the types and the
import validator carry it. One deliberate pre-1.0 breaking pass
(plans/README.md's convention), the model-cleanup concept's one
pass.

Cross-cutting: weighs security -- the restore validator
strictly type-checks the keys it knows and passes over the
rest; removing `state` means it stops being type-checked, so an
old snapshot's stale value is ignored with no new acceptance
opened; no a11y surface; reliability rides the existing export
contract suites.
