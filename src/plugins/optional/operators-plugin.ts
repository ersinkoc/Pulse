/**
 * @fileoverview Stream operators - RxJS-compatible operators
 * @module @oxog/pulse/operators
 */

import type { Stream, Operator } from '../../types';
import { stream } from '../core/stream-plugin';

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
  return (source: Stream<T>): Stream<R> => {
    const output = stream<R>();
    source.subscribe({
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
    return output;
  };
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
  return (source: Stream<T>): Stream<R> => {
    const output = stream<R>();
    let acc = seed;
    let hasEmittedSeed = false;

    const emitSeed = () => {
      if (!hasEmittedSeed) {
        hasEmittedSeed = true;
        output.next(acc);
      }
    };

    source.subscribe({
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

    return output;
  };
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
  return (source: Stream<T>): Stream<R> => {
    const output = stream<R>();
    let acc = seed;

    source.subscribe({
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

    return output;
  };
}

/**
 * Buffer values until buffer size is reached.
 *
 * @typeParam T - Value type
 * @param count - Buffer size
 * @returns Operator
 */
export function buffer<T>(count: number): Operator<T, T[]> {
  return (source: Stream<T>): Stream<T[]> => {
    const output = stream<T[]>();
    let buf: T[] = [];

    source.subscribe({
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

    return output;
  };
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
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();

    source.subscribe({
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

    return output;
  };
}

/**
 * Take only the first N values.
 *
 * @typeParam T - Value type
 * @param count - Number of values to take
 * @returns Operator
 */
export function take<T>(count: number): Operator<T, T> {
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    let taken = 0;
    let unsubscribe: (() => void) | null = null;

    unsubscribe = source.subscribe({
      next: (value) => {
        if (taken < count) {
          output.next(value);
          taken++;
          if (taken >= count) {
            output.complete();
            unsubscribe?.();
          }
        }
      },
      error: (e) => output.error(e),
      complete: () => output.complete(),
    });

    return output;
  };
}

/**
 * Skip the first N values.
 *
 * @typeParam T - Value type
 * @param count - Number of values to skip
 * @returns Operator
 */
export function skip<T>(count: number): Operator<T, T> {
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    let skipped = 0;

    source.subscribe({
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

    return output;
  };
}

/**
 * Take values while predicate is true.
 *
 * @typeParam T - Value type
 * @param predicate - Predicate function
 * @returns Operator
 */
export function takeWhile<T>(predicate: (value: T) => boolean): Operator<T, T> {
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    let unsubscribe: (() => void) | null = null;

    unsubscribe = source.subscribe({
      next: (value) => {
        try {
          if (predicate(value)) {
            output.next(value);
          } else {
            output.complete();
            unsubscribe?.();
          }
        } catch (err) {
          output.error(err as Error);
        }
      },
      error: (e) => output.error(e),
      complete: () => output.complete(),
    });

    return output;
  };
}

/**
 * Skip values while predicate is true.
 *
 * @typeParam T - Value type
 * @param predicate - Predicate function
 * @returns Operator
 */
export function skipWhile<T>(predicate: (value: T) => boolean): Operator<T, T> {
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    let skipping = true;

    source.subscribe({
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

    return output;
  };
}

/**
 * Take values until notifier emits.
 *
 * @typeParam T - Value type
 * @param notifier - Notifier stream
 * @returns Operator
 */
export function takeUntil<T>(notifier: Stream<unknown>): Operator<T, T> {
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    let unsubscribe: (() => void) | null = null;
    let unsubscribeNotifier: (() => void) | null = null;

    const cleanup = () => {
      unsubscribe?.();
      unsubscribeNotifier?.();
    };

    unsubscribeNotifier = notifier.subscribe({
      next: () => {
        output.complete();
        cleanup();
      },
    });

    unsubscribe = source.subscribe({
      next: (value) => output.next(value),
      error: (e) => output.error(e),
      complete: () => {
        cleanup();
        output.complete();
      },
    });

    return output;
  };
}

/**
 * Skip values until notifier emits.
 *
 * @typeParam T - Value type
 * @param notifier - Notifier stream
 * @returns Operator
 */
export function skipUntil<T>(notifier: Stream<unknown>): Operator<T, T> {
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    let skipping = true;

    notifier.subscribe({
      next: () => {
        skipping = false;
      },
    });

    source.subscribe({
      next: (value) => {
        if (!skipping) {
          output.next(value);
        }
      },
      error: (e) => output.error(e),
      complete: () => output.complete(),
    });

    return output;
  };
}

/**
 * Filter out duplicate values.
 *
 * @typeParam T - Value type
 * @returns Operator
 */
export function distinct<T>(): Operator<T, T> {
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    const seen = new Set<T>();

    source.subscribe({
      next: (value) => {
        if (!seen.has(value)) {
          seen.add(value);
          output.next(value);
        }
      },
      error: (e) => output.error(e),
      complete: () => output.complete(),
    });

    return output;
  };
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
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    let hasValue = false;
    let lastValue: T | undefined;

    source.subscribe({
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

    return output;
  };
}

// ============ Timing Operators ============

/**
 * Debounce values by time.
 *
 * @typeParam T - Value type
 * @param ms - Debounce time in milliseconds
 * @returns Operator
 */
export function debounce<T>(ms: number): Operator<T, T> {
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let lastValue: T | undefined;
    let hasValue = false;

    source.subscribe({
      next: (value) => {
        lastValue = value;
        hasValue = true;
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        timeoutId = setTimeout(() => {
          if (hasValue) {
            output.next(lastValue as T);
            hasValue = false;
          }
          timeoutId = null;
        }, ms);
      },
      error: (e) => {
        if (timeoutId) clearTimeout(timeoutId);
        output.error(e);
      },
      complete: () => {
        if (timeoutId) {
          clearTimeout(timeoutId);
          if (hasValue) {
            output.next(lastValue as T);
          }
        }
        output.complete();
      },
    });

    return output;
  };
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

  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    let lastTime = 0;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let lastValue: T | undefined;
    let hasPending = false;

    const emit = (value: T) => {
      output.next(value);
      lastTime = Date.now();
      hasPending = false;
    };

    const scheduleTrailing = () => {
      if (trailing && hasPending) {
        timeoutId = setTimeout(() => {
          if (hasPending) {
            emit(lastValue as T);
          }
          timeoutId = null;
        }, ms - (Date.now() - lastTime));
      }
    };

    source.subscribe({
      next: (value) => {
        lastValue = value;
        hasPending = true;

        const now = Date.now();
        const elapsed = now - lastTime;

        if (elapsed >= ms) {
          if (leading) {
            emit(value);
          }
          if (timeoutId) {
            clearTimeout(timeoutId);
            timeoutId = null;
          }
        } else if (!timeoutId && trailing) {
          scheduleTrailing();
        }
      },
      error: (e) => {
        if (timeoutId) clearTimeout(timeoutId);
        output.error(e);
      },
      complete: () => {
        if (timeoutId) {
          clearTimeout(timeoutId);
          if (trailing && hasPending) {
            output.next(lastValue as T);
          }
        }
        output.complete();
      },
    });

    return output;
  };
}

/**
 * Delay values by time.
 *
 * @typeParam T - Value type
 * @param ms - Delay time in milliseconds
 * @returns Operator
 */
export function delay<T>(ms: number): Operator<T, T> {
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    const timeouts: ReturnType<typeof setTimeout>[] = [];

    source.subscribe({
      next: (value) => {
        const id = setTimeout(() => {
          output.next(value);
          const idx = timeouts.indexOf(id);
          if (idx >= 0) timeouts.splice(idx, 1);
        }, ms);
        timeouts.push(id);
      },
      error: (e) => {
        timeouts.forEach(clearTimeout);
        output.error(e);
      },
      complete: () => {
        setTimeout(() => output.complete(), ms);
      },
    });

    return output;
  };
}

/**
 * Error if no value within time period.
 *
 * @typeParam T - Value type
 * @param ms - Timeout in milliseconds
 * @returns Operator
 */
export function timeout<T>(ms: number): Operator<T, T> {
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let completed = false;

    const resetTimeout = () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        if (!completed) {
          output.error(new Error(`Timeout: no value received within ${ms}ms`));
        }
      }, ms);
    };

    resetTimeout();

    source.subscribe({
      next: (value) => {
        if (!completed) {
          resetTimeout();
          output.next(value);
        }
      },
      error: (e) => {
        if (timeoutId) clearTimeout(timeoutId);
        output.error(e);
      },
      complete: () => {
        completed = true;
        if (timeoutId) clearTimeout(timeoutId);
        output.complete();
      },
    });

    return output;
  };
}

/**
 * Sample the latest value when sampler emits.
 *
 * @typeParam T - Value type
 * @param sampler - Sampler stream
 * @returns Operator
 */
export function sample<T>(sampler: Stream<unknown>): Operator<T, T> {
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    let latest: T | undefined;
    let hasValue = false;

    source.subscribe({
      next: (value) => {
        latest = value;
        hasValue = true;
      },
      error: (e) => output.error(e),
    });

    sampler.subscribe({
      next: () => {
        if (hasValue) {
          output.next(latest as T);
        }
      },
      error: (e) => output.error(e),
      complete: () => output.complete(),
    });

    return output;
  };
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
export function switchMap<T, R>(fn: (value: T) => Stream<R>): Operator<T, R> {
  return (source: Stream<T>): Stream<R> => {
    const output = stream<R>();
    let innerUnsubscribe: (() => void) | null = null;
    let completed = false;
    let outerCompleted = false;

    source.subscribe({
      next: (value) => {
        innerUnsubscribe?.();

        try {
          const inner = fn(value);
          innerUnsubscribe = inner.subscribe({
            next: (v) => output.next(v),
            error: (e) => output.error(e),
            complete: () => {
              innerUnsubscribe = null;
              if (outerCompleted && !completed) {
                completed = true;
                output.complete();
              }
            },
          });
        } catch (err) {
          output.error(err as Error);
        }
      },
      error: (e) => output.error(e),
      complete: () => {
        outerCompleted = true;
        if (!innerUnsubscribe) {
          completed = true;
          output.complete();
        }
      },
    });

    return output;
  };
}

/**
 * Map to inner stream and merge all values.
 *
 * @typeParam T - Input type
 * @typeParam R - Output type
 * @param fn - Function returning inner stream
 * @returns Operator
 */
export function mergeMap<T, R>(fn: (value: T) => Stream<R>): Operator<T, R> {
  return (source: Stream<T>): Stream<R> => {
    const output = stream<R>();
    const innerSubscriptions: (() => void)[] = [];
    let activeInners = 0;
    let outerCompleted = false;

    source.subscribe({
      next: (value) => {
        try {
          const inner = fn(value);
          activeInners++;

          const unsub = inner.subscribe({
            next: (v) => output.next(v),
            error: (e) => output.error(e),
            complete: () => {
              activeInners--;
              const idx = innerSubscriptions.indexOf(unsub);
              if (idx >= 0) innerSubscriptions.splice(idx, 1);
              if (outerCompleted && activeInners === 0) {
                output.complete();
              }
            },
          });

          innerSubscriptions.push(unsub);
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

    return output;
  };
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
export function concatMap<T, R>(fn: (value: T) => Stream<R>): Operator<T, R> {
  return (source: Stream<T>): Stream<R> => {
    const output = stream<R>();
    const queue: T[] = [];
    let isProcessing = false;
    let outerCompleted = false;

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
        const inner = fn(value);
        inner.subscribe({
          next: (v) => output.next(v),
          error: (e) => output.error(e),
          complete: () => {
            isProcessing = false;
            processNext();
          },
        });
      } catch (err) {
        output.error(err as Error);
        isProcessing = false;
        processNext();
      }
    };

    source.subscribe({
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

    return output;
  };
}

/**
 * Map to inner stream but ignore until complete.
 *
 * @typeParam T - Input type
 * @typeParam R - Output type
 * @param fn - Function returning inner stream
 * @returns Operator
 */
export function exhaustMap<T, R>(fn: (value: T) => Stream<R>): Operator<T, R> {
  return (source: Stream<T>): Stream<R> => {
    const output = stream<R>();
    let _innerUnsubscribe: (() => void) | null = null;
    let isExhausted = false;
    let outerCompleted = false;

    source.subscribe({
      next: (value) => {
        if (isExhausted) return;

        try {
          const inner = fn(value);
          isExhausted = true;
          _innerUnsubscribe = inner.subscribe({
            next: (v) => output.next(v),
            error: (e) => output.error(e),
            complete: () => {
              isExhausted = false;
              _innerUnsubscribe = null;
              if (outerCompleted) {
                output.complete();
              }
            },
          });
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

    return output;
  };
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
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();

    source.subscribe({
      next: (value) => output.next(value),
      error: (e) => {
        try {
          const fallback = fn(e);
          fallback.subscribe({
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

    return output;
  };
}

/**
 * Retry on error.
 *
 * @typeParam T - Value type
 * @param count - Number of retries
 * @returns Operator
 */
export function retry<T>(count: number): Operator<T, T> {
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    let retries = 0;
    let _unsubscribe: (() => void) | null = null;

    const doSubscribe = () => {
      _unsubscribe = source.subscribe({
        next: (value) => output.next(value),
        error: (e) => {
          if (retries < count) {
            retries++;
            setTimeout(() => {
              if (!output.disposed) {
                doSubscribe();
              }
            }, 0);
          } else {
            output.error(e);
          }
        },
        complete: () => output.complete(),
      });
    };

    doSubscribe();

    return output;
  };
}

/**
 * Retry based on condition.
 *
 * @typeParam T - Value type
 * @param fn - Function returning stream to retry
 * @returns Operator
 */
export function retryWhen<T>(fn: (errors: Stream<Error>) => Stream<unknown>): Operator<T, T> {
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    const errorSubject = stream<Error>();
    let shouldRetry = true;
    let unsubscribe: (() => void) | null = null;

    const retryNotifier = fn(errorSubject);
    retryNotifier.subscribe({
      next: () => {
        if (shouldRetry) {
          subscribe();
        }
      },
      error: (e) => output.error(e),
    });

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

    subscribe();

    return output;
  };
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
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();

    source.subscribe({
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

    return output;
  };
}

/**
 * Run function on completion or error.
 *
 * @typeParam T - Value type
 * @param fn - Finalize function
 * @returns Operator
 */
export function finalize<T>(fn: () => void): Operator<T, T> {
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();

    source.subscribe({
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

    return output;
  };
}

/**
 * Emit default if stream completes without emitting.
 *
 * @typeParam T - Value type
 * @param value - Default value
 * @returns Operator
 */
export function defaultIfEmpty<T>(value: T): Operator<T, T> {
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    let hasValue = false;

    source.subscribe({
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

    return output;
  };
}

/**
 * Check if all values pass predicate.
 *
 * @typeParam T - Value type
 * @param predicate - Predicate function
 * @returns Operator
 */
export function every<T>(predicate: (value: T) => boolean): Operator<T, boolean> {
  return (source: Stream<T>): Stream<boolean> => {
    const output = stream<boolean>();

    source.subscribe({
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

    return output;
  };
}

/**
 * Check if any value passes predicate.
 *
 * @typeParam T - Value type
 * @param predicate - Predicate function
 * @returns Operator
 */
export function some<T>(predicate: (value: T) => boolean): Operator<T, boolean> {
  return (source: Stream<T>): Stream<boolean> => {
    const output = stream<boolean>();

    source.subscribe({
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

    return output;
  };
}

/**
 * Count number of emissions.
 *
 * @typeParam T - Value type
 * @returns Operator
 */
export function count<T>(): Operator<T, number> {
  return (source: Stream<T>): Stream<number> => {
    const output = stream<number>();
    let counter = 0;

    source.subscribe({
      next: () => counter++,
      error: (e) => output.error(e),
      complete: () => {
        output.next(counter);
        output.complete();
      },
    });

    return output;
  };
}

/**
 * Find first value matching predicate.
 *
 * @typeParam T - Value type
 * @param predicate - Predicate function
 * @returns Operator
 */
export function find<T>(predicate: (value: T) => boolean): Operator<T, T | undefined> {
  return (source: Stream<T>): Stream<T | undefined> => {
    const output = stream<T | undefined>();

    source.subscribe({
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

    return output;
  };
}

/**
 * Check if stream emits no values.
 *
 * @typeParam T - Value type
 * @returns Operator
 */
export function isEmpty<T>(): Operator<T, boolean> {
  return (source: Stream<T>): Stream<boolean> => {
    const output = stream<boolean>();

    source.subscribe({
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

    return output;
  };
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
