# Roadmap

The queue, grouped by version. Versions release in numeric order;
the conventions live in [README.md](./README.md).

**Now: v0.17.0 (Routines), entering at
[USER-20 the rename](./stories/USER-20-routines-rename.md).**

---

## v0.14.0: Calendar time grid -- deferred

An hour grid fights the identity (ADR-014). Time-awareness ships
where the user lives instead; revisit only if lived experience
demands minute-precision after v0.17.0.

## v0.17.0: Routines

1. [USER-20](stories/USER-20-routines-rename.md) -- one word for every repeat
2. [USER-21](stories/USER-21-schedule-grammar.md) -- the schedule grammar
3. [USER-22](stories/USER-22-nl-control-blend.md) -- words and controls agree
4. [USER-23](stories/USER-23-routines-modal.md) -- the Routines modal
5. [USER-24](stories/USER-24-reshape-the-future.md) -- edits reshape the future, never the past
6. [USER-25](stories/USER-25-routine-rows.md) -- routine rows read as routine rows
7. [USER-26](stories/USER-26-arrival-ordering.md) -- arrivals placed once, my order sovereign
8. [USER-27](stories/USER-27-in-day-sections.md) -- sections are heading tasks

## v0.18.0: Gold-standard polish

1. [USER-28](stories/USER-28-completed-rows.md) -- completion strikes the full title
2. [USER-29](stories/USER-29-drag-the-task.md) -- drag the task, not a grip
3. [USER-30](stories/USER-30-filter-by-title.md) -- filter by title text
4. [USER-31](stories/USER-31-calendar-density.md) -- the calendar shows the month's density
5. [USER-32](stories/USER-32-stats-rename.md) -- Summary becomes Stats
6. [USER-33](stories/USER-33-docs-link.md) -- the user docs, linked in the app
7. [USER-34](stories/USER-34-no-store-counter.md) -- the bottom-right counter goes
8. [USER-35](stories/USER-35-print-the-week.md) -- print the week
9. [USER-36](stories/USER-36-notification-modal.md) -- the notification modal
10. [USER-37](stories/USER-37-calendar-book-polish.md) -- the calendar-book polish (the / palette leaves)
11. [DEV-10](stories/DEV-10-the-model-drops-its-dead-field.md) -- the model drops its dead state field

## v0.19.0: The UI redo

1. [USER-42](stories/USER-42-the-ui-redo.md) -- the redo, mocked first

## v1.0.0: The gate

Every story v0.10.1 through v0.18.0 done; every UX-audit finding
shipped or closed with a recorded decision. [OPS-9 the monitoring
stack](stories/OPS-9-monitoring-stack.md) ships here. Performance:
the day list loads under 100ms; lazy loading keeps scroll smooth.
Full keyboard operation, WCAG 2.1 AA, import/export across all
formats. Single user, no authentication -- the hosted arc starts
after 1.0.

## v2.x: The hosted-services arc

- v2.0.0 [DEV-4 the CLI](stories/DEV-4-cli.md) -- the automation surface
- v2.1.0 [USER-38 reminders](stories/USER-38-reminders.md)
- v2.2.0 [USER-39 multi-user auth](stories/USER-39-multi-user-auth.md) + [OPS-10 PostgreSQL at scale](stories/OPS-10-postgresql-scale.md)
- v2.3.0 [OPS-11 security hardening](stories/OPS-11-security-hardening.md)
- v2.4.0 [OPS-12 SaaS billing](stories/OPS-12-saas-billing.md)
- v2.5.0 [USER-40 capacity automation](stories/USER-40-capacity-automation.md)
- v2.6.0 [USER-41 canvas sync](stories/USER-41-canvas-sync.md)
