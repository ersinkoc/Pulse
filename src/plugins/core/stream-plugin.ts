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
} from '../../types';
import { PulseError } from '../../errors';

type SignalFactory = <T>(initialValue: T) => Signal<T>;
let _signalFactory: SignalFactory | null = null;

export function setSignalFactory(factory: SignalFactory): void {
  _signalFactory = factory;
}

let streamIdCounter = 0;

function generateStreamId(): symbol {
  return Symbol(`stream-${++streamIdCounter}`);
}

class StreamImpl<T> implements Stream<T> {
  readonly id: symbol;
  private _disposed = false;
  private _completed = false;
  private _error: Error | null = null;

  private observers = new Set<Observer<T>>();
  private buffer: T[] = [];
  private bufferSize: number;

  constructor(private options: StreamOptions = {}) {
    this.id = generateStreamId();
    this.bufferSize = options.bufferSize ?? 0;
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
      } catch {
        // Ignore observer errors
      }
    }
  }

  complete(): void {
    if (this._disposed || this._completed) {
      return;
    }

    this._completed = true;

    for (const observer of this.observers) {
      try {
        observer.complete?.();
      } catch {
        // Ignore observer errors
      }
    }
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

    if (this._error) {
      try {
        obs.error?.(this._error);
      } catch {
        // Ignore
      }
    }

    if (this._completed) {
      try {
        obs.complete?.();
      } catch {
        // Ignore
      }
    }

    return () => {
      this.observers.delete(obs);
    };
  }

  pipe<R>(operator: Operator<T, R>): Stream<R> {
    if (typeof operator !== 'function') {
      throw new PulseError('INVALID_OPERATOR', 'Operator must be a function');
    }

    return operator(this);
  }

  toSignal(initialValue: T): Signal<T> {
    if (!_signalFactory) {
      throw new PulseError('SIGNAL_NOT_INITIALIZED', 'Signal implementation not set. Import signal-plugin first.');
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
  }

  private handleError(err: Error, observer?: Observer<T>): void {
    if (observer?.error) {
      try {
        observer.error(err);
      } catch {
        // Ignore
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
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- operators chain heterogeneous element types
export function pipe<T, R>(source: Stream<T>, ...operators: Operator<any, any>[]): Stream<R> {
  let current: Stream<unknown> = source as Stream<unknown>;

  for (const operator of operators) {
    if (typeof operator !== 'function') {
      throw new PulseError('INVALID_OPERATOR', 'Operator must be a function');
    }
    current = operator(current);
  }

  return current as Stream<R>;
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
  const output = stream<T>();

  for (const s of streams) {
    s.subscribe({
      next: (v) => output.next(v),
      error: (e) => output.error(e),
      complete: () => {
        // Only complete output when all sources complete
      },
    });
  }

  return output;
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
  const output = stream<T>();
  const latest: unknown[] = new Array(streams.length);
  const hasValue = new Array(streams.length).fill(false);
  let completeCount = 0;

  streams.forEach((s, index) => {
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
    });
  });

  return output;
}

/**
 * Stream plugin for the Pulse kernel.
 */
export const StreamPlugin: PulsePlugin = {
  name: 'stream',
  version: '1.0.0',

  install(kernel): void {
    kernel.emit('stream:create', { timestamp: Date.now() });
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
