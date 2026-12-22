/**
 * Compile-time schema/type parity (DEV-13, ADR-028).
 *
 * The shared input and entity types are the single source of truth
 * for the API's shapes; the zod schemas in this directory re-declare
 * them for validation and OpenAPI generation. These two assertion
 * types make that re-declaration prove itself at compile time, so
 * drift is impossible instead of merely tested for:
 *
 * - `SchemaEquals` -- the schema's output IS the shared type, both
 *   directions. Used for the entity schemas (Task, Project, ...):
 *   a field added, renamed, or retyped on either side fails the
 *   build. This is what retired input-parity.test.ts -- its whole
 *   job was catching this drift after it had shipped real bugs
 *   (timeFormat/timezone stripped from preferences PATCHes until the
 *   suite existed).
 *
 * - `SchemaCovers` -- the shared input type is assignable TO the
 *   schema's output. Used for the public input schemas, which are
 *   deliberately narrower than the internal input types (the public
 *   CreateTaskSchema must not accept the server-managed stamp
 *   fields, so the relation is subset, not identity). It still
 *   catches the stripping bug class: a shared field the schema
 *   forgot makes the assignment fail. The reverse difference --
 *   zod's `| undefined` on optional keys vs the types' clean
 *   optionals under exactOptionalPropertyTypes -- is zod's own
 *   idiom and is bridged once, in parseBody.
 */

import type { z } from 'zod';

/** Exact mutual type equality. */
export type Equals<A, B> =
    (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : never;

/** The schema's output is exactly `Expected`. */
export type SchemaEquals<Schema extends z.ZodType, Expected> = Equals<z.output<Schema>, Expected>;

/** `Expected` is assignable to the schema's output: the schema
 *  covers every field the shared type declares (subset relation,
 *  the public-input direction). */
export type SchemaCovers<Schema extends z.ZodType, Expected> =
    Expected extends z.output<Schema> ? true : never;
