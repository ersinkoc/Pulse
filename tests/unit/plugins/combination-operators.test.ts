import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { stream } from '../../../src/plugins/core/stream-plugin';
import type { Stream } from '../../../src/types';
import {
  withLatestFrom,
  zip,
  race,
  concat,
  forkJoin,
  merge,
  combineLatest,
  switchMap,
  mergeMap,
  concatMap,
  exhaustMap,
} from '../../../src/plugins/optional/operators-plugin';

const observerCount = (s: Stream<unknown>): number =>
  (s as unknown as { observers: Set<unknown> }).observers.size;

function record<T>(s: Stream<T>) {
  const log: { values: T[]; errors: string[]; completed: boolean } = {
    values: [],
    errors: [],
    completed: false,
  };
  const unsubscribe = s.subscribe({
    next: (v) => log.values.push(v),
    error: (e) => log.errors.push(e.message),
    complete: () => (log.completed = true),
  });
  return { log, unsubscribe };
}

describe('combination operators', () => {
  it('are exported from @oxog/pulse/operators with merge and combineLatest', () => {
    for (const fn of [withLatestFrom, zip, race, concat, forkJoin, merge, combineLatest]) {
      expect(typeof fn).toBe('function');
    }
  });

  describe('withLatestFrom', () => {
    it('pairs source values with the latest values of the others', () => {
      const source = stream<string>();
      const a = stream<number>();
      const b = stream<boolean>();
      const out = source.pipe(withLatestFrom<string, [number, boolean]>(a, b));
      expect(observerCount(a)).toBe(0);
      const { log } = record(out);
      source.next('dropped'); // others have no value yet
      a.next(1);
      b.next(true);
      a.next(2);
      source.next('x');
      a.complete(); // others completing does not complete the output
      source.next('y');
      source.complete();
      expect(log.values).toEqual([
        ['x', 2, true],
        ['y', 2, true],
      ]);
      expect(log.completed).toBe(true);
      expect(observerCount(source) + observerCount(b)).toBe(0);
    });

    it('forwards an error from another stream and stops', () => {
      const source = stream<number>();
      const other = stream<number>();
      const { log } = record(source.pipe(withLatestFrom<number, [number]>(other)));
      other.next(1);
      other.error(new Error('other failed'));
      source.next(1);
      expect(log.errors).toEqual(['other failed']);
      expect(log.values).toEqual([]);
      expect(observerCount(source)).toBe(0);
    });

    it('releases its streams on unsubscribe', () => {
      const source = stream<number>();
      const other = stream<number>();
      const { unsubscribe } = record(source.pipe(withLatestFrom<number, [number]>(other)));
      expect(observerCount(source) + observerCount(other)).toBe(2);
      unsubscribe();
      expect(observerCount(source) + observerCount(other)).toBe(0);
    });
  });

  describe('zip', () => {
    it('pairs values by index and completes when a completed stream is drained', () => {
      const a = stream<number>();
      const b = stream<string>();
      const { log } = record(zip<[number, string]>(a, b));
      a.next(1);
      a.next(2);
      a.next(3);
      b.next('x');
      a.complete();
      expect(log.completed).toBe(false); // a still has buffered values
      b.next('y');
      b.next('z');
      expect(log.values).toEqual([
        [1, 'x'],
        [2, 'y'],
        [3, 'z'],
      ]);
      expect(log.completed).toBe(true);
      expect(observerCount(b)).toBe(0);
    });

    it('completes when an empty stream completes, and at once without streams', () => {
      const a = stream<number>();
      const b = stream<number>();
      const { log } = record(zip<[number, number]>(a, b));
      b.complete();
      expect(log.completed).toBe(true);
      expect(observerCount(a)).toBe(0);
      expect(record(zip()).log.completed).toBe(true);
    });

    it('forwards errors and stops', () => {
      const a = stream<number>();
      const b = stream<number>();
      const { log } = record(zip<[number, number]>(a, b));
      a.error(new Error('zip failed'));
      expect(log.errors).toEqual(['zip failed']);
      expect(observerCount(a) + observerCount(b)).toBe(0);
    });

    it('stops subscribing when a stream fails while subscribing', () => {
      const failed = stream<number>();
      failed.error(new Error('stored'));
      const later = stream<number>();
      const { log } = record(zip<[number, number]>(failed, later));
      expect(log.errors).toEqual(['stored']);
      expect(observerCount(later)).toBe(0);
    });
  });

  describe('race', () => {
    it('mirrors the first stream to emit and drops the others', () => {
      const slow = stream<number>();
      const fast = stream<number>();
      const { log } = record(race(slow, fast));
      fast.next(1);
      expect(observerCount(slow)).toBe(0);
      slow.next(99);
      fast.next(2);
      fast.complete();
      expect(log.values).toEqual([1, 2]);
      expect(log.completed).toBe(true);
    });

    it('lets an error or completion win the race', () => {
      const a = stream<number>();
      const b = stream<number>();
      const errored = record(race(a, b)).log;
      b.error(new Error('b failed'));
      a.next(1);
      expect(errored.errors).toEqual(['b failed']);
      expect(errored.values).toEqual([]);

      const c = stream<number>();
      const d = stream<number>();
      const completed = record(race(c, d)).log;
      c.complete();
      d.next(1);
      expect(completed.completed).toBe(true);
      expect(completed.values).toEqual([]);
    });

    it('picks a stream that emits while subscribing without subscribing the rest', () => {
      const replaying = stream<number>({ bufferSize: 1 });
      replaying.next(7);
      const other = stream<number>();
      const { log } = record(race(replaying, other));
      expect(log.values).toEqual([7]);
      expect(observerCount(other)).toBe(0);
    });

    it('never emits without streams and releases on unsubscribe', () => {
      expect(record(race()).log).toEqual({ values: [], errors: [], completed: false });
      const a = stream<number>();
      const { unsubscribe } = record(race(a));
      unsubscribe();
      expect(observerCount(a)).toBe(0);
    });
  });

  describe('concat', () => {
    it('subscribes to each stream after the previous one completes', () => {
      const a = stream<number>();
      const b = stream<number>();
      const { log } = record(concat(a, b));
      expect(observerCount(b)).toBe(0);
      b.next(0); // hot: not its turn yet
      a.next(1);
      a.complete();
      expect(observerCount(b)).toBe(1);
      b.next(2);
      b.complete();
      expect(log.values).toEqual([1, 2]);
      expect(log.completed).toBe(true);
    });

    it('skips streams that are already complete and completes without streams', () => {
      const done = stream<number>({ bufferSize: 1 });
      done.next(1);
      done.complete();
      const live = stream<number>();
      const { log } = record(concat(done, done, live));
      expect(log.values).toEqual([1, 1]);
      expect(observerCount(live)).toBe(1);
      live.complete();
      expect(log.completed).toBe(true);
      expect(record(concat()).log.completed).toBe(true);
    });

    it('forwards an error and does not continue', () => {
      const a = stream<number>();
      const b = stream<number>();
      const { log } = record(concat(a, b));
      a.error(new Error('concat failed'));
      a.complete();
      expect(log.errors).toEqual(['concat failed']);
      expect(observerCount(b)).toBe(0);

      const stored = stream<number>();
      stored.error(new Error('stored'));
      const next = stream<number>();
      expect(record(concat(stored, next)).log.errors).toEqual(['stored']);
      expect(observerCount(next)).toBe(0);
    });

    it('releases the current stream on unsubscribe', () => {
      const a = stream<number>();
      const { unsubscribe } = record(concat(a));
      unsubscribe();
      expect(observerCount(a)).toBe(0);
    });
  });

  describe('forkJoin', () => {
    it('emits the last values once every stream has completed', () => {
      const a = stream<number>();
      const b = stream<string>();
      const { log } = record(forkJoin<[number, string]>(a, b));
      a.next(1);
      a.next(2);
      a.complete();
      b.next('x');
      expect(log.values).toEqual([]);
      b.complete();
      expect(log.values).toEqual([[2, 'x']]);
      expect(log.completed).toBe(true);
    });

    it('completes without a value when a stream completes empty', () => {
      const a = stream<number>();
      const b = stream<number>();
      const { log } = record(forkJoin<[number, number]>(a, b));
      a.complete();
      expect(log).toEqual({ values: [], errors: [], completed: true });
      expect(observerCount(b)).toBe(0);
      expect(record(forkJoin()).log.completed).toBe(true);
    });

    it('forwards errors, also from a stream that already failed', () => {
      const a = stream<number>();
      const b = stream<number>();
      const { log } = record(forkJoin<[number, number]>(a, b));
      b.error(new Error('fork failed'));
      expect(log.errors).toEqual(['fork failed']);
      expect(observerCount(a)).toBe(0);

      const stored = stream<number>();
      stored.error(new Error('stored'));
      const other = stream<number>();
      expect(record(forkJoin<[number, number]>(stored, other)).log.errors).toEqual(['stored']);
      expect(observerCount(other)).toBe(0);
    });

    it('handles streams that complete while subscribing', () => {
      const a = stream<number>({ bufferSize: 1 });
      a.next(1);
      a.complete();
      const empty = stream<number>();
      empty.complete();
      expect(record(forkJoin<[number]>(a)).log.values).toEqual([[1]]);
      expect(record(forkJoin<[number, number]>(empty, a)).log).toEqual({
        values: [],
        errors: [],
        completed: true,
      });
    });
  });
});

describe('higher-order operators with promises', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('switchMap emits the result of the latest promise only', async () => {
    const source = stream<number>();
    const pending: Array<(value: string) => void> = [];
    const { log } = record(
      source.pipe(
        switchMap(
          (n: number) => new Promise<string>((resolve) => pending.push((v) => resolve(`${n}${v}`)))
        )
      )
    );
    source.next(1);
    source.next(2);
    pending[1]?.('b');
    pending[0]?.('a'); // stale
    await vi.runAllTimersAsync();
    expect(log.values).toEqual(['2b']);
    source.complete();
    expect(log.completed).toBe(true);
  });

  it('mergeMap, concatMap and exhaustMap accept promises', async () => {
    for (const op of [mergeMap, concatMap, exhaustMap]) {
      const source = stream<number>();
      const { log } = record(source.pipe(op((n: number) => Promise.resolve(n * 10))));
      source.next(1);
      await vi.runAllTimersAsync();
      source.complete();
      expect(log.values).toEqual([10]);
      expect(log.completed).toBe(true);
    }
  });

  it('turns a rejected promise into an error', async () => {
    const source = stream<number>();
    const { log } = record(
      source.pipe(
        mergeMap((n: number) =>
          // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a non-Error rejection must be wrapped
          n === 1 ? Promise.reject(new Error('rejected')) : Promise.reject('plain')
        )
      )
    );
    source.next(1);
    source.next(2);
    await vi.runAllTimersAsync();
    expect(log.errors).toEqual(['rejected', 'plain']);
  });
});
