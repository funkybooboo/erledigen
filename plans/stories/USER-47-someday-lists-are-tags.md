# USER-47: Someday lists are tags

As an app user, I want my someday lists to be tags like everything
else, so that one join key organizes the whole house and parked
work filters, colors, and gathers like day work does.

**Status**: planned
**Version**: v0.21.0

## Acceptance criteria

- [ ] Given existing someday lists, when the migration runs, then
      each becomes a `list:`-kind tag and its members wear it.
- [ ] Given the someday panel after migration, when opened, then it
      reads as before: lists as sections, unlisted items last.
- [ ] Given a someday item wearing a list tag, when I filter by
      that tag, then day tasks wearing it gather with it.
- [ ] Given a v3 snapshot, when restored, then it maps forward; the
      writer emits v4.
- [ ] Given SomedayTab, SomedayList, and the task's someday-list
      field, when the version ships, then they exist nowhere in the
      model.

## Notes

ADR-033 (supersedes rule 7's second clause); pre-1.0's breaking
pass for this concept. Leanings for build: the tab layer dies if
single-tab usage is the honest reality -- the operator's own usage
decides at build time.

Cross-cutting: import validators map old shapes forward; the panel
re-learns nothing -- it keeps its look; e2e covers the migration
against messy snapshots, not just clean fixtures.
