# USER-55: Erase everything

As an app user, I want erasure that means it, so that leaving takes
everything with me and nothing stays behind.

**Status**: planned
**Version**: v0.23.0

## Acceptance criteria

- [ ] Given settings, when I choose erase everything, then a typed
      confirmation guards it.
- [ ] Given a confirmed erase, when it runs, then a final export is
      written and offered first; the database then drops and the
      app returns to first run, proven by the existing restore
      tests.

## Notes

Idea 74. The final export is deliberate kindness: your data leaves
with you, not behind. Deletion is real -- a drawer the system
keeps is not erasure.

Cross-cutting: the one button that must never misfire -- it
resists accidents and cross-site triggers by construction, and its
confirmation phrase is typed, never clicked.
