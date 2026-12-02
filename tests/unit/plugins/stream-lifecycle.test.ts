import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { stream, pipe, merge, combineLatest } from '../../../src/plugins/core/stream-plugin';
import type { Operator, Stream } from '../../../src/types';
import * as ops from '../../../src/plugins/optional/operators-plugin';

// Regressions for stream lifecycle fixed after 1.2.0: operators subscribe to
// their sources only while they have subscribers, and release them (and their
// timers) when the last subscriber leaves.

const observerCount = (s: Stream<unknown>): number =>
  (s as unknown as { observers: Set<unknown> }).observers.size;

describe('stream lifecycle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('lazy subscription and release', () => {
    const notifier = stream<unknown>();
    const inner = stream<number>();
    const cases: Array<[string, () => Operator<number, unknown>, Stream<unknown>[]]> = [
      ['map', () => ops.map((x: number) => x), []],
      ['mapTo', () => ops.mapTo(1), []],
      ['scan', () => ops.scan((a: number, x: number) => a + x, 0), []],
      ['reduce', () => ops.reduce((a: number, x: number) => a + x, 0), []],
      ['buffer', () => ops.buffer(2), []],
      ['pluck', () => ops.pluck('toFixed' as never), []],
      ['filter', () => ops.filter(() => true), []],
      ['take', () => ops.take(5), []],
      ['skip', () => ops.skip(1), []],
      ['takeWhile', () => ops.takeWhile(() => true), []],
      ['skipWhile', () => ops.skipWhile(() => false), []],
      ['takeUntil', () => ops.takeUntil(notifier), [notifier]],
      ['skipUntil', () => ops.skipUntil(notifier), [notifier]],
      ['distinct', () => ops.distinct(), []],
      ['distinctUntilChanged', () => ops.distinctUntilChanged(), []],
      ['debounce', () => ops.debounce(10), []],
      ['throttle', () => ops.throttle(10, { trailing: true }), []],
      ['delay', () => ops.delay(10), []],
      ['timeout', () => ops.timeout(10), []],
      ['sample', () => ops.sample(notifier), [notifier]],
      ['switchMap', () => ops.switchMap(() => inner), [inner]],
      ['mergeMap', () => ops.mergeMap(() => inner), [inner]],
      ['concatMap', () => ops.concatMap(() => inner), [inner]],
      ['exhaustMap', () => ops.exhaustMap(() => inner), [inner]],
      ['catchError', () => ops.catchError(() => inner), []],
      ['retry', () => ops.retry(1), []],
      ['retryWhen', () => ops.retryWhen((errors) => errors), []],
      ['tap', () => ops.tap(() => undefined), []],
      ['finalize', () => ops.finalize(() => undefined), []],
      ['defaultIfEmpty', () => ops.defaultIfEmpty(0), []],
      ['every', () => ops.every(() => true), []],
      ['some', () => ops.some(() => false), []],
      ['count', () => ops.count(), []],
      ['find', () => ops.find(() => false), []],
      ['isEmpty', () => ops.isEmpty(), []],
    ];

    it.each(cases)('%s', (_name, create, others) => {
      const source = stream<number>();
      const output = source.pipe(create());
      expect(observerCount(source)).toBe(0);
      for (const other of others) expect(observerCount(other)).toBe(0);

      const unsubscribe = output.subscribe(() => undefined);
      expect(observerCount(source)).toBe(1);
      source.next(1);
      if (others.includes(notifier)) notifier.next(undefined);

      unsubscribe();
      expect(observerCount(source)).toBe(0);
      for (const other of others) expect(observerCount(other)).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('activates a chain only on subscribe and releases it on unsubscribe', () => {
      const source = stream<number>();
      const out = pipe<number, number>(
        source,
        ops.map((x: number) => x * 2),
        ops.filter((x: number) => x > 2)
      );
      const values: number[] = [];
      expect(observerCount(source)).toBe(0);
      const unsubscribe = out.subscribe((v) => values.push(v));
      source.next(1);
      source.next(2);
      expect(values).toEqual([4]);
      unsubscribe();
      expect(observerCount(source)).toBe(0);
      // a new subscriber reconnects
      const again: number[] = [];
      const unsubscribeAgain = out.subscribe((v) => again.push(v));
      source.next(3);
      expect(again).toEqual([6]);
      unsubscribeAgain();
      expect(observerCount(source)).toBe(0);
    });

    it('keeps the source while other subscribers remain', () => {
      const source = stream<number>();
      const out = source.pipe(ops.map((x: number) => x));
      const a = out.subscribe(() => undefined);
      const b = out.subscribe(() => undefined);
      expect(observerCount(source)).toBe(1);
      a();
      expect(observerCount(source)).toBe(1);
      b();
      expect(observerCount(source)).toBe(0);
    });

    it('releases the source when the output completes or is disposed', () => {
      const source = stream<number>();
      const taken = source.pipe(ops.take(1));
      taken.subscribe(() => undefined);
      source.next(1);
      expect(observerCount(source)).toBe(0);

      const out = source.pipe(ops.debounce(10));
      out.subscribe(() => undefined);
      source.next(1);
      out.dispose();
      expect(observerCount(source)).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('releases merge and combineLatest sources', () => {
      const a = stream<number>();
      const b = stream<number>();
      const unsubscribeMerge = merge(a, b).subscribe(() => undefined);
      const unsubscribeCombined = combineLatest(a, b).subscribe(() => undefined);
      expect(observerCount(a)).toBe(2);
      unsubscribeMerge();
      unsubscribeCombined();
      expect(observerCount(a)).toBe(0);
      expect(observerCount(b)).toBe(0);
    });
  });

  describe('throttle', () => {
    function run(options: { leading?: boolean; trailing?: boolean }): number[] {
      const s = stream<number>();
      const out: number[] = [];
      s.pipe(ops.throttle<number>(100, options)).subscribe((v) => out.push(v));
      s.next(1);
      vi.advanceTimersByTime(10);
      s.next(2);
      vi.advanceTimersByTime(10);
      s.next(3);
      vi.advanceTimersByTime(200);
      s.next(4);
      vi.advanceTimersByTime(200);
      return out;
    }

    it('emits trailing values with leading: false', () => {
      expect(run({ leading: false, trailing: true })).toEqual([3, 4]);
    });

    it('emits leading and trailing values with both enabled', () => {
      expect(run({ leading: true, trailing: true })).toEqual([1, 3, 4]);
    });

    it('emits leading values only by default', () => {
      expect(run({})).toEqual([1, 4]);
    });
  });

  describe('merge', () => {
    it('completes once every source has completed', () => {
      const a = stream<number>();
      const b = stream<number>();
      let completed = false;
      merge(a, b).subscribe({ complete: () => (completed = true) });
      a.complete();
      expect(completed).toBe(false);
      b.complete();
      expect(completed).toBe(true);
    });

    it('completes at once without sources or with completed sources', () => {
      let empty = false;
      merge().subscribe({ complete: () => (empty = true) });
      expect(empty).toBe(true);

      const done = stream<number>();
      done.complete();
      let completed = false;
      merge(done).subscribe({ complete: () => (completed = true) });
      expect(completed).toBe(true);
      expect(observerCount(done)).toBe(0);
    });
  });

  describe('take(0)', () => {
    it('completes immediately without subscribing to the source', () => {
      const s = stream<number>();
      const values: number[] = [];
      let completed = false;
      s.pipe(ops.take<number>(0)).subscribe({
        next: (v) => values.push(v),
        complete: () => (completed = true),
      });
      expect(completed).toBe(true);
      s.next(1);
      expect(values).toEqual([]);
      expect(observerCount(s)).toBe(0);
    });
  });
});
