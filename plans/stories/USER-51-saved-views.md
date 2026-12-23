# USER-51: Saved views

As an app user, I want filter sets saved under names and
switchable by key, so that the rooms of one life -- work, home,
school -- are one keystroke apart without ever being walled off.

**Status**: planned
**Version**: v0.22.0

## Acceptance criteria

- [ ] Given any filter set (tags, completion, date range), when
      saved under a name, then it returns verbatim.
- [ ] Given saved views, when I switch by key or chip, then the
      day list re-filters in place, no reload.
- [ ] Given a view deleted, when I look, then the filters beneath
      it survive and no data ever leaves with a view.

## Notes

Idea 76 (the rooms of one house, option (a): tags on one page,
never modes or walled spaces); ADR-034's version. Leaning for
build: views are filters only -- panel state stays out (a smaller
truth to maintain).

Views teach themselves (idea 81): the save-and-switch flow
explains itself at first appearance, in its own voice.

Cross-cutting: named sets ride preferences and pass the shape
sanitizer (ADR-028); view names are user strings -- validated and
escaped like any other.
