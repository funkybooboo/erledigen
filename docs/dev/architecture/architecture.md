# Architecture

This document provides a high-level overview of the architecture of the Erledigen application. Our architecture is designed to be modular, scalable, and easy to maintain.

## Monorepo

Erledigen is a monorepo managed with [Bun Workspaces](https://bun.sh/docs/pm/workspaces). This means that the client, server, and shared code are all in the same repository, but are treated as separate packages.

### Project Structure

```
erledigen/
|-- packages/
|   |-- client/          # SvelteKit frontend
|   |-- server/          # Bun API server
|   \-- shared/          # Shared types and utilities
|-- docs/                # Project documentation
|-- tests/               # Playwright api/e2e suites
|-- tools/               # Build, test, release, and maintenance scripts
|-- deploy/              # Caddy edge proxy for the prod stack
|-- plans/               # Roadmap and planning docs
\-- package.json         # Root workspace config
```

*   **`packages/client`**: A SvelteKit application.
*   **`packages/server`**: a Bun HTTP server that exposes a REST API.
*   **`packages/shared`**: A package that contains code shared between the client and server, such as types, interfaces, and constants.

## The Adapter Pattern

A cornerstone of our architecture is the **adapter pattern**. This pattern allows us to decouple our application's core logic from the specific implementations of its dependencies. We define a generic interface (the "port") in our application, and then create concrete implementations (the "adapters") for different technologies or environments.

### Core Adapters

*   **`ConfigSource`**: Abstracts access to configuration.
    *   **`ViteConfigSource`** (client): Reads configuration from `import.meta.env`.
    *   **`EnvConfigSource`** (server): Reads configuration from `process.env`.
*   **`HttpClient`**: Abstracts HTTP communication.
    *   **`FetchHttpClient`** (shared): A universal implementation using the `fetch` API.
*   **`Logger`**: Abstracts logging.
    *   **`ConsoleLogger`** (shared): A simple implementation that logs to the console.
*   **`HttpServer`**: Abstracts the underlying HTTP server.
    *   **`BunHttpServer`** (server): An implementation using Bun's native HTTP server.
*   **`TaskRepository`**: Abstracts data persistence for tasks.
    *   **`InMemoryTaskRepository`** (server): An in-memory implementation for development and testing.
    *   **`SqliteTaskRepository`** (server): SQLite-backed persistence (v0.7.0+, see [ADR-001](../../../plans/adrs/ADR-001-sqlite-raw-sql-persistence.md)).
*   **`ProjectRepository`**: Abstracts data persistence for projects.
    *   **`InMemoryProjectRepository`** (server): An in-memory implementation.
    *   **`SqliteProjectRepository`** (server): SQLite-backed persistence.
*   **`RecurringTaskRepository`**: Abstracts data persistence for recurring task templates and stats.
    *   **`InMemoryRecurringTaskRepository`** (server): An in-memory implementation.
    *   **`SqliteRecurringTaskRepository`** (server): SQLite-backed persistence.
*   **`SomeDayGroupRepository`**: Abstracts data persistence for Someday panel groups.
    *   **`InMemorySomeDayGroupRepository`** (server): An in-memory implementation.
    *   **`SqliteSomeDayGroupRepository`** (server): SQLite-backed persistence.
*   **`HolidayRepository`**: Abstracts persistence for named calendar dates (v0.9.0) -- day-list banners, Settings management, and .ics import (the `HolidayService` adds parse + duplicate suppression on top; see [ADR-009](../../../plans/adrs/ADR-009-import-semantics.md)'s IcalImporter reuse).
    *   **`InMemoryHolidayRepository`** (server): An in-memory implementation.
    *   **`SqliteHolidayRepository`** (server): SQLite-backed persistence.
*   **`UserPreferencesRepository`**: Abstracts data persistence for user settings.
    *   **`InMemoryUserPreferencesRepository`** (server): An in-memory singleton implementation.
    *   **`SqliteUserPreferencesRepository`** (server): SQLite-backed persistence.
*   **`DayNoteRepository`**: Abstracts persistence for day notes (v0.10.0) -- one note row per calendar date, upserted by date.
    *   **`InMemoryDayNoteRepository`** (server): An in-memory implementation.
    *   **`SqliteDayNoteRepository`** (server): SQLite-backed persistence.
*   **`Metrics`**: Abstracts metrics collection (see [ADR-005](../../../plans/adrs/ADR-005-prometheus-metrics.md)).
    *   `PrometheusMetrics` (shared): Prometheus text-exposition metrics for HTTP, jobs, and application gauges; served at `/api/metrics` (the endpoint is removed when `METRICS_ENABLED=false`).
    *   `NullMetrics` (shared): no-op for metrics-disabled deployments.
*   **`Translator`**: Abstracts user-facing strings and number formatting for the active locale (v0.13.0, see [ADR-023](../../../plans/adrs/ADR-023-first-party-i18n.md)).
    *   `JsonTranslator` (shared): message lookup over nested JSON locale files, `{param}` interpolation, plural categories via `Intl.PluralRules`, counts via `Intl.NumberFormat`.
    *   The client's `locales.ts` is the static import map of shipped files (only `en`; other languages arrive as contributions, completeness-gated in CI); the runes `i18nStore` mirrors the locale for template re-rendering. Date/time display stays with the `Clock`. See [the i18n standard](../standards/i18n.md).
*   **`JobQueue`**: Abstracts background job scheduling and processing (see [ADR-002](../../../plans/adrs/ADR-002-sqlite-backed-job-queue.md)).
    *   `SqliteJobQueue` (server): jobs persist in the application database and survive restarts.
    *   `InMemoryJobQueue` (server): ephemeral queue for `STORAGE_ADAPTER=memory` runs.
    *   The `JobRunner` polls the queue and executes handlers with retry/backoff/dead-letter; the `JobScheduler` chain-schedules the recurring rollover and trash-purge jobs. Recurring-task generation stays client-driven on demand by design -- there is no generate-recurring job.
*   **`Exporter` / `Importer`**: Serialize the export snapshot into portable formats and parse external documents back (see [ADR-008](../../../plans/adrs/ADR-008-export-format-stability.md) and [ADR-009](../../../plans/adrs/ADR-009-import-semantics.md)).
    *   Export adapters (shared): `JsonExporter` (the canonical, lossless backup -- includes the trash), `CsvExporter`, `MarkdownExporter`, `IcalExporter` (views of the active task list).
    *   The server's `ExportService` assembles the snapshot from the repositories and serves it at `GET /api/export` as a raw, attachment-disposition document -- NOT wrapped in the usual `{ data }` envelope.
    *   Import adapters (shared): `JsonRestoreImporter` (strict version-1 snapshot validation, cross-reference checks), `CsvImporter` (generic CSV, column-mapping + header auto-detect), `IcalImporter`, `TodoistCsvImporter`, `ThingsJsonImporter`. All parse-only; semantics live in the server's `ImportService`.
    *   The server's `ImportService` runs `POST /api/import`: format `json` is a DESTRUCTIVE restore (one transaction via the `SnapshotRestoreWriter` port -- the repos' async facade cannot compose a cross-table SQLite transaction, so the SQLite repos expose synchronous `replaceAllSync`/`restoreSync` cores); every other format is an additive import (new rows only). A pre-restore backup file is written before any wipe; connected clients learn about a restore through the `data:restored` broadcast (ADR-009).

Future adapters (email, payments, notifications) are sketched in the
[roadmap](../../../plans/roadmap.md), not built.

### Persistence strategy

| Phase | Adapter | Status |
|-------|---------|--------|
| Development / tests | In-memory (`STORAGE_ADAPTER=memory`) | Implemented |
| Self-hosted v1 | SQLite (raw SQL via `bun:sqlite`, [ADR-001](../../../plans/adrs/ADR-001-sqlite-raw-sql-persistence.md)) | Implemented (default) |
| Multi-user v2 | PostgreSQL (raw SQL, same repository interfaces) | Planned v2.3.0 |

### Benefits of the Adapter Pattern

*   **Flexibility**: We can easily swap out implementations without changing our application's code. For example, the `STORAGE_ADAPTER` env var swaps the in-memory repositories for SQLite-backed ones (see [ADR-001](../../../plans/adrs/ADR-001-sqlite-raw-sql-persistence.md)) -- no application code changes.
*   **Testability**: We can easily substitute our dependencies in tests. For example, the same contract suites run against the in-memory repositories and a fresh `:memory:` SQLite database (see the contract-test pattern in [testing.md](../standards/testing.md)) -- no mocks required.
*   **Maintainability**: The separation of concerns makes our code easier to understand, maintain, and reason about.

## Dependency Injection

We use a simple dependency injection (DI) container to manage our application's dependencies. The container is responsible for creating and providing instances of our adapters.

```typescript
// packages/server/src/container.ts
export const container = new Container()

// Repositories are lazy getters; the STORAGE_ADAPTER env var (sqlite by
// default, memory for ephemeral/test runs) picks InMemory* vs Sqlite*
// implementations -- see container.initStorage().
const taskRepo = container.taskRepository
```

This approach allows us to easily manage the lifecycle of our dependencies and provides a central place to configure our application.

## The Shared Package (`@erledigen/shared`)

The `@erledigen/shared` package is the secret sauce that enables type-safe, end-to-end communication between our client and server. It contains all the code that is shared between the two, including:

*   **Types**: All of our data models, such as `Task` and `UserPreferences` -- and the API's single source of truth (ADR-028: the server's zod schemas prove their relation to these types at compile time).
*   **API Contracts**: The request and response types plus the route table (`api/api-routes.ts`).
*   **Constants**: Homed with their domains (task constraints, habit defaults, the tag palette, calendar names) -- no constants drawer.
*   **Interfaces**: The adapter interfaces described above.
*   **Universal Implementations**: Implementations of our adapters that can run in both the browser and Bun (e.g., `FetchHttpClient`).

### The Golden Rule of the Shared Package

When deciding whether to put a piece of code in the `@erledigen/shared` package, ask yourself this question:

> **Does the client need this code?**

If the answer is **no**, put it in the `packages/server`. If the answer is **yes**, then ask:

> **Does the server also need this code?**

If the answer is **yes**, put it in `packages/shared`. If the answer is **no**, put it in `packages/client`.

This simple rule ensures that our shared package remains lean and that we maintain a clear separation of concerns.

## Domain Model Notes

Facts that are easy to get wrong when working on the domain, API, or stores.

- **Tags ARE the domain model, not metadata.** Priority is not a field:
  `p1`/`p2`/`p3` are tags resolved through the tag-kind system
  (the tag palette module in `packages/shared/src/tags/`, `DEFAULT_TAG_KIND_MAP`); projects
  own a `project:`-prefixed tag kind. Free-form tags organize tasks, groups,
  Someday, and filters alike.
- **Tag colors live in `UserPreferences.tagColors`, not on tasks.** Tags
  derive from tasks, so per-tag state rides the preference singleton: the
  client auto-assigns the least-used palette entry on first sight of a tag
  and persists it; `#p1`/`#p2`/`#p3` resolve to the logo pill tokens unless
  explicitly recolored.
- **Shortcut ids and binding grammar live in the client**
  (`packages/client/src/lib/keyboard/keybindings.ts`); `UserPreferences.shortcutOverrides`
  is shape-validated server-side and replayed verbatim. One resolution --
  `preferencesStore.shortcutRegistry` -- feeds the matcher, the help modal,
  and every tooltip; a stale or hand-edited entry is dropped on sanitize,
  so it can never brick the keyboard.
- **Dates are local key strings.** A task's `date` is a `yyyy-MM-dd` string in
  local time; `date === null` means the task lives in Someday. Date math goes
  through the shared `dateProvider` key helpers -- never `Date` object
  arithmetic (timezone bugs have shipped from that).
- **Only date DISPLAY localizes; date KEYS never do** (v0.13.0, ADR-023). The
  `Clock` carries a display locale next to its timezone
  (`setLocale`); `keyFromInstant` parses with fixed `en-US` numeric parts so
  non-Gregorian calendars or non-ASCII digits can never reach a stored key.
  UI strings live in the client's locale files (`i18n/locales/en.json` is
  canonical and types every `t()` key at compile time); the shortcut registry
  stores label KEYS (`Shortcut.labelKey`), translated at each render site.
  A user-facing string hardcoded in a component is a review blocker -- see
  [the i18n standard](../standards/i18n.md).
- **The v0.9.0 board is gone; `state` stays a model-only field.** The
  project board, Activate, and the dependency locks were reversed in
  v0.16.0 (ADR-011: projects are umbrellas over tags, not containers).
  The task model's `state`
  ('ready' | 'scheduled' | 'done' | null) remains in the types and
  the import validator (snapshots may carry it) but is unused by the
  UI -- a task's position in the day list is manual order (ADR-013),
  not a lifecycle column.
- **Habits materialize as real tasks, idempotently.** A recurring template
  stamps generated instances with its `recurringTaskId` and `startTime`;
  generation skips dates that already exist
  (`TaskRepository.findByRecurringTaskId`), so editing a schedule never
  rewrites already-created instances. Generation stays client-driven on
  demand (DayList chunk loads; a +90-day horizon for new habits,
  `GENERATE_HORIZON_DAYS`) -- deliberately NOT a queued job; ADR-002's queue
  runs rollover and trash purge only.
- **Realtime skips the originator twice, on purpose.** Mutations publish an
  event on the `EventBus` carrying the requester's `x-client-id`; the server
  broadcast skips that client's socket, AND the client additionally ignores
  messages whose `originClientId` matches its own id. Stores upsert by id
  on ingest so an echoed event cannot duplicate rows. Do not remove either
  skip layer "because the other covers it".
- **Literal routes must register before `:id` routes** (`/tasks/purge`,
  `/recurring-tasks/generate-all`) or the literal is parsed as the id.
- **Every domain has a service; routes never touch repositories**
  (ADR-029, the DEV-13 uniformity rule). The service is the route
  layer's only partner: parse, call the service, publish the event.
  Some services are thin by design today (day notes, projects,
  Someday tabs/lists, preferences) -- that thinness is the price of one
  rule, and one rule is worth it: new domain logic lands in the
  service, never in the route file. The services with real behavior:
  `TaskService` (app-default rollover on create, parent completion
  roll-up, trash/restore/purge stats orchestration),
  `RecurringTaskService` (instance generation, streak stats),
  `TagService` (derived tag operations), `HolidayService` (.ics
  import), `ImportService` (restore spans every entity kind,
  ADR-009), and the job classes (`RolloverService`, `JobScheduler`,
  `JobRunner`).
- **Zod schemas self-register into the OpenAPI document on import**
  (zod-to-openapi): a schema referenced only by tests still shows up in
  `/openapi.json`.

## 12-Factor App Compliance

The application is designed to follow the principles of a [12-Factor App](https://12factor.net/). This means that it is:

*   **Stateless Processes**: The server processes are stateless. Persistent state lives in SQLite (see [ADR-001](../../../plans/adrs/ADR-001-sqlite-raw-sql-persistence.md)). In-memory repositories are for tests and ephemeral runs (the docker test stack serves the API with `STORAGE_ADAPTER=memory`).
*   **Configurable**: All configuration is stored in the environment (see `EnvConfigSource`).
*   **Portable**: It can be easily run in different environments -- local dev, Docker, or bare metal.
*   **Scalable**: The adapter pattern means horizontal scaling is a matter of swapping the SQLite adapter for PostgreSQL (v2.3.0, see [ADR-001](../../../plans/adrs/ADR-001-sqlite-raw-sql-persistence.md)).

## Observability

The observability core shipped in v0.8.0 ([ADR-004](../../../plans/adrs/ADR-004-structured-json-logging.md) structured logs with request IDs, [ADR-005](../../../plans/adrs/ADR-005-prometheus-metrics.md) Prometheus metrics); the self-hosted monitoring stack ([ADR-006](../../../plans/adrs/ADR-006-observability-stack.md)) remains future work. Today:

1.  **Logs**: `ConsoleLogger` renders JSON or human-readable text (`LOG_FORMAT`; JSON in production), and request handlers log through a `RequestLogger` child logger carrying the request's correlation ID.
2.  **Health**: Rich `GET /api/health` -- status, version, uptime, database details, WebSocket connection count, and job-queue depth.
3.  **Metrics**: `GET /api/metrics` in Prometheus text-exposition format -- HTTP request counters/latency and in-flight gauges, job metrics, and application gauges (uptime, tasks, WebSocket connections, DB size). Set `METRICS_ENABLED=false` to remove the endpoint entirely. The Loki + Prometheus + Grafana stack for self-hosted deployments ([ADR-006](../../../plans/adrs/ADR-006-observability-stack.md)) remains planned future work.

## Dockerized

The app ships as containers: one multi-stage `Dockerfile` plus three compose files -- `compose.yaml` (dev: bind-mounted source, live `bun --watch`/vite HMR, dev DB in a named volume), `compose.prod.yaml` (prod: built artifacts behind a Caddy proxy on a single port), and `compose.test.yaml` (self-contained test stack with `STORAGE_ADAPTER=memory`). `devenv tasks run app:dev` / `app:prod` / `test:e2e` wrap them; see the root [README](../../../README.md) for details.
