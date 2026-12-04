import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { stream, pipe, resetStreamState } from '../../../src/plugins/core/stream-plugin';
import { resetScheduler } from '../../../src/core/scheduler';
import {
  map,
  mapTo,
  scan,
  reduce,
  buffer,
  filter,
  take,
  skip,
  takeWhile,
  skipWhile,
  distinct,
  distinctUntilChanged,
  debounce,
  throttle,
  delay,
  timeout,
  sample,
  switchMap,
  mergeMap,
  concatMap,
  exhaustMap,
  catchError,
  retry,
  retryWhen,
  tap,
  finalize,
  count,
  find,
  isEmpty,
  every,
  some,
  defaultIfEmpty,
  pluck,
  takeUntil,
  skipUntil,
  OperatorsPlugin,
} from '../../../src/plugins/optional/operators-plugin';

describe('operators', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetScheduler();
    resetStreamState();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('map', () => {
    it('should transform values', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        map((x: number) => x * 2)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);

      expect(fn).toHaveBeenNthCalledWith(1, 2);
      expect(fn).toHaveBeenNthCalledWith(2, 4);
    });
  });

  describe('mapTo', () => {
    it('should map all values to constant', () => {
      const s = stream<number>();
      const result = pipe(s, mapTo('constant'));

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);

      expect(fn).toHaveBeenNthCalledWith(1, 'constant');
      expect(fn).toHaveBeenNthCalledWith(2, 'constant');
    });
  });

  describe('scan', () => {
    it('should accumulate values', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        scan((acc: number, val: number) => acc + val, 0)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.next(3);

      expect(fn).toHaveBeenNthCalledWith(1, 0);
      expect(fn).toHaveBeenNthCalledWith(2, 1);
      expect(fn).toHaveBeenNthCalledWith(3, 3);
      expect(fn).toHaveBeenNthCalledWith(4, 6);
    });
  });

  describe('reduce', () => {
    it('should emit final accumulation on complete', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        reduce((acc: number, val: number) => acc + val, 0)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.next(3);

      expect(fn).not.toHaveBeenCalled();

      s.complete();

      expect(fn).toHaveBeenCalledWith(6);
    });
  });

  describe('buffer', () => {
    it('should buffer values', () => {
      const s = stream<number>();
      const result = pipe(s, buffer(2));

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.next(3);
      s.next(4);

      expect(fn).toHaveBeenNthCalledWith(1, [1, 2]);
      expect(fn).toHaveBeenNthCalledWith(2, [3, 4]);
    });
  });

  describe('filter', () => {
    it('should filter values', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        filter((x: number) => x > 2)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.next(3);
      s.next(4);

      expect(fn).toHaveBeenCalledTimes(2);
      expect(fn).toHaveBeenNthCalledWith(1, 3);
      expect(fn).toHaveBeenNthCalledWith(2, 4);
    });
  });

  describe('take', () => {
    it('should take first N values', () => {
      const s = stream<number>();
      const result = pipe(s, take(2));

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.next(3);

      expect(fn).toHaveBeenCalledTimes(2);
      expect(fn).toHaveBeenNthCalledWith(1, 1);
      expect(fn).toHaveBeenNthCalledWith(2, 2);
    });
  });

  describe('skip', () => {
    it('should skip first N values', () => {
      const s = stream<number>();
      const result = pipe(s, skip(2));

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.next(3);

      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith(3);
    });
  });

  describe('takeWhile', () => {
    it('should take while predicate is true', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        takeWhile((x: number) => x < 3)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.next(3);
      s.next(1);

      expect(fn).toHaveBeenCalledTimes(2);
      expect(fn).toHaveBeenNthCalledWith(1, 1);
      expect(fn).toHaveBeenNthCalledWith(2, 2);
    });
  });

  describe('skipWhile', () => {
    it('should skip while predicate is true', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        skipWhile((x: number) => x < 3)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.next(3);
      s.next(4);

      expect(fn).toHaveBeenCalledTimes(2);
      expect(fn).toHaveBeenNthCalledWith(1, 3);
      expect(fn).toHaveBeenNthCalledWith(2, 4);
    });
  });

  describe('distinct', () => {
    it('should filter out duplicates', () => {
      const s = stream<number>();
      const result = pipe(s, distinct());

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(1);
      s.next(2);
      s.next(1);

      expect(fn).toHaveBeenCalledTimes(2);
      expect(fn).toHaveBeenNthCalledWith(1, 1);
      expect(fn).toHaveBeenNthCalledWith(2, 2);
    });
  });

  describe('distinctUntilChanged', () => {
    it('should filter consecutive duplicates', () => {
      const s = stream<number>();
      const result = pipe(s, distinctUntilChanged());

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(1);
      s.next(2);
      s.next(1);

      expect(fn).toHaveBeenCalledTimes(3);
      expect(fn).toHaveBeenNthCalledWith(1, 1);
      expect(fn).toHaveBeenNthCalledWith(2, 2);
      expect(fn).toHaveBeenNthCalledWith(3, 1);
    });
  });

  describe('debounce', () => {
    it('should debounce values', () => {
      const s = stream<number>();
      const result = pipe(s, debounce(100));

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.next(3);

      expect(fn).not.toHaveBeenCalled();

      vi.advanceTimersByTime(100);

      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith(3);
    });
  });

  describe('throttle', () => {
    it('should throttle values', () => {
      const s = stream<number>();
      const result = pipe(s, throttle(100));

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.next(3);

      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith(1);

      vi.advanceTimersByTime(100);

      s.next(4);

      expect(fn).toHaveBeenCalledTimes(2);
      expect(fn).toHaveBeenNthCalledWith(2, 4);
    });
  });

  describe('delay', () => {
    it('should delay values', () => {
      const s = stream<number>();
      const result = pipe(s, delay(100));

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);

      expect(fn).not.toHaveBeenCalled();

      vi.advanceTimersByTime(100);

      expect(fn).toHaveBeenCalledWith(1);
    });
  });

  describe('switchMap', () => {
    it('should switch to inner stream', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        switchMap((x: number) => {
          const inner = stream<number>();
          setTimeout(() => inner.next(x * 10), 50);
          return inner;
        })
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);

      vi.advanceTimersByTime(100);

      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith(20);
    });
  });

  describe('mergeMap', () => {
    it('should merge inner streams', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        mergeMap((x: number) => {
          const inner = stream<number>();
          setTimeout(() => inner.next(x * 10), x * 10);
          return inner;
        })
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);

      vi.advanceTimersByTime(30);

      expect(fn).toHaveBeenNthCalledWith(1, 10);
      expect(fn).toHaveBeenNthCalledWith(2, 20);
    });
  });

  describe('concatMap', () => {
    it('should concatenate inner streams', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        concatMap((x: number) => {
          const inner = stream<number>();
          setTimeout(() => {
            inner.next(x);
            inner.complete();
          }, 10);
          return inner;
        })
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);

      vi.advanceTimersByTime(10);
      expect(fn).toHaveBeenNthCalledWith(1, 1);

      vi.advanceTimersByTime(10);
      expect(fn).toHaveBeenNthCalledWith(2, 2);
    });

    it('should handle factory error', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        concatMap((x: number) => {
          if (x > 5) {
            throw new Error('too high');
          }
          const inner = stream<number>();
          inner.next(x);
          inner.complete();
          return inner;
        })
      );

      const errorFn = vi.fn();
      result.subscribe({
        error: errorFn,
      });

      s.next(1);
      expect(errorFn).not.toHaveBeenCalled();

      s.next(10);
      expect(errorFn).toHaveBeenCalled();
    });

    it('should complete when outer completes and queue is empty', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        concatMap((x: number) => {
          const inner = stream<number>();
          inner.next(x);
          inner.complete();
          return inner;
        })
      );

      const completeFn = vi.fn();
      result.subscribe({
        complete: completeFn,
      });

      s.next(1);
      s.complete();

      expect(completeFn).toHaveBeenCalled();
    });
  });

  describe('catchError', () => {
    it('should catch errors and return fallback', () => {
      const s = stream<number>();
      const fallback = stream<number>();
      const result = pipe(
        s,
        catchError(() => fallback)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.error(new Error('test'));
      fallback.next(99);

      expect(fn).toHaveBeenCalledWith(99);
    });

    it('should handle selector function error', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        catchError(() => {
          throw new Error('selector error');
        })
      );

      const errorFn = vi.fn();
      result.subscribe({
        error: errorFn,
      });

      s.error(new Error('original error'));

      expect(errorFn).toHaveBeenCalledWith(expect.any(Error));
      expect(errorFn.mock.calls[0]![0].message).toBe('selector error');
    });
  });

  describe('retry', () => {
    it('should pass through values', () => {
      const s = stream<number>();
      const result = pipe(s, retry(3));

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.complete();

      expect(fn).toHaveBeenCalledTimes(2);
      expect(fn).toHaveBeenNthCalledWith(1, 1);
      expect(fn).toHaveBeenNthCalledWith(2, 2);
    });

    it('should propagate error after max retries', () => {
      const s = stream<number>();
      const result = pipe(s, retry(0));

      const fn = vi.fn();
      const errorHandler = vi.fn();

      result.subscribe({
        next: fn,
        error: errorHandler,
      });

      s.error(new Error('fail'));

      expect(errorHandler).toHaveBeenCalled();
    });

    it('should retry and succeed', () => {
      // A derived source starts a fresh run on every attempt.
      const s = stream<number>();
      let failures = 1;
      const source = pipe<number, number>(
        s,
        map((x: number) => {
          if (x === 2 && failures-- > 0) throw new Error('first error');
          return x;
        })
      );
      const result = pipe(source, retry(3));

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2); // fails the first attempt

      vi.advanceTimersByTime(0);

      s.next(2);
      s.complete();

      expect(fn.mock.calls).toEqual([[1], [2]]);
    });

    it('counts an error replayed by the source as one failure per attempt', () => {
      // A plain stream keeps its error and replays it to every subscriber.
      const s = stream<number>();
      const fn = vi.fn();
      const onError = vi.fn();
      pipe(s, retry(2)).subscribe({ next: fn, error: onError });

      s.next(1);
      s.error(new Error('stored'));
      expect(onError).not.toHaveBeenCalled();
      vi.runOnlyPendingTimers(); // attempt 2 fails
      expect(onError).not.toHaveBeenCalled();
      vi.runOnlyPendingTimers(); // attempt 3 fails: retries exhausted

      expect(onError).toHaveBeenCalledTimes(1);
      expect(fn.mock.calls).toEqual([[1]]);
    });

    it('should not retry if output disposed', () => {
      const s = stream<number>();
      const result = pipe(s, retry(3));

      const fn = vi.fn();
      result.subscribe(fn);

      s.error(new Error('error'));
      result.dispose();

      vi.advanceTimersByTime(0);

      expect(fn).toHaveBeenCalledTimes(0);
    });
  });

  describe('tap', () => {
    it('should perform side effect', () => {
      const s = stream<number>();
      const sideEffect = vi.fn();
      const result = pipe(s, tap(sideEffect));

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);

      expect(sideEffect).toHaveBeenCalledWith(1);
      expect(fn).toHaveBeenCalledWith(1);
    });

    it('should handle tap error', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const s = stream<number>();
      const result = pipe(
        s,
        tap(() => {
          throw new Error('tap error');
        })
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);

      expect(consoleSpy).toHaveBeenCalled();
      expect(fn).toHaveBeenCalledWith(1);
      consoleSpy.mockRestore();
    });
  });

  describe('finalize', () => {
    it('should run on complete', () => {
      const s = stream<number>();
      const finalizeFn = vi.fn();
      const result = pipe(s, finalize(finalizeFn));

      result.subscribe(() => {});

      s.complete();

      expect(finalizeFn).toHaveBeenCalled();
    });

    it('should run on error', () => {
      const s = stream<number>();
      const finalizeFn = vi.fn();
      const result = pipe(s, finalize(finalizeFn));

      result.subscribe({
        error: () => {},
      });

      s.error(new Error('test'));

      expect(finalizeFn).toHaveBeenCalled();
    });

    it('should handle finalize error on complete', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const s = stream<number>();
      const result = pipe(
        s,
        finalize(() => {
          throw new Error('finalize error');
        })
      );

      result.subscribe(() => {});
      s.complete();

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it('should handle finalize error on error', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const s = stream<number>();
      const result = pipe(
        s,
        finalize(() => {
          throw new Error('finalize error');
        })
      );

      result.subscribe({
        error: () => {},
      });
      s.error(new Error('stream error'));

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe('count', () => {
    it('should count emissions', () => {
      const s = stream<number>();
      const result = pipe(s, count());

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.next(3);
      s.complete();

      expect(fn).toHaveBeenCalledWith(3);
    });
  });

  describe('find', () => {
    it('should find matching value', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        find((x: number) => x > 2)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.next(3);

      expect(fn).toHaveBeenCalledWith(3);
    });

    it('should return undefined if not found', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        find((x: number) => x > 10)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.complete();

      expect(fn).toHaveBeenCalledWith(undefined);
    });
  });

  describe('isEmpty', () => {
    it('should return true for empty stream', () => {
      const s = stream<number>();
      const result = pipe(s, isEmpty());

      const fn = vi.fn();
      result.subscribe(fn);

      s.complete();

      expect(fn).toHaveBeenCalledWith(true);
    });

    it('should return false for non-empty stream', () => {
      const s = stream<number>();
      const result = pipe(s, isEmpty());

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);

      expect(fn).toHaveBeenCalledWith(false);
    });
  });

  describe('reduce', () => {
    it('should emit final accumulation on complete', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        reduce((acc: number, val: number) => acc + val, 0)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.next(3);
      s.complete();

      expect(fn).toHaveBeenCalledWith(6);
    });
  });

  describe('buffer', () => {
    it('should buffer values and emit array', () => {
      const s = stream<number>();
      const result = pipe(s, buffer(3));

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.next(3);

      expect(fn).toHaveBeenCalledWith([1, 2, 3]);
    });
  });

  describe('timeout', () => {
    it('should error after timeout', () => {
      const s = stream<number>();
      const result = pipe(s, timeout(100));

      const errorFn = vi.fn();
      result.subscribe({ error: errorFn });

      vi.advanceTimersByTime(100);

      expect(errorFn).toHaveBeenCalled();
    });

    it('should not error if value arrives in time', () => {
      const s = stream<number>();
      const result = pipe(s, timeout(100));

      const fn = vi.fn();
      const errorFn = vi.fn();
      result.subscribe({ next: fn, error: errorFn });

      vi.advanceTimersByTime(50);
      s.next(1);
      vi.advanceTimersByTime(50);

      expect(fn).toHaveBeenCalledWith(1);
      expect(errorFn).not.toHaveBeenCalled();
    });

    it('never errors with Infinity and honours delays above 2^31-1 ms', () => {
      const MAX = 2_147_483_647;
      const never = vi.fn();
      const late = vi.fn();
      pipe(stream<number>(), timeout(Infinity)).subscribe({ error: never });
      pipe(stream<number>(), timeout(MAX + 1)).subscribe({ error: late });

      vi.advanceTimersByTime(MAX);
      expect(never).not.toHaveBeenCalled();
      expect(late).not.toHaveBeenCalled();

      vi.advanceTimersByTime(1);
      expect(late).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(MAX);
      expect(never).not.toHaveBeenCalled();
    });
  });

  describe('timing operators with Infinity', () => {
    it('debounce and delay hold the value instead of emitting after ~1ms', () => {
      const s = stream<number>();
      const debounced = vi.fn();
      const delayed = vi.fn();
      pipe(s, debounce(Infinity)).subscribe(debounced);
      pipe(s, delay(Infinity)).subscribe(delayed);

      s.next(1);
      vi.advanceTimersByTime(10);

      expect(debounced).not.toHaveBeenCalled();
      expect(delayed).not.toHaveBeenCalled();
    });
  });

  describe('sample', () => {
    it('should sample when notifier emits', () => {
      const source = stream<number>();
      const notifier = stream<void>();
      const result = pipe(source, sample(notifier));

      const fn = vi.fn();
      result.subscribe(fn);

      source.next(1);
      source.next(2);
      notifier.next();
      source.next(3);
      notifier.next();

      expect(fn).toHaveBeenCalledTimes(2);
      expect(fn).toHaveBeenNthCalledWith(1, 2);
      expect(fn).toHaveBeenNthCalledWith(2, 3);
    });
  });

  describe('pluck', () => {
    it('should pluck property from objects', () => {
      const s = stream<{ name: string; age: number }>();
      const result = pipe(s, pluck('name'));

      const fn = vi.fn();
      result.subscribe(fn);

      s.next({ name: 'John', age: 30 });

      expect(fn).toHaveBeenCalledWith('John');
    });
  });

  describe('defaultIfEmpty', () => {
    it('should emit default if stream is empty', () => {
      const s = stream<number>();
      const result = pipe(s, defaultIfEmpty(0));

      const fn = vi.fn();
      result.subscribe(fn);

      s.complete();

      expect(fn).toHaveBeenCalledWith(0);
    });

    it('should not emit default if stream has values', () => {
      const s = stream<number>();
      const result = pipe(s, defaultIfEmpty(0));

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.complete();

      expect(fn).toHaveBeenCalledWith(1);
      expect(fn).toHaveBeenCalledTimes(1);
    });
  });

  describe('every', () => {
    it('should return true if all pass predicate', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        every((x: number) => x > 0)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.complete();

      expect(fn).toHaveBeenCalledWith(true);
    });

    it('should return false if any fails predicate', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        every((x: number) => x > 0)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(-1);
      s.complete();

      expect(fn).toHaveBeenCalledWith(false);
    });
  });

  describe('some', () => {
    it('should return true if any passes predicate', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        some((x: number) => x > 5)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(10);
      s.complete();

      expect(fn).toHaveBeenCalledWith(true);
    });

    it('should return false if none passes predicate', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        some((x: number) => x > 10)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      s.complete();

      expect(fn).toHaveBeenCalledWith(false);
    });
  });

  describe('exhaustMap', () => {
    it('should ignore new values while inner is active', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        exhaustMap((x: number) => {
          const inner = stream<number>();
          setTimeout(() => {
            inner.next(x * 2);
            inner.complete();
          }, 50);
          return inner;
        })
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.next(2);
      vi.advanceTimersByTime(50);

      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith(2);
    });

    it('should complete when outer completes and inner is done', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        exhaustMap((x: number) => {
          const inner = stream<number>();
          inner.next(x);
          inner.complete();
          return inner;
        })
      );

      const completeFn = vi.fn();
      result.subscribe({
        complete: completeFn,
      });

      s.next(1);
      s.complete();

      expect(completeFn).toHaveBeenCalled();
    });

    it('should handle inner stream error', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        exhaustMap((_x: number) => {
          const inner = stream<number>();
          setTimeout(() => {
            inner.error(new Error('inner error'));
          }, 10);
          return inner;
        })
      );

      const errorFn = vi.fn();
      result.subscribe({
        error: errorFn,
      });

      s.next(1);
      vi.advanceTimersByTime(10);

      expect(errorFn).toHaveBeenCalled();
    });

    it('should handle factory error', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        exhaustMap((_x: number) => {
          throw new Error('factory error');
        })
      );

      const errorFn = vi.fn();
      result.subscribe({
        error: errorFn,
      });

      s.next(1);

      expect(errorFn).toHaveBeenCalled();
    });

    it('should complete when outer completes while inner is active', () => {
      vi.useFakeTimers();

      const s = stream<number>();
      const result = pipe(
        s,
        exhaustMap((x: number) => {
          const inner = stream<number>();
          setTimeout(() => {
            inner.next(x * 2);
            inner.complete();
          }, 50);
          return inner;
        })
      );

      const completeFn = vi.fn();
      const nextFn = vi.fn();
      result.subscribe({
        next: nextFn,
        complete: completeFn,
      });

      s.next(1);
      s.complete();

      expect(completeFn).not.toHaveBeenCalled();

      vi.advanceTimersByTime(50);

      expect(nextFn).toHaveBeenCalledWith(2);
      expect(completeFn).toHaveBeenCalled();

      vi.useRealTimers();
    });
  });

  describe('takeUntil', () => {
    it('should take until notifier emits', () => {
      const source = stream<number>();
      const notifier = stream<void>();
      const result = pipe(source, takeUntil(notifier));

      const fn = vi.fn();
      result.subscribe(fn);

      source.next(1);
      source.next(2);
      notifier.next();
      source.next(3);

      expect(fn).toHaveBeenCalledTimes(2);
    });
  });

  describe('skipUntil', () => {
    it('should skip until notifier emits', () => {
      const source = stream<number>();
      const notifier = stream<void>();
      const result = pipe(source, skipUntil(notifier));

      const fn = vi.fn();
      result.subscribe(fn);

      source.next(1);
      source.next(2);
      notifier.next();
      source.next(3);

      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith(3);
    });
  });

  describe('scan error handling', () => {
    it('should handle error in scan', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        scan((acc: number, val: number) => {
          if (val < 0) throw new Error('negative');
          return acc + val;
        }, 0)
      );

      const errorFn = vi.fn();
      result.subscribe({ error: errorFn });

      s.next(1);
      s.next(-1);

      expect(errorFn).toHaveBeenCalled();
    });

    it('should emit seed on error', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        scan((acc: number, val: number) => acc + val, 0)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.error(new Error('test'));

      expect(fn).toHaveBeenCalledWith(0);
    });

    it('should emit seed on complete', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        scan((acc: number, val: number) => acc + val, 0)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.complete();

      expect(fn).toHaveBeenCalledWith(0);
    });
  });

  describe('retryWhen', () => {
    it('should retry based on notifier', () => {
      const s = stream<number>();
      let attempts = 0;
      const result = pipe(
        s,
        retryWhen((errors) => {
          const retry$ = stream<void>();
          errors.subscribe({
            next: () => {
              attempts++;
              if (attempts < 2) {
                retry$.next();
              }
            },
          });
          return retry$;
        })
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);
      s.error(new Error('test'));

      expect(fn).toHaveBeenCalledWith(1);
    });

    it('should complete when source completes', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        retryWhen((_errors) => {
          return stream<void>();
        })
      );

      const completeFn = vi.fn();
      result.subscribe({
        complete: completeFn,
      });

      s.complete();

      expect(completeFn).toHaveBeenCalled();
    });
  });

  describe('OperatorsPlugin', () => {
    it('should have correct name and version', () => {
      expect(OperatorsPlugin.name).toBe('operators');
      expect(OperatorsPlugin.version).toBe('1.0.0');
    });

    it('should call install and onDestroy', () => {
      OperatorsPlugin.install();
      OperatorsPlugin.onDestroy();
    });
  });
});
