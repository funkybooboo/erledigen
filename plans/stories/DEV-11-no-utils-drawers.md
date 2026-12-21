# DEV-11: No utils drawers

As a developer, I want every file in a home named for what it
does -- no `utils/` dumping grounds in any package -- so that the
tree answers "where does X live" without opening files.

**Status**: done
**Version**: repo infrastructure (outside the release queue -- the
DEV-7 precedent)

## Acceptance criteria

- [x] Given the server's tree, when read, no `utils/` exists --
      path utilities and content negotiation live with the HTTP
      adapter, error and response shaping in presentation, request
      validation in middleware.
- [x] Given shared's tree, when read, no `utils/` exists -- the
      domain logic lives in `dates/`, `recurrence/`, `tags/`,
      `markdown/`, `projections/`, and locale knowledge joins the
      i18n adapter.
- [x] Given the shared barrel, when imported by name, every
      export resolves as before -- the surface is byte-identical,
      only paths changed.

## Notes

The operator's 2026-12-21 rulings: "the server shouldn't have a
utils dir, organize the code better"; "shared also has a utils...
so we don't have a utils dir". Proof: types green across all
three packages; 959 unit tests green; the one red (BunHttpServer
shutdown timing) fails identically on main in the local
environment -- environmental, on record, green in CI.

Cross-cutting: touches none -- moves and import paths only, no
behavior change; the suites are the fence.
