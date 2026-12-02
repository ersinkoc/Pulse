import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { stream, pipe, resetStreamState } from '../../../src/plugins/core/stream-plugin';
import { resetScheduler } from '../../../src/core/scheduler';
import type { Operator, Stream } from '../../../src/types';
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
  takeUntil,
  skipUntil,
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
  defaultIfEmpty,
  every,
  some,
  count,
  find,
  isEmpty,
  pluck,
} from '../../../src/plugins/optional/operators-plugin';

function observe<T>(s: Stream<T>) {
  const next = vi.fn();
  const error = vi.fn();
  const complete = vi.fn();
  s.subscribe({ next, error, complete });
  return { next, error, complete };
}

const boom = new Error('boom');
const thrower = () => {
  throw boom;
};

// Every operator forwards a source error and a source completion downstream.
const operators: Array<[string, () => Operator<any, any>]> = [
  ['map', () => map((x: number) => x)],
  ['mapTo', () => mapTo(1)],
  ['scan', () => scan((acc: number, x: number) => acc + x, 0)],
  ['reduce', () => reduce((acc: number, x: number) => acc + x, 0)],
  ['buffer', () => buffer(2)],
  ['pluck', () => pluck('a')],
  ['filter', () => filter(() => true)],
  ['take', () => take(5)],
  ['skip', () => skip(1)],
  ['takeWhile', () => takeWhile(() => true)],
  ['skipWhile', () => skipWhile(() => false)],
  ['takeUntil', () => takeUntil(stream())],
  ['skipUntil', () => skipUntil(stream())],
  ['distinct', () => distinct()],
  ['distinctUntilChanged', () => distinctUntilChanged()],
  ['debounce', () => debounce(10)],
  ['throttle', () => throttle(10)],
  ['delay', () => delay(10)],
  ['timeout', () => timeout(1000)],
  ['switchMap', () => switchMap(() => stream())],
  ['mergeMap', () => mergeMap(() => stream())],
  ['concatMap', () => concatMap(() => stream())],
  ['exhaustMap', () => exhaustMap(() => stream())],
  ['retry', () => retry(0)],
  ['tap', () => tap(() => undefined)],
  ['finalize', () => finalize(() => undefined)],
  ['defaultIfEmpty', () => defaultIfEmpty(0)],
  ['every', () => every(() => true)],
  ['some', () => some(() => false)],
  ['count', () => count()],
  ['find', () => find(() => false)],
  ['isEmpty', () => isEmpty()],
];

describe('operator error and completion propagation', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetScheduler();
    resetStreamState();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  for (const [name, create] of operators) {
    it(`${name} forwards a source error`, () => {
      const source = stream<number>();
      const out = observe(pipe(source, create()));
      source.error(boom);
      expect(out.error).toHaveBeenCalledWith(boom);
    });

    it(`${name} forwards source completion`, () => {
      const source = stream<number>();
      const out = observe(pipe(source, create()));
      source.complete();
      vi.runAllTimers();
      expect(out.complete).toHaveBeenCalledTimes(1);
      expect(out.error).not.toHaveBeenCalled();
    });
  }

  it('catchError forwards a source completion', () => {
    const source = stream<number>();
    const out = observe(
      pipe(
        source,
        catchError(() => stream<number>())
      )
    );
    source.complete();
    expect(out.complete).toHaveBeenCalledTimes(1);
  });

  describe('callbacks that throw error the output', () => {
    const throwing: Array<[string, Operator<number, unknown>]> = [
      ['map', map(thrower)],
      ['reduce', reduce(thrower, 0)],
      ['filter', filter(thrower)],
      ['takeWhile', takeWhile(thrower)],
      ['skipWhile', skipWhile(thrower)],
    ];
    for (const [name, op] of throwing) {
      it(name, () => {
        const source = stream<number>();
        const out = observe(pipe(source, op));
        source.next(1);
        expect(out.error).toHaveBeenCalledWith(boom);
      });
    }
  });

  it('take(0) emits nothing', () => {
    const source = stream<number>();
    const out = observe(pipe(source, take(0)));
    source.next(1);
    expect(out.next).not.toHaveBeenCalled();
  });

  it('buffer flushes a partial buffer on completion', () => {
    const source = stream<number>();
    const out = observe(pipe(source, buffer(3)));
    source.next(1);
    source.next(2);
    source.complete();
    expect(out.next).toHaveBeenCalledWith([1, 2]);
    expect(out.complete).toHaveBeenCalledTimes(1);
  });

  describe('debounce', () => {
    it('emits the pending value when the source completes', () => {
      const source = stream<number>();
      const out = observe(pipe(source, debounce(100)));
      source.next(1);
      source.next(2);
      source.complete();
      expect(out.next.mock.calls).toEqual([[2]]);
      expect(out.complete).toHaveBeenCalledTimes(1);
      vi.runAllTimers();
      expect(out.next).toHaveBeenCalledTimes(1);
    });

    it('drops the pending value on error', () => {
      const source = stream<number>();
      const out = observe(pipe(source, debounce(100)));
      source.next(1);
      source.error(boom);
      vi.runAllTimers();
      expect(out.next).not.toHaveBeenCalled();
      expect(out.error).toHaveBeenCalledWith(boom);
    });
  });

  describe('throttle', () => {
    it('emits the trailing value after the window', () => {
      const source = stream<number>();
      const out = observe(pipe(source, throttle(100, { trailing: true })));
      source.next(1);
      vi.advanceTimersByTime(10);
      source.next(2);
      vi.advanceTimersByTime(10);
      source.next(3);
      expect(out.next.mock.calls).toEqual([[1]]);
      vi.advanceTimersByTime(100);
      expect(out.next.mock.calls).toEqual([[1], [3]]);
    });

    it('emits a new leading value and cancels the pending trailing timer once the window has passed', () => {
      const source = stream<number>();
      const out = observe(pipe(source, throttle(100, { trailing: true })));
      source.next(1);
      vi.advanceTimersByTime(10);
      source.next(2);
      // Move the clock without running the trailing timer.
      vi.setSystemTime(Date.now() + 200);
      source.next(3);
      vi.runAllTimers();
      expect(out.next.mock.calls).toEqual([[1], [3]]);
    });

    it('does not emit leading values when leading is false', () => {
      const source = stream<number>();
      const out = observe(pipe(source, throttle(100, { leading: false })));
      source.next(1);
      vi.runAllTimers();
      expect(out.next).not.toHaveBeenCalled();
    });

    it('flushes the pending trailing value on completion', () => {
      const source = stream<number>();
      const out = observe(pipe(source, throttle(100, { trailing: true })));
      source.next(1);
      vi.advanceTimersByTime(10);
      source.next(2);
      source.complete();
      expect(out.next.mock.calls).toEqual([[1], [2]]);
      expect(out.complete).toHaveBeenCalledTimes(1);
    });

    it('drops the pending trailing value on error', () => {
      const source = stream<number>();
      const out = observe(pipe(source, throttle(100, { trailing: true })));
      source.next(1);
      vi.advanceTimersByTime(10);
      source.next(2);
      source.error(boom);
      vi.runAllTimers();
      expect(out.next.mock.calls).toEqual([[1]]);
      expect(out.error).toHaveBeenCalledWith(boom);
    });
  });

  it('delay cancels pending values on error', () => {
    const source = stream<number>();
    const out = observe(pipe(source, delay(100)));
    source.next(1);
    source.error(boom);
    vi.runAllTimers();
    expect(out.next).not.toHaveBeenCalled();
    expect(out.error).toHaveBeenCalledWith(boom);
  });

  describe('sample', () => {
    it('ignores sampler ticks before the source has a value', () => {
      const source = stream<number>();
      const sampler = stream<void>();
      const out = observe(pipe(source, sample(sampler)));
      sampler.next(undefined);
      expect(out.next).not.toHaveBeenCalled();
    });

    it('forwards sampler errors and completion', () => {
      const source = stream<number>();
      const sampler = stream<void>();
      const out = observe(pipe(source, sample(sampler)));
      sampler.error(boom);
      expect(out.error).toHaveBeenCalledWith(boom);

      const sampler2 = stream<void>();
      const out2 = observe(pipe(stream<number>(), sample(sampler2)));
      sampler2.complete();
      expect(out2.complete).toHaveBeenCalledTimes(1);
    });
  });

  describe('higher-order operators', () => {
    it('switchMap forwards inner errors and errors thrown by the projection', () => {
      const source = stream<number>();
      const inner = stream<number>();
      const out = observe(
        pipe(
          source,
          switchMap(() => inner)
        )
      );
      source.next(1);
      inner.error(boom);
      expect(out.error).toHaveBeenCalledWith(boom);

      const source2 = stream<number>();
      const out2 = observe(pipe(source2, switchMap(thrower)));
      source2.next(1);
      expect(out2.error).toHaveBeenCalledWith(boom);
    });

    it('switchMap completes only after the outer and the active inner complete', () => {
      const source = stream<number>();
      const inner = stream<number>();
      const out = observe(
        pipe(
          source,
          switchMap(() => inner)
        )
      );
      source.next(1);
      source.complete();
      expect(out.complete).not.toHaveBeenCalled();
      inner.complete();
      expect(out.complete).toHaveBeenCalledTimes(1);
    });

    it('switchMap stays open when an inner completes before the outer', () => {
      const source = stream<number>();
      const inner = stream<number>();
      const out = observe(
        pipe(
          source,
          switchMap(() => inner)
        )
      );
      source.next(1);
      inner.complete();
      expect(out.complete).not.toHaveBeenCalled();
      source.complete();
      expect(out.complete).toHaveBeenCalledTimes(1);
    });

    it('mergeMap forwards inner errors and errors thrown by the projection', () => {
      const source = stream<number>();
      const inner = stream<number>();
      const out = observe(
        pipe(
          source,
          mergeMap(() => inner)
        )
      );
      source.next(1);
      inner.error(boom);
      expect(out.error).toHaveBeenCalledWith(boom);

      const source2 = stream<number>();
      const out2 = observe(pipe(source2, mergeMap(thrower)));
      source2.next(1);
      expect(out2.error).toHaveBeenCalledWith(boom);
    });

    it('mergeMap completes after the outer and every inner complete', () => {
      const source = stream<number>();
      const inners = [stream<number>(), stream<number>()];
      const out = observe(
        pipe(
          source,
          mergeMap((i: number) => inners[i]!)
        )
      );
      source.next(0);
      source.next(1);
      inners[0]!.complete();
      source.complete();
      expect(out.complete).not.toHaveBeenCalled();
      inners[1]!.complete();
      expect(out.complete).toHaveBeenCalledTimes(1);
    });

    it('concatMap forwards inner errors', () => {
      const source = stream<number>();
      const inner = stream<number>();
      const out = observe(
        pipe(
          source,
          concatMap(() => inner)
        )
      );
      source.next(1);
      inner.error(boom);
      expect(out.error).toHaveBeenCalledWith(boom);
    });

    it('concatMap completes once the queue drains after the outer completes', () => {
      const source = stream<number>();
      const inners = [stream<number>(), stream<number>()];
      const out = observe(
        pipe(
          source,
          concatMap((i: number) => inners[i]!)
        )
      );
      source.next(0);
      source.next(1);
      source.complete();
      expect(out.complete).not.toHaveBeenCalled();
      inners[0]!.complete();
      expect(out.complete).not.toHaveBeenCalled();
      inners[1]!.complete();
      expect(out.complete).toHaveBeenCalledTimes(1);
    });
  });

  describe('catchError fallback', () => {
    it('forwards the fallback values, error and completion', () => {
      const source = stream<number>();
      const fallback = stream<number>();
      const out = observe(
        pipe(
          source,
          catchError(() => fallback)
        )
      );
      source.error(boom);
      fallback.next(7);
      fallback.complete();
      expect(out.next).toHaveBeenCalledWith(7);
      expect(out.complete).toHaveBeenCalledTimes(1);

      const source2 = stream<number>();
      const fallback2 = stream<number>();
      const out2 = observe(
        pipe(
          source2,
          catchError(() => fallback2)
        )
      );
      source2.error(new Error('first'));
      fallback2.error(boom);
      expect(out2.error).toHaveBeenCalledWith(boom);
    });
  });

  describe('retryWhen', () => {
    it('forwards notifier errors', () => {
      const source = stream<number>();
      const notifier = stream<unknown>();
      const out = observe(
        pipe(
          source,
          retryWhen(() => notifier)
        )
      );
      notifier.error(boom);
      expect(out.error).toHaveBeenCalledWith(boom);
    });

    it('stops resubscribing once the source has completed', () => {
      const source = stream<number>();
      const notifier = stream<unknown>();
      const subscribe = vi.spyOn(source, 'subscribe');
      const out = observe(
        pipe(
          source,
          retryWhen(() => notifier)
        )
      );
      source.complete();
      expect(out.complete).toHaveBeenCalledTimes(1);
      const subscriptions = subscribe.mock.calls.length;
      notifier.next(1);
      expect(subscribe).toHaveBeenCalledTimes(subscriptions);
    });
  });

  it('finalize forwards values', () => {
    const source = stream<number>();
    const out = observe(
      pipe(
        source,
        finalize(() => undefined)
      )
    );
    source.next(5);
    expect(out.next).toHaveBeenCalledWith(5);
  });
});
