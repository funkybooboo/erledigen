# Roadmap

The queue, grouped by version. Versions release in numeric order;
the conventions live in [README.md](./README.md).

**Now: v0.17.0 (Routines), continuing at
[USER-23 the Routines modal](./stories/USER-23-routines-modal.md).**

---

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

The week is the working surface (ADR-037): the ribbon retires,
the spread re-flows across every screen, and every zone goes back
to the drawing board around it.

1. [USER-42](stories/USER-42-the-ui-redo.md) -- the redo, mocked first

## v0.20.0: The fresh page

The day closes with grace (ADR-031; ideas 20-22). The one direct
contradiction between the canon and the shipped rollover dissolves.

1. [USER-43](stories/USER-43-the-catch-up-moment.md) -- the catch-up moment
2. [USER-44](stories/USER-44-the-lateness-meter-retires.md) -- the lateness meter retires

## v0.21.0: The rituals

The review arrives as a routine (ADR-032), someday ages, and the
model's two second axes retire (ADR-033, ADR-036).

1. [USER-45](stories/USER-45-the-weekly-review-arrives.md) -- the weekly review arrives
2. [USER-46](stories/USER-46-someday-ages.md) -- someday ages
3. [USER-47](stories/USER-47-someday-lists-are-tags.md) -- someday lists are tags
4. [USER-48](stories/USER-48-subtasks-retire.md) -- subtasks retire
5. [DEV-16](stories/DEV-16-the-dormant-field-leaves.md) -- the dormant field leaves

## v0.22.0: The readings

Stats becomes the mirror (ADR-034; ideas 30, 60-61). Zero new
schema: every reading is a query over work that already lives on
days.

1. [USER-49](stories/USER-49-stats-read-a-life.md) -- stats read a life
2. [USER-50](stories/USER-50-the-days-weight.md) -- the day's weight
3. [USER-51](stories/USER-51-saved-views.md) -- saved views

## v0.23.0: The group and the promises

Sharing is a feed before it is an app (ADR-035), and the promises
of idea 74 become real.

1. [USER-52](stories/USER-52-the-shareable-calendar.md) -- the shareable calendar
2. [USER-53](stories/USER-53-person-and-waiting-tag-kinds.md) -- person and waiting tag-kinds
3. [USER-54](stories/USER-54-the-week-spread.md) -- the week spread
4. [OPS-13](stories/OPS-13-scheduled-self-backup.md) -- the scheduled self-backup
5. [USER-55](stories/USER-55-erase-everything.md) -- erase everything
6. [USER-56](stories/USER-56-the-published-format.md) -- the published format

## v1.0.0: The gate

Every story v0.10.1 through v0.23.0 done; every UX-audit finding
shipped or closed with a recorded decision. [OPS-9 the monitoring
stack](stories/OPS-9-monitoring-stack.md) ships here. Performance:
the spread opens under 100ms and stays smooth on every screen.
Full keyboard operation, WCAG 2.1 AA, import/export across all
formats. Single user, no authentication -- the hosted arc starts
after 1.0.

## v2.x: The hosted-services arc

Post-1.0, the product grows outward: automation beyond the UI,
the pocket, the group, the bridges, and at last a hosted offering
that leaves self-hosting first-class forever (idea 83;
AGPL, ADR-016).

- v2.0.0 **The automation surface** -- [DEV-4 the CLI](stories/DEV-4-cli.md): everything the web does, from the shell; pace-aware planning lives here (ADR-021).
- v2.1.0 **The pocket and the pings** -- [USER-57 the pocket install](stories/USER-57-the-pocket-install.md) (idea 80 completed; the service-worker prerequisite for push) + [USER-38 reminders](stories/USER-38-reminders.md) (its ADR lands first: guard appointments, scarce, opt-in -- idea 79).
- v2.2.0 **The group** -- [USER-39 the group](stories/USER-39-the-group.md) + [OPS-10 PostgreSQL at scale](stories/OPS-10-postgresql-scale.md): auth turns people from tags into entities; shared items, private runways.
- v2.3.0 **The group grows** -- [USER-58 a place in every group](stories/USER-58-a-place-in-every-group.md) (family and team on one instance) + [USER-59 assignment pings](stories/USER-59-assignment-pings.md) (opt-in, scarce, kind -- inheriting the interruptions ADR) + [OPS-11 security hardening](stories/OPS-11-security-hardening.md).
- v2.4.0 **The bridges** -- [USER-41 Canvas sync](stories/USER-41-canvas-sync.md): the school door (idea 85).
- v2.5.0 **The hosted offering** -- [OPS-12 SaaS billing](stories/OPS-12-saas-billing.md), wrapped in the AGPL promise: self-hosted stays first-class forever (ideas 74, 83).
