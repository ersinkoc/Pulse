/**
 * @fileoverview Stream plugin - reactive streams with observable pattern
 * @module @oxog/pulse/plugins/core/stream-plugin
 */

import type {
  Stream,
  Observer,
  Operator,
  StreamOptions,
  PulsePlugin,
  Signal,
  StreamLifecycleEvent,
} from '../../types';
import { PulseError } from '../../errors';
import { addEventSink, emitEvent } from '../../core/events';

type SignalFactory = <T>(initialValue: T) => Signal<T>;
let _signalFactory: SignalFactory | null = null;

export function setSignalFactory(factory: SignalFactory): void {
  _signalFactory = factory;
}

let streamIdCounter = 0;

function emitStreamEvent(event: 'stream:create' | 'stream:complete', id: symbol): void {
  emitEvent(
    StreamPlugin,
    event,
    (): StreamLifecycleEvent => ({
      id,
      name: id.description ?? 'stream',
      timestamp: Date.now(),
    })
  );
}

function generateStreamId(): symbol {
  return Symbol(`stream-${++streamIdCounter}`);
}

/**
 * Connects a derived stream to its sources and returns the teardown that
 * releases them.
 * @internal
 */
export type StreamProducer<T> = (output: Stream<T>) => (() => void) | void;

/**
 * An observer's error() or complete() callback threw. Nobody can catch it (the
 * stream carries on with its other observers), so it is printed.
 */
function reportObserverError(callback: 'error' | 'complete', error: unknown): void {
  console.error(`[@oxog/pulse] stream observer ${callback}() failed:`, error);
}

class StreamImpl<T> implements Stream<T> {
  readonly id: symbol;
  private _disposed = false;
  private _completed = false;
  private _error: Error | null = null;

  // Derived streams (operator outputs) connect to their sources only while
  // they have subscribers.
  private producer: StreamProducer<T> | null = null;
  private teardown: (() => void) | null = null;
  private active = false;
  // Value delivered to each new subscriber first (signal.toStream()).
  private currentValue: (() => { value: T } | null) | null = null;

  private observers = new Set<Observer<T>>();
  private buffer: T[] = [];
  private bufferSize: number;

  constructor(private options: StreamOptions = {}) {
    this.id = generateStreamId();
    this.bufferSize = options.bufferSize ?? 0;
    emitStreamEvent('stream:create', this.id);
  }

  get disposed(): boolean {
    return this._disposed;
  }

  get completed(): boolean {
    return this._completed;
  }

  get hasError(): boolean {
    return this._error !== null;
  }

  next(value: T): void {
    if (this._disposed) {
      return;
    }

    if (this._completed) {
      return;
    }

    if (this.bufferSize > 0) {
      this.buffer.push(value);
      while (this.buffer.length > this.bufferSize) {
        this.buffer.shift();
      }
    }

    for (const observer of this.observers) {
      try {
        observer.next?.(value);
      } catch (err) {
        this.handleError(err as Error, observer);
      }
    }
  }

  error(err: Error): void {
    if (this._disposed || this._completed) {
      return;
    }

    this._error = err;

    for (const observer of this.observers) {
      try {
        observer.error?.(err);
      } catch (observerError) {
        reportObserverError('error', observerError);
      }
    }
  }

  complete(): void {
    if (this._disposed || this._completed) {
      return;
    }

    this._completed = true;
    emitStreamEvent('stream:complete', this.id);

    for (const observer of this.observers) {
      try {
        observer.complete?.();
      } catch (observerError) {
        reportObserverError('complete', observerError);
      }
    }

    // A completed stream no longer needs its sources.
    this.deactivate();
  }

  subscribe(observer: Observer<T> | ((value: T) => void)): () => void {
    if (this._disposed) {
      throw new PulseError('STREAM_ERROR', 'Cannot subscribe to disposed stream');
    }

    const obs: Observer<T> = typeof observer === 'function' ? { next: observer } : observer;
    this.observers.add(obs);

    for (const value of this.buffer) {
      try {
        obs.next?.(value);
      } catch (err) {
        this.handleError(err as Error, obs);
      }
    }

    const current = this.currentValue?.();
    if (current) {
      try {
        obs.next?.(current.value);
      } catch (err) {
        this.handleError(err as Error, obs);
      }
    }

    if (this._error) {
      try {
        obs.error?.(this._error);
      } catch (observerError) {
        reportObserverError('error', observerError);
      }
    }

    if (this._completed) {
      try {
        obs.complete?.();
      } catch (observerError) {
        reportObserverError('complete', observerError);
      }
    }

    this.activate();

    return () => {
      if (this.observers.delete(obs) && this.observers.size === 0) {
        this.deactivate();
        // The next subscriber starts a fresh run of a derived stream, without
        // the error of the previous run (this is what lets retry() recover).
        if (this.producer && !this._completed) {
          this._error = null;
        }
      }
    };
  }

  /**
   * Deliver `read()`'s value to every new subscriber before anything else,
   * like a BehaviorSubject; `read()` returns null when there is none.
   * @internal
   */
  setCurrentValue(read: () => { value: T } | null): void {
    this.currentValue = read;
  }

  /**
   * Make this a derived stream: `producer` connects it to its sources when it
   * gets its first subscriber and its teardown runs when the last subscriber
   * leaves, the stream completes or it is disposed.
   * @internal
   */
  setProducer(producer: StreamProducer<T>): void {
    this.producer = producer;
  }

  private activate(): void {
    if (
      !this.producer ||
      this.active ||
      this._completed ||
      this._disposed ||
      this.observers.size === 0
    ) {
      return;
    }
    this.active = true;
    const teardown = this.producer(this);
    if (this.active) {
      this.teardown = teardown ?? null;
    } else {
      // Completed or lost its subscribers while connecting.
      teardown?.();
    }
  }

  private deactivate(): void {
    if (!this.active) {
      return;
    }
    this.active = false;
    const teardown = this.teardown;
    this.teardown = null;
    teardown?.();
  }

  pipe<R>(operator: Operator<T, R>): Stream<R> {
    if (typeof operator !== 'function') {
      throw new PulseError('INVALID_OPERATOR', 'Operator must be a function');
    }

    return operator(this);
  }

  toSignal(initialValue: T): Signal<T> {
    if (!_signalFactory) {
      throw new PulseError(
        'SIGNAL_NOT_INITIALIZED',
        'Signal implementation not set. Import signal-plugin first.'
      );
    }
    const sig = _signalFactory(initialValue);

    const unsubscribe = this.subscribe({
      next: (value) => sig.set(value),
      error: (err) => console.error('Stream error in toSignal:', err),
    });

    const originalDispose = sig.dispose.bind(sig);
    sig.dispose = () => {
      unsubscribe();
      originalDispose();
    };

    return sig;
  }

  dispose(): void {
    if (this._disposed) {
      return;
    }

    this._disposed = true;
    this.observers.clear();
    this.buffer = [];
    this.deactivate();
  }

  private handleError(err: Error, observer?: Observer<T>): void {
    if (observer?.error) {
      try {
        observer.error(err);
      } catch (observerError) {
        reportObserverError('error', observerError);
      }
    } else {
      console.error('Stream error:', err);
    }
  }
}

/**
 * Create a reactive stream.
 *
 * @typeParam T - Value type
 * @param options - Stream options
 * @returns Stream instance
 *
 * @example
 * ```typescript
 * const click$ = stream<MouseEvent>();
 * click$.subscribe(e => console.log(e.clientX));
 * document.addEventListener('click', e => click$.next(e));
 * ```
 */
export function stream<T>(options?: StreamOptions): Stream<T> {
  return new StreamImpl<T>(options);
}

/**
 * Create a derived stream that subscribes to its sources lazily: `producer`
 * runs when the stream gets its first subscriber and the teardown it returns
 * runs when the last subscriber unsubscribes, the stream completes or it is
 * disposed. Used by `merge`, `combineLatest` and the operators.
 * @internal
 */
export function derivedStream<T>(producer: StreamProducer<T>): Stream<T> {
  const output = new StreamImpl<T>();
  output.setProducer(producer);
  return output;
}

/**
 * Functional pipe composition for streams.
 *
 * @typeParam T - Input type
 * @typeParam R - Output type
 * @param source - Source stream
 * @param operators - Operators to apply
 * @returns Transformed stream
 *
 * @example
 * ```typescript
 * const result$ = pipe(
 *   click$,
 *   map(e => e.clientX),
 *   filter(x => x > 100)
 * );
 * ```
 */
// Typed overloads (as in RxJS): each operator's input is the previous output,
// so operator callbacks and the result are typed without annotations.
export function pipe<T>(source: Stream<T>): Stream<T>;
export function pipe<T, A>(source: Stream<T>, op1: Operator<T, A>): Stream<A>;
export function pipe<T, A, B>(
  source: Stream<T>,
  op1: Operator<T, A>,
  op2: Operator<A, B>
): Stream<B>;
export function pipe<T, A, B, C>(
  source: Stream<T>,
  op1: Operator<T, A>,
  op2: Operator<A, B>,
  op3: Operator<B, C>
): Stream<C>;
export function pipe<T, A, B, C, D>(
  source: Stream<T>,
  op1: Operator<T, A>,
  op2: Operator<A, B>,
  op3: Operator<B, C>,
  op4: Operator<C, D>
): Stream<D>;
export function pipe<T, A, B, C, D, E>(
  source: Stream<T>,
  op1: Operator<T, A>,
  op2: Operator<A, B>,
  op3: Operator<B, C>,
  op4: Operator<C, D>,
  op5: Operator<D, E>
): Stream<E>;
export function pipe<T, A, B, C, D, E, F>(
  source: Stream<T>,
  op1: Operator<T, A>,
  op2: Operator<A, B>,
  op3: Operator<B, C>,
  op4: Operator<C, D>,
  op5: Operator<D, E>,
  op6: Operator<E, F>
): Stream<F>;
export function pipe<T, A, B, C, D, E, F, G>(
  source: Stream<T>,
  op1: Operator<T, A>,
  op2: Operator<A, B>,
  op3: Operator<B, C>,
  op4: Operator<C, D>,
  op5: Operator<D, E>,
  op6: Operator<E, F>,
  op7: Operator<F, G>
): Stream<G>;
export function pipe<T, A, B, C, D, E, F, G, H>(
  source: Stream<T>,
  op1: Operator<T, A>,
  op2: Operator<A, B>,
  op3: Operator<B, C>,
  op4: Operator<C, D>,
  op5: Operator<D, E>,
  op6: Operator<E, F>,
  op7: Operator<F, G>,
  op8: Operator<G, H>
): Stream<H>;
export function pipe<T, A, B, C, D, E, F, G, H, I>(
  source: Stream<T>,
  op1: Operator<T, A>,
  op2: Operator<A, B>,
  op3: Operator<B, C>,
  op4: Operator<C, D>,
  op5: Operator<D, E>,
  op6: Operator<E, F>,
  op7: Operator<F, G>,
  op8: Operator<G, H>,
  op9: Operator<H, I>
): Stream<I>;
/** Any number of operators, with explicitly given input/output types. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- operators chain heterogeneous element types
export function pipe<T, R>(source: Stream<T>, ...operators: Operator<any, any>[]): Stream<R>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- operators chain heterogeneous element types
export function pipe(source: Stream<unknown>, ...operators: Operator<any, any>[]): Stream<unknown> {
  let current: Stream<unknown> = source;

  for (const operator of operators) {
    if (typeof operator !== 'function') {
      throw new PulseError('INVALID_OPERATOR', 'Operator must be a function');
    }
    current = operator(current);
  }

  return current;
}

/**
 * Merge multiple streams into one.
 *
 * @typeParam T - Value type
 * @param streams - Streams to merge
 * @returns Merged stream
 *
 * @example
 * ```typescript
 * const merged$ = merge(click$, scroll$);
 * merged$.subscribe(value => console.log(value));
 * ```
 */
export function merge<T>(...streams: Stream<T>[]): Stream<T> {
  return derivedStream<T>((output) => {
    let remaining = streams.length;
    if (remaining === 0) {
      output.complete();
      return;
    }

    const unsubscribes = streams.map((s) =>
      s.subscribe({
        next: (v) => output.next(v),
        error: (e) => output.error(e),
        complete: () => {
          // Complete the output once every source has completed.
          remaining--;
          if (remaining === 0) {
            output.complete();
          }
        },
      })
    );

    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  });
}

/**
 * Combine latest values from multiple streams.
 *
 * @typeParam T - Tuple of stream value types
 * @param streams - Streams to combine
 * @returns Stream of combined values
 *
 * @example
 * ```typescript
 * const combined$ = combineLatest(a$, b$);
 * combined$.subscribe(([a, b]) => console.log(a, b));
 * ```
 */
export function combineLatest<T extends unknown[]>(
  ...streams: { [K in keyof T]: Stream<T[K]> }
): Stream<T> {
  return derivedStream<T>((output) => {
    const latest: unknown[] = new Array(streams.length);
    const hasValue = new Array(streams.length).fill(false);
    let completeCount = 0;

    const unsubscribes = streams.map((s, index) =>
      s.subscribe({
        next: (value) => {
          latest[index] = value;
          hasValue[index] = true;

          if (hasValue.every(Boolean)) {
            output.next([...latest] as T);
          }
        },
        error: (e) => output.error(e),
        complete: () => {
          completeCount++;
          if (completeCount === streams.length) {
            output.complete();
          }
        },
      })
    );

    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  });
}

/**
 * Stream plugin for the Pulse kernel.
 */
export const StreamPlugin: PulsePlugin = {
  name: 'stream',
  version: '1.0.0',

  install(kernel): void {
    // stream:create / stream:complete are emitted on this kernel for every
    // stream from now on.
    addEventSink(kernel, StreamPlugin);
  },

  onDestroy(): void {
    resetStreamState();
  },
};

/**
 * Reset stream plugin state (for testing).
 */
export function resetStreamState(): void {
  streamIdCounter = 0;
}

export { StreamImpl };
