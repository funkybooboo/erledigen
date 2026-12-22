# DEV-12: The codebase reads one way

As a developer, I want one naming and structure vocabulary across
all three packages -- no adapters drawers, no mixed casing, no
six words for the same concept -- so that any file's home and any
name's meaning are obvious without opening anything.

**Status**: doing
**Version**: repo infrastructure (outside the release queue -- the
DEV-7 precedent)

## Acceptance criteria

- [ ] Given any package, when its tree is read, no `adapters/` or
      `utils/` drawer exists: shared speaks types + errors + domain
      dirs + `platform/` + `transfer/`; the server speaks domain
      features + `transfer/` + `platform/`; the client speaks `app/`
      + `api/` + domain modules + the established
      components/stores/i18n.
- [ ] Given a port and its adapters, when named, the port is the
      plain role noun (Clock, ConfigSource, HttpServer, Exporter,
      Importer, Translator, Metrics, TaskRepository) and every
      adapter is Technology + Role (NativeClock, EnvConfigSource,
      BunHttpServer, CsvExporter, SqliteTaskRepository) -- the word
      "Adapter" retires from every file and class name.
- [ ] Given any non-component file, when named, it is kebab-case;
      PascalCase survives only for `.svelte` components. Tests and
      contracts follow.
- [ ] Given the shared barrel, when imported by name, every export
      resolves -- the surface keeps its shape; paths and renamed
      symbols follow the map.
- [ ] Given the lint gate, when a mis-named file or an
      `*Adapter.ts` appears, the naming check fires -- probed in
      the selftest with staged violations.

## Notes

The operator's 2026-12-21 rulings: research, then rule -- role-noun
ports with the modern minimalism folded in (no I-prefixes, short
file names in their carrying directories); kebab-case everywhere,
PascalCase only for components; the server feature-sliced with
`platform/` and `transfer/` for cross-cutting and cross-domain
concerns; the client a lightweight Feature-Sliced Design; one
pass, one PR, all three packages. The vocabulary table lives in
the PR; the proof is types + suites + the guard.

Cross-cutting: touches none -- renames and moves only, no
behavior change; the suites and the naming guard are the fence.
