/**
 * Type-level tests for `pipe()`: checked by `npm run typecheck`
 * (tsconfig.test.json, strict, no implicit any); the runtime assertions are
 * trivial.
 */
import { describe, it, expect, expectTypeOf } from 'vitest';
import { stream, pipe } from '../../src/plugins/core/stream-plugin';
import type { Stream } from '../../src/types';
import {
  map,
  filter,
  debounce,
  scan,
  take,
  switchMap,
  buffer,
  distinctUntilChanged,
  pluck,
  tap,
  skip,
} from '../../src/plugins/optional/operators-plugin';

describe('pipe() types', () => {
  it('returns the source type without operators', () => {
    expectTypeOf(pipe(stream<number>())).toEqualTypeOf<Stream<number>>();
    expect(true).toBe(true);
  });

  it('infers operator callback types and the output type', () => {
    const out = pipe(
      stream<string>(),
      filter((q) => {
        expectTypeOf(q).toEqualTypeOf<string>();
        return q.length > 2;
      }),
      debounce(300),
      map((q) => q.length)
    );
    expectTypeOf(out).toEqualTypeOf<Stream<number>>();
    out.subscribe((n) => expectTypeOf(n).toEqualTypeOf<number>());
  });

  it('types the README "Search with Debounce" chain', () => {
    const results$ = pipe(
      stream<string>(),
      filter((q) => q.length >= 2),
      debounce(300),
      switchMap(async (q) => {
        expectTypeOf(q).toEqualTypeOf<string>();
        return Promise.resolve({ query: q, hits: [q] });
      })
    );
    expectTypeOf(results$).toEqualTypeOf<Stream<{ query: string; hits: string[] }>>();
  });

  it('chains nine operators', () => {
    const out = pipe(
      stream<{ id: number; tags: string[] }>(),
      pluck('tags'),
      map((tags) => tags.length),
      filter((n) => n > 0),
      scan((total: number, n) => total + n, 0),
      distinctUntilChanged(),
      skip(1),
      take(10),
      buffer(2),
      tap((batch) => expectTypeOf(batch).toEqualTypeOf<number[]>())
    );
    expectTypeOf(out).toEqualTypeOf<Stream<number[]>>();
  });

  it('keeps the explicitly typed variadic form', () => {
    const out = pipe<number, string>(
      stream<number>(),
      map((n: number) => n + 1),
      map((n: number) => n * 2),
      map((n: number) => String(n)),
      filter((s: string) => s !== ''),
      take(5),
      skip(0),
      tap(() => undefined),
      debounce(1),
      distinctUntilChanged(),
      take(1)
    );
    expectTypeOf(out).toEqualTypeOf<Stream<string>>();
  });

  it('does not invent a type for a chain whose operators do not fit', () => {
    // map expects strings but receives numbers: the typed overloads do not
    // apply, and without explicit types the result is Stream<unknown>.
    const out = pipe(
      stream<number>(),
      map((s: string) => s.length)
    );
    expectTypeOf(out).toEqualTypeOf<Stream<unknown>>();
  });
});
