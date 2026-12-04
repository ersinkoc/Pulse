/**
 * @fileoverview Stream operators - RxJS-compatible operators
 * @module @oxog/pulse/operators
 */

import type { Stream, Operator } from '../../types';
import { stream, derivedStream, merge, combineLatest } from '../core/stream-plugin';

export { merge, combineLatest };

/**
 * What the higher-order operators accept from their projection function: a
 * stream, or a promise (emits its value, then completes).
 */
export type StreamInput<T> = Stream<T> | PromiseLike<T>;

function fromInput<T>(input: StreamInput<T>): Stream<T> {
  if (typeof (input as Stream<T>).subscribe === 'function') {
    return input as Stream<T>;
  }
  return derivedStream<T>((output) => {
    let active = true;
    (input as PromiseLike<T>).then(
      (value) => {
        if (active) {
          output.next(value);
          output.complete();
        }
      },
      (error: unknown) => {
        if (active) {
          output.error(error instanceof Error ? error : new Error(String(error)));
        }
      }
    );
    return () => {
      active = false;
    };
  });
}

// ============ Transformation Operators ============

/**
 * Transform each value emitted by the stream.
 *
 * @typeParam T - Input type
 * @typeParam R - Output type
 * @param fn - Transform function
 * @returns Operator
 *
 * @example
 * ```typescript
 * pipe(source$, map(x => x * 2))
 * ```
 */
export function map<T, R>(fn: (value: T) => R): Operator<T, R> {
  return (source: Stream<T>): Stream<R> =>
    derivedStream<R>((output) => {
      return source.subscribe({
        next: (value) => {
          try {
            output.next(fn(value));
          } catch (err) {
            output.error(err as Error);
          }
        },
        error: (e) => output.error(e),
        complete: () => output.complete(),
      });
    });
}

/**
 * Map every emission to the same constant value.
 *
 * @typeParam T - Input type
 * @typeParam R - Output type
 * @param value - Value to map to
 * @returns Operator
 */
export function mapTo<T, R>(value: R): Operator<T, R> {
  return map(() => value);
}

/**
 * Apply an accumulator function over the source values.
 *
 * @typeParam T - Input type
 * @typeParam R - Accumulator type
 * @param fn - Accumulator function
 * @param seed - Initial value
 * @returns Operator
 *
 * @example
 * ```typescript
 * pipe(source$, scan((acc, val) => acc + val, 0))
 * ```
 */
export function scan<T, R>(fn: (acc: R, value: T) => R, seed: R): Operator<T, R> {
  return (source: Stream<T>): Stream<R> =>
    derivedStream<R>((output) => {
      let acc = seed;
      let hasEmittedSeed = false;

      const emitSeed = () => {
        if (!hasEmittedSeed) {
          hasEmittedSeed = true;
          output.next(acc);
        }
      };

      return source.subscribe({
        next: (value) => {
          emitSeed();
          try {
            acc = fn(acc, value);
            output.next(acc);
          } catch (err) {
            output.error(err as Error);
          }
        },
        error: (e) => {
          emitSeed();
          output.error(e);
        },
        complete: () => {
          emitSeed();
          output.complete();
        },
      });
    });
}

/**
 * Apply an accumulator and emit final result on completion.
 *
 * @typeParam T - Input type
 * @typeParam R - Accumulator type
 * @param fn - Accumulator function
 * @param seed - Initial value
 * @returns Operator
 */
export function reduce<T, R>(fn: (acc: R, value: T) => R, seed: R): Operator<T, R> {
  return (source: Stream<T>): Stream<R> =>
    derivedStream<R>((output) => {
      let acc = seed;

      return source.subscribe({
        next: (value) => {
          try {
            acc = fn(acc, value);
          } catch (err) {
            output.error(err as Error);
          }
        },
        error: (e) => output.error(e),
        complete: () => {
          output.next(acc);
          output.complete();
        },
      });
    });
}

/**
 * Buffer values until buffer size is reached.
 *
 * @typeParam T - Value type
 * @param count - Buffer size
 * @returns Operator
 */
export function buffer<T>(count: number): Operator<T, T[]> {
  return (source: Stream<T>): Stream<T[]> =>
    derivedStream<T[]>((output) => {
      let buf: T[] = [];

      return source.subscribe({
        next: (value) => {
          buf.push(value);
          if (buf.length >= count) {
            output.next([...buf]);
            buf = [];
          }
        },
        error: (e) => output.error(e),
        complete: () => {
          if (buf.length > 0) {
            output.next([...buf]);
          }
          output.complete();
        },
      });
    });
}

/**
 * Extract a property from each value.
 *
 * @typeParam T - Object type
 * @typeParam K - Key type
 * @param key - Property key
 * @returns Operator
 */
export function pluck<T, K extends keyof T>(key: K): Operator<T, T[K]> {
  return map((value: T) => value[key]);
}

// ============ Filtering Operators ============

/**
 * Filter values based on a predicate.
 *
 * @typeParam T - Value type
 * @param predicate - Filter function
 * @returns Operator
 *
 * @example
 * ```typescript
 * pipe(source$, filter(x => x > 0))
 * ```
 */
export function filter<T>(predicate: (value: T) => boolean): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      return source.subscribe({
        next: (value) => {
          try {
            if (predicate(value)) {
              output.next(value);
            }
          } catch (err) {
            output.error(err as Error);
          }
        },
        error: (e) => output.error(e),
        complete: () => output.complete(),
      });
    });
}

/**
 * Take only the first N values.
 *
 * @typeParam T - Value type
 * @param count - Number of values to take
 * @returns Operator
 */
export function take<T>(count: number): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      let taken = 0;

      if (count <= 0) {
        output.complete();
        return;
      }

      // Completing the output unsubscribes from the source.
      return source.subscribe({
        next: (value) => {
          if (taken < count) {
            taken++;
            output.next(value);
            if (taken >= count) {
              output.complete();
            }
          }
        },
        error: (e) => output.error(e),
        complete: () => output.complete(),
      });
    });
}

/**
 * Skip the first N values.
 *
 * @typeParam T - Value type
 * @param count - Number of values to skip
 * @returns Operator
 */
export function skip<T>(count: number): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      let skipped = 0;

      return source.subscribe({
        next: (value) => {
          if (skipped >= count) {
            output.next(value);
          } else {
            skipped++;
          }
        },
        error: (e) => output.error(e),
        complete: () => output.complete(),
      });
    });
}

/**
 * Take values while predicate is true.
 *
 * @typeParam T - Value type
 * @param predicate - Predicate function
 * @returns Operator
 */
export function takeWhile<T>(predicate: (value: T) => boolean): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      // Completing the output unsubscribes from the source.
      return source.subscribe({
        next: (value) => {
          try {
            if (predicate(value)) {
              output.next(value);
            } else {
              output.complete();
            }
          } catch (err) {
            output.error(err as Error);
          }
        },
        error: (e) => output.error(e),
        complete: () => output.complete(),
      });
    });
}

/**
 * Skip values while predicate is true.
 *
 * @typeParam T - Value type
 * @param predicate - Predicate function
 * @returns Operator
 */
export function skipWhile<T>(predicate: (value: T) => boolean): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      let skipping = true;

      return source.subscribe({
        next: (value) => {
          try {
            if (skipping) {
              if (!predicate(value)) {
                skipping = false;
                output.next(value);
              }
            } else {
              output.next(value);
            }
          } catch (err) {
            output.error(err as Error);
          }
        },
        error: (e) => output.error(e),
        complete: () => output.complete(),
      });
    });
}

/**
 * Take values until notifier emits.
 *
 * @typeParam T - Value type
 * @param notifier - Notifier stream
 * @returns Operator
 */
export function takeUntil<T>(notifier: Stream<unknown>): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      const unsubscribeNotifier = notifier.subscribe({
        next: () => output.complete(),
      });
      const unsubscribe = source.subscribe({
        next: (value) => output.next(value),
        error: (e) => output.error(e),
        complete: () => output.complete(),
      });

      return () => {
        unsubscribe();
        unsubscribeNotifier();
      };
    });
}

/**
 * Skip values until notifier emits.
 *
 * @typeParam T - Value type
 * @param notifier - Notifier stream
 * @returns Operator
 */
export function skipUntil<T>(notifier: Stream<unknown>): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      let skipping = true;

      const unsubscribeNotifier = notifier.subscribe({
        next: () => {
          skipping = false;
        },
      });
      const unsubscribe = source.subscribe({
        next: (value) => {
          if (!skipping) {
            output.next(value);
          }
        },
        error: (e) => output.error(e),
        complete: () => output.complete(),
      });

      return () => {
        unsubscribe();
        unsubscribeNotifier();
      };
    });
}

/**
 * Filter out duplicate values.
 *
 * @typeParam T - Value type
 * @returns Operator
 */
export function distinct<T>(): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      const seen = new Set<T>();

      return source.subscribe({
        next: (value) => {
          if (!seen.has(value)) {
            seen.add(value);
            output.next(value);
          }
        },
        error: (e) => output.error(e),
        complete: () => output.complete(),
      });
    });
}

/**
 * Filter out consecutive duplicate values.
 *
 * @typeParam T - Value type
 * @param compare - Optional comparison function
 * @returns Operator
 */
export function distinctUntilChanged<T>(
  compare: (a: T, b: T) => boolean = (a, b) => a === b
): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      let hasValue = false;
      let lastValue: T | undefined;

      return source.subscribe({
        next: (value) => {
          if (!hasValue || !compare(value, lastValue as T)) {
            hasValue = true;
            lastValue = value;
            output.next(value);
          }
        },
        error: (e) => output.error(e),
        complete: () => output.complete(),
      });
    });
}

// ============ Timing Operators ============

// Runtimes run setTimeout delays above 2^31-1 ms (and Infinity) after ~1ms.
// Longer delays are chained; Infinity never fires.
const MAX_TIMER_DELAY = 2_147_483_647;

interface Timer {
  id: ReturnType<typeof setTimeout> | undefined;
}

function setTimer(fn: () => void, ms: number): Timer {
  const timer: Timer = { id: undefined };
  const arm = (remaining: number) => {
    if (remaining === Infinity) return;
    timer.id =
      remaining > MAX_TIMER_DELAY
        ? setTimeout(() => arm(remaining - MAX_TIMER_DELAY), MAX_TIMER_DELAY)
        : setTimeout(fn, remaining);
  };
  arm(ms);
  return timer;
}

function clearTimer(timer: Timer): void {
  if (timer.id !== undefined) clearTimeout(timer.id);
  timer.id = undefined;
}

/**
 * Debounce values by time.
 *
 * @typeParam T - Value type
 * @param ms - Debounce time in milliseconds
 * @returns Operator
 */
export function debounce<T>(ms: number): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      let timeoutId: Timer | null = null;
      let lastValue: T | undefined;
      let hasValue = false;

      const clear = () => {
        if (timeoutId) {
          clearTimer(timeoutId);
          timeoutId = null;
        }
      };

      const unsubscribe = source.subscribe({
        next: (value) => {
          lastValue = value;
          hasValue = true;
          clear();
          timeoutId = setTimer(() => {
            timeoutId = null;
            if (hasValue) {
              hasValue = false;
              output.next(lastValue as T);
            }
          }, ms);
        },
        error: (e) => {
          clear();
          output.error(e);
        },
        complete: () => {
          if (timeoutId && hasValue) {
            hasValue = false;
            output.next(lastValue as T);
          }
          clear();
          output.complete();
        },
      });

      return () => {
        unsubscribe();
        clear();
      };
    });
}

/**
 * Throttle values by time.
 *
 * @typeParam T - Value type
 * @param ms - Throttle time in milliseconds
 * @param options - Throttle options
 * @returns Operator
 */
export function throttle<T>(
  ms: number,
  options: { leading?: boolean; trailing?: boolean } = {}
): Operator<T, T> {
  const { leading = true, trailing = false } = options;

  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      let timeoutId: Timer | null = null;
      let lastValue: T | undefined;
      let hasPending = false;

      // A value that arrives while no window is open opens a window of `ms`.
      // `leading` emits that value at once; `trailing` emits the latest value
      // received during the window when it closes, which opens the next window.
      const openWindow = () => {
        timeoutId = setTimer(closeWindow, ms);
      };
      const closeWindow = () => {
        timeoutId = null;
        if (trailing && hasPending) {
          hasPending = false;
          output.next(lastValue as T);
          openWindow();
        }
      };
      const clear = () => {
        if (timeoutId) {
          clearTimer(timeoutId);
          timeoutId = null;
        }
      };

      const unsubscribe = source.subscribe({
        next: (value) => {
          if (timeoutId === null) {
            if (leading) {
              output.next(value);
            } else if (trailing) {
              lastValue = value;
              hasPending = true;
            }
            openWindow();
          } else if (trailing) {
            lastValue = value;
            hasPending = true;
          }
        },
        error: (e) => {
          clear();
          output.error(e);
        },
        complete: () => {
          clear();
          if (trailing && hasPending) {
            hasPending = false;
            output.next(lastValue as T);
          }
          output.complete();
        },
      });

      return () => {
        unsubscribe();
        clear();
      };
    });
}

/**
 * Delay values by time.
 *
 * @typeParam T - Value type
 * @param ms - Delay time in milliseconds
 * @returns Operator
 */
export function delay<T>(ms: number): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      const timeouts = new Set<Timer>();

      const schedule = (fn: () => void) => {
        const id = setTimer(() => {
          timeouts.delete(id);
          fn();
        }, ms);
        timeouts.add(id);
      };
      const clear = () => {
        timeouts.forEach(clearTimer);
        timeouts.clear();
      };

      const unsubscribe = source.subscribe({
        next: (value) => schedule(() => output.next(value)),
        error: (e) => {
          clear();
          output.error(e);
        },
        complete: () => schedule(() => output.complete()),
      });

      return () => {
        unsubscribe();
        clear();
      };
    });
}

/**
 * Error if no value within time period.
 *
 * @typeParam T - Value type
 * @param ms - Timeout in milliseconds
 * @returns Operator
 */
export function timeout<T>(ms: number): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      let timeoutId: Timer | null = null;

      const clear = () => {
        if (timeoutId) {
          clearTimer(timeoutId);
          timeoutId = null;
        }
      };
      const resetTimeout = () => {
        clear();
        timeoutId = setTimer(() => {
          timeoutId = null;
          output.error(new Error(`Timeout: no value received within ${ms}ms`));
        }, ms);
      };

      resetTimeout();

      const unsubscribe = source.subscribe({
        next: (value) => {
          resetTimeout();
          output.next(value);
        },
        error: (e) => {
          clear();
          output.error(e);
        },
        complete: () => {
          clear();
          output.complete();
        },
      });

      return () => {
        unsubscribe();
        clear();
      };
    });
}

/**
 * Sample the latest value when sampler emits.
 *
 * @typeParam T - Value type
 * @param sampler - Sampler stream
 * @returns Operator
 */
export function sample<T>(sampler: Stream<unknown>): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      let latest: T | undefined;
      let hasValue = false;

      const unsubscribe = source.subscribe({
        next: (value) => {
          latest = value;
          hasValue = true;
        },
        error: (e) => output.error(e),
      });
      const unsubscribeSampler = sampler.subscribe({
        next: () => {
          if (hasValue) {
            output.next(latest as T);
          }
        },
        error: (e) => output.error(e),
        complete: () => output.complete(),
      });

      return () => {
        unsubscribe();
        unsubscribeSampler();
      };
    });
}

// ============ Combination Operators ============

/**
 * Combine each value of the source with the latest values of `others`.
 * Source values that arrive before every other stream has emitted are
 * dropped. Completes when the source completes; an error from any stream is
 * forwarded and ends the subscription.
 *
 * @example
 * ```typescript
 * pipe(click$, withLatestFrom(position$)) // emits [click, position]
 * ```
 */
export function withLatestFrom<T, O extends unknown[]>(
  ...others: { [K in keyof O]: Stream<O[K]> }
): Operator<T, [T, ...O]> {
  return (source: Stream<T>): Stream<[T, ...O]> =>
    derivedStream<[T, ...O]>((output) => {
      const latest: unknown[] = new Array(others.length);
      const hasValue: boolean[] = new Array<boolean>(others.length).fill(false);
      const unsubscribes: Array<() => void> = [];
      let stopped = false;
      const stop = () => {
        stopped = true;
        unsubscribes.forEach((unsubscribe) => unsubscribe());
      };
      const fail = (e: Error) => {
        stop();
        output.error(e);
      };
      const track = (unsubscribe: () => void) => {
        if (stopped) unsubscribe();
        else unsubscribes.push(unsubscribe);
      };

      others.forEach((other, index) => {
        track(
          other.subscribe({
            next: (value) => {
              latest[index] = value;
              hasValue[index] = true;
            },
            error: fail,
          })
        );
      });
      if (stopped) return;
      track(
        source.subscribe({
          next: (value) => {
            if (hasValue.every(Boolean)) {
              output.next([value, ...latest] as [T, ...O]);
            }
          },
          error: fail,
          complete: () => output.complete(),
        })
      );

      return stop;
    });
}

/**
 * Pair the n-th values of every stream into arrays. Completes when a
 * completed stream has no buffered value left (at once without streams); an
 * error from any stream is forwarded and ends the subscription.
 *
 * @example
 * ```typescript
 * zip(a$, b$).subscribe(([a, b]) => console.log(a, b));
 * ```
 */
export function zip<T extends unknown[]>(...streams: { [K in keyof T]: Stream<T[K]> }): Stream<T> {
  return derivedStream<T>((output) => {
    if (streams.length === 0) {
      output.complete();
      return;
    }
    const queues: unknown[][] = streams.map(() => []);
    const completed: boolean[] = streams.map(() => false);
    const unsubscribes: Array<() => void> = [];
    let stopped = false;
    const stop = () => {
      stopped = true;
      unsubscribes.forEach((unsubscribe) => unsubscribe());
    };
    const completeIfDrained = () => {
      if (!stopped && queues.some((queue, index) => completed[index] && queue.length === 0)) {
        stop();
        output.complete();
      }
    };

    streams.forEach((s, index) => {
      if (stopped) return;
      const unsubscribe = s.subscribe({
        next: (value) => {
          (queues[index] as unknown[]).push(value);
          if (queues.every((queue) => queue.length > 0)) {
            output.next(queues.map((queue) => queue.shift()) as T);
            completeIfDrained();
          }
        },
        error: (e) => {
          stop();
          output.error(e);
        },
        complete: () => {
          completed[index] = true;
          completeIfDrained();
        },
      });
      if (stopped) unsubscribe();
      else unsubscribes.push(unsubscribe);
    });

    return stop;
  });
}

/**
 * Mirror the first stream that emits, errors or completes; the others are
 * unsubscribed. Without streams it never emits (as in RxJS).
 *
 * @example
 * ```typescript
 * race(fast$, slow$).subscribe(console.log);
 * ```
 */
export function race<T>(...streams: Stream<T>[]): Stream<T> {
  return derivedStream<T>((output) => {
    let winner = -1;
    const unsubscribes: Array<(() => void) | null> = streams.map(() => null);
    const win = (index: number): boolean => {
      if (winner === -1) {
        winner = index;
        unsubscribes.forEach((unsubscribe, i) => {
          if (i !== index) unsubscribe?.();
        });
      }
      return winner === index;
    };

    streams.forEach((s, index) => {
      if (winner !== -1) return;
      const unsubscribe = s.subscribe({
        next: (value) => {
          if (win(index)) output.next(value);
        },
        error: (e) => {
          if (win(index)) output.error(e);
        },
        complete: () => {
          if (win(index)) output.complete();
        },
      });
      if (winner === -1 || winner === index) {
        unsubscribes[index] = unsubscribe;
      } else {
        unsubscribe();
      }
    });

    return () => unsubscribes.forEach((unsubscribe) => unsubscribe?.());
  });
}

/**
 * Emit the values of each stream in turn, subscribing to the next one when
 * the previous one completes. Pulse streams are hot: values a later stream
 * emits before its turn are not seen. An error is forwarded and ends the
 * subscription; completes after the last stream (at once without streams).
 *
 * @example
 * ```typescript
 * concat(intro$, main$).subscribe(console.log);
 * ```
 */
export function concat<T>(...streams: Stream<T>[]): Stream<T> {
  return derivedStream<T>((output) => {
    let index = 0;
    let unsubscribe: (() => void) | null = null;
    let stopped = false;
    let subscribing = false;

    const subscribeNext = () => {
      subscribing = true;
      try {
        while (!stopped) {
          if (index >= streams.length) {
            output.complete();
            return;
          }
          const current = streams[index++] as Stream<T>;
          let done = false;
          const unsubscribeCurrent = current.subscribe({
            next: (value) => output.next(value),
            error: (e) => {
              stopped = true;
              unsubscribe?.();
              unsubscribe = null;
              output.error(e);
            },
            complete: () => {
              done = true;
              // A synchronous completion is handled by the loop below.
              if (!subscribing) {
                unsubscribe?.();
                unsubscribe = null;
                subscribeNext();
              }
            },
          });
          if (!done && !stopped) {
            unsubscribe = unsubscribeCurrent;
            return;
          }
          unsubscribeCurrent();
        }
      } finally {
        subscribing = false;
      }
    };

    subscribeNext();

    return () => {
      stopped = true;
      unsubscribe?.();
      unsubscribe = null;
    };
  });
}

/**
 * Wait for every stream to complete, then emit an array with the last value
 * of each and complete. Completes without emitting if a stream completes
 * without a value; an error is forwarded and ends the subscription. Without
 * streams it completes at once.
 *
 * @example
 * ```typescript
 * forkJoin(user$, settings$).subscribe(([user, settings]) => render(user, settings));
 * ```
 */
export function forkJoin<T extends unknown[]>(
  ...streams: { [K in keyof T]: Stream<T[K]> }
): Stream<T> {
  return derivedStream<T>((output) => {
    if (streams.length === 0) {
      output.complete();
      return;
    }
    const last: unknown[] = new Array(streams.length);
    const hasValue: boolean[] = new Array<boolean>(streams.length).fill(false);
    let remaining = streams.length;
    let finished = false;
    const unsubscribes: Array<() => void> = [];
    const stop = () => unsubscribes.forEach((unsubscribe) => unsubscribe());

    streams.forEach((s, index) => {
      if (finished) return;
      const unsubscribe = s.subscribe({
        next: (value) => {
          last[index] = value;
          hasValue[index] = true;
        },
        error: (e) => {
          finished = true;
          stop();
          output.error(e);
        },
        complete: () => {
          if (finished) return;
          if (!hasValue[index]) {
            finished = true;
            stop();
            output.complete();
            return;
          }
          remaining--;
          if (remaining === 0) {
            finished = true;
            output.next([...last] as T);
            output.complete();
          }
        },
      });
      if (finished) unsubscribe();
      else unsubscribes.push(unsubscribe);
    });

    return stop;
  });
}

// ============ Higher-Order Operators ============

/**
 * Map to inner stream and switch to it (cancel previous).
 *
 * @typeParam T - Input type
 * @typeParam R - Output type
 * @param fn - Function returning inner stream
 * @returns Operator
 */
export function switchMap<T, R>(fn: (value: T) => StreamInput<R>): Operator<T, R> {
  return (source: Stream<T>): Stream<R> =>
    derivedStream<R>((output) => {
      let innerUnsubscribe: (() => void) | null = null;
      let innerActive = false;
      let outerCompleted = false;

      const unsubscribe = source.subscribe({
        next: (value) => {
          innerUnsubscribe?.();
          innerUnsubscribe = null;
          try {
            const inner = fromInput(fn(value));
            innerActive = true;
            const unsubscribeInner = inner.subscribe({
              next: (v) => output.next(v),
              error: (e) => output.error(e),
              complete: () => {
                innerActive = false;
                if (outerCompleted) {
                  output.complete();
                }
              },
            });
            if (innerActive) {
              innerUnsubscribe = unsubscribeInner;
            }
          } catch (err) {
            innerActive = false;
            output.error(err as Error);
          }
        },
        error: (e) => output.error(e),
        complete: () => {
          outerCompleted = true;
          if (!innerActive) {
            output.complete();
          }
        },
      });

      return () => {
        unsubscribe();
        innerUnsubscribe?.();
      };
    });
}

/**
 * Map to inner stream and merge all values.
 *
 * @typeParam T - Input type
 * @typeParam R - Output type
 * @param fn - Function returning inner stream
 * @returns Operator
 */
export function mergeMap<T, R>(fn: (value: T) => StreamInput<R>): Operator<T, R> {
  return (source: Stream<T>): Stream<R> =>
    derivedStream<R>((output) => {
      const innerSubscriptions = new Set<() => void>();
      let activeInners = 0;
      let outerCompleted = false;

      const unsubscribe = source.subscribe({
        next: (value) => {
          try {
            const inner = fromInput(fn(value));
            activeInners++;
            let done = false;
            const unsubscribeInner = inner.subscribe({
              next: (v) => output.next(v),
              error: (e) => output.error(e),
              complete: () => {
                done = true;
                activeInners--;
                innerSubscriptions.delete(unsubscribeInner);
                if (outerCompleted && activeInners === 0) {
                  output.complete();
                }
              },
            });
            if (!done) {
              innerSubscriptions.add(unsubscribeInner);
            }
          } catch (err) {
            output.error(err as Error);
          }
        },
        error: (e) => output.error(e),
        complete: () => {
          outerCompleted = true;
          if (activeInners === 0) {
            output.complete();
          }
        },
      });

      return () => {
        unsubscribe();
        innerSubscriptions.forEach((unsubscribeInner) => unsubscribeInner());
        innerSubscriptions.clear();
      };
    });
}

/** @alias mergeMap */
export const flatMap = mergeMap;

/**
 * Map to inner stream and concat (queue).
 *
 * @typeParam T - Input type
 * @typeParam R - Output type
 * @param fn - Function returning inner stream
 * @returns Operator
 */
export function concatMap<T, R>(fn: (value: T) => StreamInput<R>): Operator<T, R> {
  return (source: Stream<T>): Stream<R> =>
    derivedStream<R>((output) => {
      const queue: T[] = [];
      let isProcessing = false;
      let outerCompleted = false;
      let innerUnsubscribe: (() => void) | null = null;

      const processNext = () => {
        if (isProcessing || queue.length === 0) {
          if (outerCompleted && queue.length === 0 && !isProcessing) {
            output.complete();
          }
          return;
        }

        isProcessing = true;
        const value = queue.shift() as T;

        try {
          const inner = fromInput(fn(value));
          let done = false;
          const unsubscribeInner = inner.subscribe({
            next: (v) => output.next(v),
            error: (e) => output.error(e),
            complete: () => {
              done = true;
              innerUnsubscribe = null;
              isProcessing = false;
              processNext();
            },
          });
          if (!done) {
            innerUnsubscribe = unsubscribeInner;
          }
        } catch (err) {
          output.error(err as Error);
          isProcessing = false;
          processNext();
        }
      };

      const unsubscribe = source.subscribe({
        next: (value) => {
          queue.push(value);
          processNext();
        },
        error: (e) => output.error(e),
        complete: () => {
          outerCompleted = true;
          if (queue.length === 0 && !isProcessing) {
            output.complete();
          }
        },
      });

      return () => {
        unsubscribe();
        innerUnsubscribe?.();
        queue.length = 0;
      };
    });
}

/**
 * Map to inner stream but ignore until complete.
 *
 * @typeParam T - Input type
 * @typeParam R - Output type
 * @param fn - Function returning inner stream
 * @returns Operator
 */
export function exhaustMap<T, R>(fn: (value: T) => StreamInput<R>): Operator<T, R> {
  return (source: Stream<T>): Stream<R> =>
    derivedStream<R>((output) => {
      let innerUnsubscribe: (() => void) | null = null;
      let isExhausted = false;
      let outerCompleted = false;

      const unsubscribe = source.subscribe({
        next: (value) => {
          if (isExhausted) return;

          try {
            const inner = fromInput(fn(value));
            isExhausted = true;
            const unsubscribeInner = inner.subscribe({
              next: (v) => output.next(v),
              error: (e) => output.error(e),
              complete: () => {
                isExhausted = false;
                innerUnsubscribe = null;
                if (outerCompleted) {
                  output.complete();
                }
              },
            });
            if (isExhausted) {
              innerUnsubscribe = unsubscribeInner;
            }
          } catch (err) {
            output.error(err as Error);
          }
        },
        error: (e) => output.error(e),
        complete: () => {
          outerCompleted = true;
          if (!isExhausted) {
            output.complete();
          }
        },
      });

      return () => {
        unsubscribe();
        innerUnsubscribe?.();
      };
    });
}

// ============ Error Handling Operators ============

/**
 * Catch errors and optionally return fallback stream.
 *
 * @typeParam T - Value type
 * @param fn - Error handler returning fallback stream
 * @returns Operator
 */
export function catchError<T>(fn: (error: Error) => Stream<T>): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      let fallbackUnsubscribe: (() => void) | null = null;

      const unsubscribe = source.subscribe({
        next: (value) => output.next(value),
        error: (e) => {
          try {
            const fallback = fn(e);
            fallbackUnsubscribe = fallback.subscribe({
              next: (v) => output.next(v),
              error: (err) => output.error(err),
              complete: () => output.complete(),
            });
          } catch (err) {
            output.error(err as Error);
          }
        },
        complete: () => output.complete(),
      });

      return () => {
        unsubscribe();
        fallbackUnsubscribe?.();
      };
    });
}

/**
 * Retry on error: subscribe to the source again, up to `count` times.
 *
 * Each attempt is one subscription to the source and counts at most one
 * failure (its first error; later events of a failed attempt are ignored).
 * The next attempt starts after a macrotask. An operator chain starts a fresh
 * run on every attempt; a plain `stream()` that has errored replays its error
 * to every subscriber, so each attempt fails once until the retries are used
 * up and the last error is forwarded.
 *
 * @typeParam T - Value type
 * @param count - Number of retries
 * @returns Operator
 */
export function retry<T>(count: number): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      let retries = 0;
      let unsubscribe: (() => void) | null = null;
      let retryTimer: ReturnType<typeof setTimeout> | null = null;

      // Each attempt is one subscription to the source. Its first error ends the
      // attempt (later events of that attempt are ignored) and counts as one
      // failure; the next attempt subscribes again after a macrotask, so an
      // error the source replays to every subscriber fails each attempt once.
      const attempt = () => {
        let failed = false;
        const unsubscribeAttempt = source.subscribe({
          next: (value) => {
            if (!failed) output.next(value);
          },
          error: (e) => {
            if (failed) return;
            failed = true;
            unsubscribe?.();
            unsubscribe = null;
            if (retries < count) {
              retries++;
              retryTimer = setTimeout(() => {
                retryTimer = null;
                attempt();
              }, 0);
            } else {
              output.error(e);
            }
          },
          complete: () => {
            if (!failed) output.complete();
          },
        });
        if (failed) {
          // Failed synchronously while subscribing (replayed error).
          unsubscribeAttempt();
        } else {
          unsubscribe = unsubscribeAttempt;
        }
      };

      attempt();

      return () => {
        if (retryTimer) {
          clearTimeout(retryTimer);
          retryTimer = null;
        }
        unsubscribe?.();
        unsubscribe = null;
      };
    });
}

/**
 * Retry based on condition.
 *
 * @typeParam T - Value type
 * @param fn - Function returning stream to retry
 * @returns Operator
 */
export function retryWhen<T>(fn: (errors: Stream<Error>) => Stream<unknown>): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      const errorSubject = stream<Error>();
      let shouldRetry = true;
      let unsubscribe: (() => void) | null = null;

      const subscribe = () => {
        unsubscribe?.();
        unsubscribe = source.subscribe({
          next: (value) => output.next(value),
          error: (e) => {
            errorSubject.next(e);
          },
          complete: () => {
            shouldRetry = false;
            output.complete();
          },
        });
      };

      const retryNotifier = fn(errorSubject);
      const unsubscribeNotifier = retryNotifier.subscribe({
        next: () => {
          if (shouldRetry) {
            subscribe();
          }
        },
        error: (e) => output.error(e),
      });

      subscribe();

      return () => {
        unsubscribe?.();
        unsubscribeNotifier();
        errorSubject.dispose();
      };
    });
}

// ============ Utility Operators ============

/**
 * Side effect without modifying stream.
 *
 * @typeParam T - Value type
 * @param fn - Side effect function
 * @returns Operator
 */
export function tap<T>(fn: (value: T) => void): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      return source.subscribe({
        next: (value) => {
          try {
            fn(value);
          } catch (err) {
            console.error('Tap error:', err);
          }
          output.next(value);
        },
        error: (e) => output.error(e),
        complete: () => output.complete(),
      });
    });
}

/**
 * Run function on completion or error.
 *
 * @typeParam T - Value type
 * @param fn - Finalize function
 * @returns Operator
 */
export function finalize<T>(fn: () => void): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      return source.subscribe({
        next: (value) => output.next(value),
        error: (e) => {
          try {
            fn();
          } catch (err) {
            console.error('Finalize error:', err);
          }
          output.error(e);
        },
        complete: () => {
          try {
            fn();
          } catch (err) {
            console.error('Finalize error:', err);
          }
          output.complete();
        },
      });
    });
}

/**
 * Emit default if stream completes without emitting.
 *
 * @typeParam T - Value type
 * @param value - Default value
 * @returns Operator
 */
export function defaultIfEmpty<T>(value: T): Operator<T, T> {
  return (source: Stream<T>): Stream<T> =>
    derivedStream<T>((output) => {
      let hasValue = false;

      return source.subscribe({
        next: (v) => {
          hasValue = true;
          output.next(v);
        },
        error: (e) => output.error(e),
        complete: () => {
          if (!hasValue) {
            output.next(value);
          }
          output.complete();
        },
      });
    });
}

/**
 * Check if all values pass predicate.
 *
 * @typeParam T - Value type
 * @param predicate - Predicate function
 * @returns Operator
 */
export function every<T>(predicate: (value: T) => boolean): Operator<T, boolean> {
  return (source: Stream<T>): Stream<boolean> =>
    derivedStream<boolean>((output) => {
      return source.subscribe({
        next: (value) => {
          if (!predicate(value)) {
            output.next(false);
            output.complete();
          }
        },
        error: (e) => output.error(e),
        complete: () => {
          output.next(true);
          output.complete();
        },
      });
    });
}

/**
 * Check if any value passes predicate.
 *
 * @typeParam T - Value type
 * @param predicate - Predicate function
 * @returns Operator
 */
export function some<T>(predicate: (value: T) => boolean): Operator<T, boolean> {
  return (source: Stream<T>): Stream<boolean> =>
    derivedStream<boolean>((output) => {
      return source.subscribe({
        next: (value) => {
          if (predicate(value)) {
            output.next(true);
            output.complete();
          }
        },
        error: (e) => output.error(e),
        complete: () => {
          output.next(false);
          output.complete();
        },
      });
    });
}

/**
 * Count number of emissions.
 *
 * @typeParam T - Value type
 * @returns Operator
 */
export function count<T>(): Operator<T, number> {
  return (source: Stream<T>): Stream<number> =>
    derivedStream<number>((output) => {
      let counter = 0;

      return source.subscribe({
        next: () => counter++,
        error: (e) => output.error(e),
        complete: () => {
          output.next(counter);
          output.complete();
        },
      });
    });
}

/**
 * Find first value matching predicate.
 *
 * @typeParam T - Value type
 * @param predicate - Predicate function
 * @returns Operator
 */
export function find<T>(predicate: (value: T) => boolean): Operator<T, T | undefined> {
  return (source: Stream<T>): Stream<T | undefined> =>
    derivedStream<T | undefined>((output) => {
      return source.subscribe({
        next: (value) => {
          if (predicate(value)) {
            output.next(value);
            output.complete();
          }
        },
        error: (e) => output.error(e),
        complete: () => {
          output.next(undefined);
          output.complete();
        },
      });
    });
}

/**
 * Check if stream emits no values.
 *
 * @typeParam T - Value type
 * @returns Operator
 */
export function isEmpty<T>(): Operator<T, boolean> {
  return (source: Stream<T>): Stream<boolean> =>
    derivedStream<boolean>((output) => {
      return source.subscribe({
        next: () => {
          output.next(false);
          output.complete();
        },
        error: (e) => output.error(e),
        complete: () => {
          output.next(true);
          output.complete();
        },
      });
    });
}

/**
 * Operators plugin for the Pulse kernel.
 */
export const OperatorsPlugin = {
  name: 'operators',
  version: '1.0.0',

  install(): void {
    // Operators are stateless
  },

  onDestroy(): void {
    // No cleanup needed
  },
};
