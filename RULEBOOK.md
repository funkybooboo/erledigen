# Rulebook

The registry of enforced rules: each routine rule this repo holds,
paired with what enforces it now and the commit that proves the
enforcer fires on a real defect.

The contract:

- A rule with no enforcer is a bug in this file.
- An enforcer never watched fire on a real defect is a guess.
- A check that finds nothing fails: an empty table is a red, not a
  green.

Managed by `tools/rulebook.sh` (`add`, `list`, `check`); checked by
`tools/lint.sh` on every commit and by CI on every push. Exemptions
live in the enforcer cell and carry three things: the reason, an
expiry date, and the approval -- `exempt until 2027-06-01 (reason:
...; operator-approved)`.

Rows are added when a fix proves a rule (`tools/rulebook.sh add`);
the full fix method -- fix the class, escalate the mechanism,
prove it fires, record the row -- lives in
[docs/dev/workflows/fix.md](docs/dev/workflows/fix.md).

| rule | enforcer | proof |
|---|---|---|
| server-backed stores sit on both refetch paths (WS restore subscription + refetchAllStores) | tools/check-store-coverage.sh via the store-coverage task + CI | 511783e (the defect class of issue #25; enforcer since 5283f2e) |
| release steps self-guard: verdict wait, main checkout before fast-forward, UTC stamps, committed version stamp | tools/release.sh and tools/changelog.sh guarded sequence | e4ce67b afa2c9c 49cd652 9f7a624 |
| the roadmap is the sole plan-of-record; doc claims catch up in the release close-out | roadmap-as-sole-tracker structure (plans/roadmap.md) | 93152c6 267c9e1 458a766 |
| image builds are exercised on every PR, not just at release | CI e2e job builds compose.test.yaml images from scratch | f7af575 |
| commit header is Conventional Commits and cites the story it serves (Story: USER/OPS/DEV-nn; chore(release) exempt -- the release cites every story it ships) | tools/commitlint.sh via .githooks/commit-msg | b315e55 (the Story-footer rule taught by the npm commitlint); probed live 2026-12-17 (selftest) |
| no secrets in commits | gitleaks via .githooks/pre-commit + the CI scan-secrets step | d52cdff (the pre-commit scan's arrival); probed live 2026-12-17 (selftest) -- which also caught that the config defined no rules and every scan had been vacuously green; the default ruleset is extended since, probed by the staged PEM finding |
| staged changes pass Biome + cspell before they land | lint-staged via .githooks/pre-commit | 41e01f7 (lint-staged's arrival); probed live 2026-12-17 (selftest) |
| shell files parse, tracked text stays pure ASCII, compose YAML parses, grep -c counts in error-exit contexts carry or-true | tools/lint.sh (guard:lint, pre-commit, CI) | probed live 2026-12-17 (selftest) -- introduced with DEV-7 |
| every enforced rule has an enforcer and a live proof, and this table is never empty | tools/rulebook.sh check | probed live 2026-12-17 (selftest) |
| the guards themselves are tested: every check fires on a staged real violation, then the gate passes clean | tools/selftest.sh via guard:selftest + CI | probed live 2026-12-17 (DEV-7's CI run) |
| living code, docs, and scripts name no retired tool (the registry, the workshop, the hooks runner) and no retired vocabulary (habit/habits, recurring -- USER-20, ADR-012; recurrence survives, it is the grammar's own noun; migrations/ are history); record layers (plans/, CHANGELOG) are exempt by design | tools/lint.sh dead-words scan (guard:lint, pre-commit, CI) + the selftest probe | watched fire on 8 live hits 2026-12-21 (the DEV-7 residue: two docs, the doctor hook check, three provenance comments) before the same PR fixed them; the vocabulary clause fired live 2026-12-23 (a staged probe carrying both retired nouns rejected line-by-line, then clean); probed live by the selftest dead-words check |
| source files are kebab-case (PascalCase only for .svelte components) and the Adapter suffix stays retired; ports are plain role nouns, adapters Technology + Role (DEV-12) | tools/lint.sh naming check via guard:lint, pre-commit, CI + the selftest probes | watched fire live 2026-12-21: the two staged probes (a PascalCase module, a legacy adapter name) both rejected by name; the full tree passes clean |
| retired identifiers never return in code: the ports' old names (dateProvider), Adapter/Impl suffixes on class and field names (prose may still say adapter -- the pattern's name is legitimate) (DEV-13) | tools/lint.sh identifier-naming check via guard:lint, pre-commit, CI + the selftest ID_BAD probe | watched fire live 2026-12-22: the staged probe file carrying all three violations rejected line-by-line before cleanup; the full tree passes clean |
| the shared types are the API source: every zod schema proves its relation at compile time (entity Equals, input Covers) and routes parse through parseBodyAs -- never a per-route cast (ADR-028) | the SchemaEquals/SchemaCovers assertions in openapi/schemas via tsc (Build + CI) -- drift fails the build at the schema line | watched fire live 2026-12-22: three real drifts fell out on first compile (TaskSchema missing deletedAt, ExportSnapshotSchema and ImportResultSchema missing dayNotes) and were fixed in the schemas |
| every domain has a service; routes take one registration shape, (server, deps), and never touch repositories; all wiring is born in the container (ADR-029) | review against the deps-object signature convention + architecture.md's Domain Model Notes; the container is the single construction site (grep for 'new ' outside container.ts/src index) | watched live 2026-12-22: five thin services born, task-routes' four repository bypasses moved into TaskService, the bootstrap constructs nothing |
| Every inbound edge validates (ADR-030): DB rows, the client WS wire, and importer files sanitize through the shared type-home guards -- no as-cast ever types inbound data | Poisoned-row contract tests (sqlite prefs), malformed-frame unit tests (client WS), member-validation fixture tests (restore importer) -- red the moment a guard is bypassed; CI runs all three | a82fe31..346f6bf 2026-12-23: the poisoned-row tests fired three times during development (a toBoolean coercion, a parse-failure default, an all-or-nothing tags policy -- each expectation corrected against the sanitizer's documented contract); the importer's shared rowDensity guard caught the drifted local guard accepting 'spacious', a value the shared union has never had |
