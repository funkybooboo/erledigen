# ADR-029: Every Domain Has a Service

Date: 2026-12-22

Status: Accepted

## Context

The server's layering varied per domain: four had services
(tasks, routines, tags, holidays-for-import), five did not -- their
routes talked straight to repositories. Even the task domain
mixed the two idioms, bypassing its own service for GET-by-id,
restore, and delete. Registration signatures varied with the
mood: six positional parameters for the task routes, a deps
object for health, two separate functions for someday. Wiring was
born in four places: the container, the bootstrap, component
constructors (client), and module-level singletons.

Two uniform rules were considered:

- (a) routes own simple CRUD directly; services exist only where
  logic is real (the pre-DEV-13 doctrine, stated in
  architecture.md).
- (b) every domain has a service and routes never touch
  repositories.

## Decision

Every domain has a service, and routes never touch repositories.
The service is the route layer's only partner: parse, call the
service, publish the event. Some services are thin by design
(day notes, projects, Someday tabs/lists, preferences) -- that
thinness is the accepted price of one rule. All route
registrations take one shape: `registerXRoutes(server, deps)` --
a deps object, never a positional list. All wiring is born in the
container; the bootstrap orchestrates and constructs nothing.

## Rationale

The pre-DEV-13 doctrine optimized against pass-through
indirection and lost more to inconsistency: two idioms per repo
meant every new domain chose fresh, bypasses crept into even the
served domains (the task routes' restore/delete), and
cross-domain orchestration leaked into the HTTP layer (the
habit-stats refresh). One rule makes the next domain mechanical
-- service, routes with a deps object, container getter, one
registration line -- and gives domain logic exactly one home to
grow in.

## Consequences

- New domain logic lands in the service, never in a route file.
- A thin service may gain behavior without touching the routes;
  a route may never gain behavior at all.
- Platform status routes (health, metrics) keep their
  `ServerStatusDeps` shape -- they read repositories for
  introspection, not domain operations; the rule is about the
  domain route files.
- The deps-object signature is the only supported registration
  form; a positional list fails review.
