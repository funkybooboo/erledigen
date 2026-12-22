# ADR-030: Every edge validates

Date: 2026-12-23
Status: accepted

## Context

The app has four inbound data edges. ADR-028 proved one of them:
HTTP requests are parsed by zod schemas that compile-time-prove
their relation to the shared types, so a malformed request dies
at the door with a 400. The other three edges still trust their
input with casts:

- **The WS wire (client)**: `JSON.parse(event.data) as
  WsServerMessage` -- every store handler receives an unvalidated
  object; a malformed broadcast fails soft at best (a swallowed
  TypeError) and poisons a store at worst.
- **The DB row edge (server)**: the sqlite preferences repository
  casts nine enum strings (`row.theme as UserPreferences['theme']`)
  and parses JSON columns wholesale (`parseJsonColumn<T>` trusts
  any parseable JSON). A manually edited or older-schema row
  restores junk into the app silently.
- **Importer files (shared/server)**: the restore importer's
  preferences collections are presence-checked, not member-checked
  (`arr('tagKinds') as UserPreferences['tagKinds']` restores
  `[1, "banana"]`); the CSV mapping param casts unvalidated field
  names; the Things importer is presence-then-cast.

Casts are the same lie everywhere: the types say "validated", the
code says "hoped".

## Decision

Every inbound edge validates before the type system is allowed
to speak. Depth is tiered by what the edge can actually produce:

1. **The shared types' own homes own their guards.** The union
   guards live beside the types they guard
   (`types/user-preferences.ts`, `types/websocket.ts`), not in a
   validators drawer and not private to one consumer. A
   `sanitizeUserPreferences` converts any unknown into a
   well-formed `UserPreferences`, falling back to shipped
   defaults per field -- the same contract `normalizeActiveFilters`
   already had for the filter subset.
2. **DB rows sanitize on read.** Junk enum strings and junk JSON
   columns read back as defaults, never as lies. Poisoned-row
   contract tests prove it for both repository variants.
3. **The WS wire validates the envelope strictly** (known event
   type, record payload, optional string origin) plus per-event
   payload invariants (the id-like strings every handler needs).
   Full entity validation of every payload is deliberately
   rejected: it would hand-duplicate the server's OpenAPI schemas
   into shared -- a drift risk bigger than the edge it guards.
   The server publishes from validated domain objects; the guard
   exists for corruption in transit, not for a hostile sender.
4. **Importer files validate member-by-member.** Presence is not
   validation: collections check their members, unions check
   against the shared guards, and unknown CSV mapping fields are
   rejected rather than cast into the mapping.

## Consequences

- One more thing each edge author must remember: the guard is
  not optional. The rulebook row and the watched-fire selftest
  probe carry it (the DEV-13 pattern: an enforcer never watched
  fire is a guess).
- The restore importer and the sqlite repository share guards
  instead of drifting separately -- the DEV-13 lesson (shapes
  defined twice drift apart) applied to validation instead of
  structure.
- Snapshots and DB files written by older versions keep loading:
  sanitize-with-defaults is backwards compatible by construction,
  the same property the restore importer's scalar guards already
  bought for fields newer than a snapshot.
- The client gains zero new dependencies (guards are plain
  TypeScript in shared; zod stays server-side per ADR-028).
