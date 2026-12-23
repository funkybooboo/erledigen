# DEV-4: The CLI

As a developer (or terminal-first user), I want a full CLI in
packages/cli that talks to the server over HTTP, so that tasks are
manageable from the shell and scripts.

**Status**: planned
**Version**: v2.0.0

## Acceptance criteria
- [ ] erledigen add / list / complete / delete / someday ... with the
      same natural-language parsing as the app
- [ ] Interactive TUI mode when run bare (mirrors the web shortcut
      table)
- [ ] --format json|plain|csv for scripting
- [ ] Full parity: everything the web UI does

## Notes

No AI in the UI (ADR-014 + ADR-021) -- the CLI is the
sanctioned automation surface.

Pace-aware planning is the automation surface's honest kernel
(2026-12-23): a plan command that reads the day-weight readings
(v0.22.0) and proposes a week, terminal-only. The old capacity
story (USER-40) died with the debt framing it carried.