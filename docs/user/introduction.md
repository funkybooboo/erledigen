# Introduction

Erledigen is a self-hosted task manager: a scrolling day list plus
a Someday panel for undated work. Recurring tasks generate their
own instances into the day list; tasks stay exactly where you put
them. It is self-hosted -- your tasks live in your own database,
on your own machine, with no accounts, no analytics, and no
telemetry.

The interface is inspired by
[TeuxDeux](https://teuxdeux.com): one continuously scrolling list
of days.

In practice:

*   The **daily list** is where work happens. Days stack and load as you
    scroll; you add and edit inline, and a month minimap on the left keeps
    you oriented.
*   The **Someday panel** holds undated work in lists you name;
    dragging a task onto a day schedules it.
*   **Habits** are written once ("water plants every friday at 9am") and
    generate their instances into the daily list on their own schedule.
*   **Notes** live on every day and every task, rendered as live
    markdown while you write.
*   **Tags** are the whole organizational system: priorities, projects,
    and anything else you make up. One filter covers all of it.

Everything syncs live across every open window over WebSocket, and a full
JSON backup of all your data can be exported and restored anywhere.

No analytics, no telemetry, no tracking -- in any deployment
mode. [The full policy](./privacy.md).

Read on:

*   [Design](./design.md) -- the product, its data model, and how the
    pieces fit together
*   [Notes](./notes.md) -- day notes, task notes, and markdown everywhere
*   [Export](./export.md) / [Import](./import.md) -- your data, in and out
*   [Privacy](./privacy.md) -- the no-tracking commitment, stated plainly