# Roadmap

The queue. Versions are the release cadence; stories are the work
(one file each in [stories/](./stories/)); the product constitution is
[identity.md](./identity.md); the shipped record is
[history/](./history/). Every change serves one of the three roles
-- app user, operator, developer (ADR-017).

## Where we stand (2026-12-21)

- **[DEV-8](./stories/DEV-8-storybook-retires.md)
is SHIPPED** (2026-12-17, PR #111) -- Storybook and its whole
surface left the tree (the operator's call; ADR-027 records it).
Developer-role infrastructure, outside the version queue; the record:
[history/2026-12-17-DEV-8.md](./history/2026-12-17-DEV-8.md).
- **[DEV-7](./stories/DEV-7-the-repo-matches-the-template.md)
is SHIPPED** (2026-12-17, PR #110) -- the repo-shape adoption of
the house template (v2.1.1): rulebook, guards' self-test,
devenv-locked runtime, the planning layer's v2 names, the workflow
docs. Developer-role infrastructure, deliberately outside the
version queue (the queue rule covers product versions).
- Package version tracks the LAST SHIPPED milestone: `0.16.0` since
  the `v0.16.0` release. Releases go through PRs (main is
  branch-protected) via `tools/release.sh`, which also writes the
  CHANGELOG section and creates the GitHub Release.
- Shipped complete: v0.1.0 through v0.16.0 (the full record, with the
  as-built notes, lives in [history/](./history/)).
- **v0.17.0 (Routines, ADR-012, ADR-013) is NEXT and OPEN** -- the
  lowest incomplete version, entering at
  [USER-20 the routines rename](./stories/USER-20-routines-rename.md);
  the recorded v0.14.0 deferral stands (the hour
  grid fights the identity, ADR-014). The snapshot version sequence
  is recorded: v2 shipped with v0.16.0 (ADR-026); the routines rename
  takes v3. The standing dependency policy (ADR-025) applies:
  advisories land on the triage order, they never wait for a release
  to be triaged.
- Queued beyond the polish pass:
  **[USER-42 the UI redo](./stories/USER-42-the-ui-redo.md)** opens
  the v0.19.0 arc (below) -- mock round first, the chosen direction
  then splits into the version's component stories.
- Policy: numeric order -- always complete the lowest incomplete
  version before starting anything higher. The recorded exceptions
  stand: the v0.14.0 time grid is deferred (ADR-014) and the polish
  pass (v0.18.0) runs last so it lands on final surfaces.
- The planning layer is current (2026-12-21): the parking lot
  ([open-questions.md](./open-questions.md)) is empty -- every raw
  note shipped or became a story -- and living docs name no retired
  tool (the dead-words guard rides tools/lint.sh).

---

## v0.14.0: Calendar time grid -- deferred

An hour grid is Google Calendar's shape, not a calendar book's; it
fights the identity (ADR-014). Time-awareness ships where the user
lives instead (times + arrival ordering v0.17.0, sections, month
density v0.18.0, `.ics` as the bridge). Revisit only if lived
experience demands minute-precision after v0.17.0.

## v0.17.0: Routines (ADR-012, ADR-013)

[USER-20 the rename](./stories/USER-20-routines-rename.md),
[USER-21 schedule grammar](./stories/USER-21-schedule-grammar.md),
[USER-22 NL + control blend](./stories/USER-22-nl-control-blend.md),
[USER-23 routines modal](./stories/USER-23-routines-modal.md),
[USER-24 reshape the future](./stories/USER-24-reshape-the-future.md),
[USER-25 routine rows](./stories/USER-25-routine-rows.md),
[USER-26 arrival ordering](./stories/USER-26-arrival-ordering.md)
(retires the priority sort), [USER-27 in-day sections](./stories/USER-27-in-day-sections.md).

## v0.18.0: Gold-standard polish

[USER-28 struck-through completion](./stories/USER-28-completed-rows.md),
[USER-29 drag the task](./stories/USER-29-drag-the-task.md),
[USER-30 filter by title](./stories/USER-30-filter-by-title.md),
[USER-31 calendar density](./stories/USER-31-calendar-density.md),
[USER-32 Stats rename](./stories/USER-32-stats-rename.md),
[USER-33 docs link](./stories/USER-33-docs-link.md),
[USER-34 no store counter](./stories/USER-34-no-store-counter.md),
[USER-35 print the week](./stories/USER-35-print-the-week.md),
[USER-36 notification modal](./stories/USER-36-notification-modal.md),
[USER-37 calendar-book polish](./stories/USER-37-calendar-book-polish.md)
(includes the `/` palette removal).

## v0.19.0: The UI redo -- the chosen direction

[USER-42 the UI redo](./stories/USER-42-the-ui-redo.md) carries the
arc: a throwaway mock round to see candidate directions in the
flesh, the findings landing as the redo's spec, the operator
naming the winner -- then the full re-skin, split into component
stories this section grows as the spec makes the slices visible.
The identity rules (ADR-010, ADR-014) hold throughout; WCAG 2.1 AA
(ADR-022) is the floor. Starts only after v0.18.0 lands on final
surfaces.

## v1.0.0: Public release (the gate)

Everything above, integrated end to end -- a complete daily driver for
one self-hosted user. The gate:

- All v0.10.1-v0.18.0 stories done; every remaining UX-audit finding
  shipped or closed with a recorded decision.
- [OPS-9 the monitoring stack](./stories/OPS-9-monitoring-stack.md)
  ships here.
- Performance: day list loads <100ms; lazy loading keeps scroll smooth.
- Full keyboard operation, AA accessibility, import/export across all
  formats -- as delivered by their stories.
- Single user, no authentication (the hosted-services arc starts
  after 1.0).

## v2.x: The hosted-services arc

- v2.0.0 [DEV-4 CLI](./stories/DEV-4-cli.md) -- the automation
  surface (ADR-021: CLI only, no MCP server)
- v2.1.0 [USER-38 reminders](./stories/USER-38-reminders.md)
- v2.2.0 [USER-39 multi-user auth](./stories/USER-39-multi-user-auth.md) +
  [OPS-10 PostgreSQL at scale](./stories/OPS-10-postgresql-scale.md)
- v2.3.0 [OPS-11 security hardening](./stories/OPS-11-security-hardening.md)
- v2.4.0 [OPS-12 SaaS billing, inert when off](./stories/OPS-12-saas-billing.md)
- v2.5.0 [USER-40 capacity + automation](./stories/USER-40-capacity-automation.md)
- v2.6.0 [USER-41 Canvas sync](./stories/USER-41-canvas-sync.md)