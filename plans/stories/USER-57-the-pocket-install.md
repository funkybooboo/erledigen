# USER-57: The pocket install

As an app user, I want erledigen installable on my phone -- an
app-like shell that opens from my home screen -- so that the
system is where I am (idea 80) and capture never waits for a desk.

**Status**: planned
**Version**: v2.1.0

## Acceptance criteria

- [ ] Given a phone browser, when I visit the instance, then I can
      install the app to my home screen (manifest + service
      worker) and it opens full-screen, app-like, instantly.
- [ ] Given an unreachable server (the LAN down, the machine
      off), when I open the installed app, then the shell says so
      plainly and kindly -- no blank page, no cached lie about my
      data (idea 58: the truth is the server's).
- [ ] Given the redo's responsive spread (ADR-037), when installed,
      then the day list, capture, and crossing off all work
      one-handed.

## Notes

Idea 80's completion. Also the service-worker prerequisite Web
Push needs, which is why this version pairs with reminders
(USER-38). Offline capture-and-sync is deliberately NOT claimed:
the truth is the server's, and pretending otherwise would betray
idea 58 -- the shell stays honest about what it cannot reach.
Leanings for build: cache strategy, update behavior.

Cross-cutting: the service worker caches only first-party assets;
the unreachable state is a designed, tested surface, not an error
page.
