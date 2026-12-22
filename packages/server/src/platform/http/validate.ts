/**
 * Validation utilities using Zod
 *
 * Provides consistent request body and query param parsing
 * that throws ValidationError on failure.
 */

import { ValidationError } from '@erledigen/shared';
import type { ZodSchema, z } from 'zod';

/** `Expected` is covered by the schema's output: every field the
 *  shared type declares survives parsing (the stripping-bug class
 *  the old parity suite existed to catch). Not equal -- zod's output
 *  carries `| undefined` on optional keys, which
 *  exactOptionalPropertyTypes rejects; parseBodyAs bridges exactly
 *  that difference, once, centrally. */
export type Covers<Schema extends z.ZodType, Expected> =
    Expected extends z.output<Schema> ? Schema : never;

/**
 * Parse and validate a request body, returning the parsed value as
 * `TExpected`.
 *
 * The single undefined-bridge (see Covers): call sites pass the shared
 * input type as the annotation, the schema as the argument, and this
 * compiles only while the schema covers every shared field -- a
 * forgotten field fails the build at the call site, the class of bug
 * that once stripped `timeFormat` from every preferences PATCH. The
 * internal cast is safe by that proof and touches only the optional
 * keys' `| undefined`.
 */
export function parseBodyAs<TExpected, S extends z.ZodType>(
    schema: Covers<S, TExpected>,
    raw: unknown,
): TExpected {
    return parseBody(schema as S, raw) as TExpected;
}

/**
 * Parse and validate a request body against a Zod schema.
 * Throws ValidationError with field-level details on failure.
 *
 * Returns the schema's own output type. For the shared input types
 * use parseBodyAs -- it carries the compile-time coverage proof and
 * the single undefined-bridge. parseBody stays for schemas without
 * a shared twin (query params, wire helpers).
 */
export function parseBody<T>(schema: ZodSchema<T>, raw: unknown): T {
    const result = schema.safeParse(raw);
    if (!result.success) {
        const fieldErrors = result.error.flatten().fieldErrors;
        const message = result.error.issues
            .map(i => `${i.path.join('.') || 'root'}: ${i.message}`)
            .join('; ');
        throw new ValidationError(message, { fields: fieldErrors });
    }
    return result.data;
}

/**
 * Parse and validate query parameters from a URL string against a Zod schema.
 * Throws ValidationError with field-level details on failure.
 */
export function parseQuery<T>(schema: ZodSchema<T>, url: string): T {
    const searchParams = Object.fromEntries(new URL(url, 'http://localhost').searchParams);
    return parseBody(schema, searchParams);
}
