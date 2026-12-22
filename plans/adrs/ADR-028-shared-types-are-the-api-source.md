# ADR-028: Shared Types Are the API Source

Date: 2026-12-22

Status: Accepted

## Context

Every API shape existed twice: a hand-written type in
`@erledigen/shared` (the contract both sides import) and a zod
schema in the server's `openapi/schemas/` (validation + the
OpenAPI document), bridged at every mutation route by a cast --
`parseBody(Schema, raw) as CreateTaskInput`. The cast compiled as
long as the shapes overlapped, so a schema that forgot a field
silently stripped it from every request. That is not hypothetical:
`timeFormat`/`timezone` were stripped from every preferences PATCH
until `input-parity.test.ts` existed to catch it -- a test whose
whole job was holding two definitions together.

Three options were considered:

- (a) zod becomes the source: move schemas into shared, derive
  the types via `z.infer`. One definition, but zod enters the
  client's dependency graph for zero added safety, and the input
  types are deliberately WIDER than the public schemas
  (`CreateTaskInput` carries the server-managed stamp fields the
  public schema must never accept), which would force base/pick
  schema layering to express the split.
- (b) shared types stay the source; the schemas must PROVE their
  relation at compile time, and the single undefined-bridge moves
  to one place.
- (c) status quo: keep the casts and the parity suite.

## Decision

The shared types are the single source of truth for the API's
shapes. Every zod schema proves its relation to them at compile
time (`openapi/schemas/schema-parity.ts`): entity schemas assert
exact output identity (`SchemaEquals`); public input schemas
assert that every shared field survives parsing (`SchemaCovers`
-- the deliberate-subset direction, since public schemas
intentionally exclude server-managed fields). Route handlers
call `parseBodyAs` (platform/http/validate.ts), which carries the
coverage proof at every call site and performs the one remaining
bridge -- zod's `| undefined` on optional keys under
`exactOptionalPropertyTypes` -- once, centrally, instead of once
per route.

`input-parity.test.ts` is retired: the compiler now does its job.
`route-parity.test.ts` stays -- registration vs documentation is
a different axis with no single source to collapse onto.

## Rationale

Option (b) keeps the dependency direction clean (zod stays
server-only, the client bundles nothing new), respects the
deliberate internal/public input split, and turns the drift class
from "caught by a test you must remember to extend" into "caught
by the compiler at the exact line." The proofs earned their keep
on first compile: three real documentation drifts surfaced (Task
missing `deletedAt`, the export snapshot and import result
missing `dayNotes`) and were fixed in the schemas.

## Consequences

- Adding an API field: extend the shared type, then the schema --
  the build fails until both sides agree. No parity sample to
  update, no suite to extend.
- The entity schemas may not use zod features that change output
  types (transforms with different output types) without breaking
  identity -- which is the point.
- `parseBody` remains for schemas without a shared twin (query
  params, wire helpers); new shared-twin schemas must go through
  `parseBodyAs`.
- The OpenAPI document now provably matches the shared types;
  under-reporting a field is a compile error, not a docs bug.
