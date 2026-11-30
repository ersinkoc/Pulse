/**
 * @fileoverview Signal plugin - reactive signals, computed, and effects
 * @module @oxog/pulse/plugins/core/signal-plugin
 */

import type {
  Signal,
  Computed,
  Effect,
  SignalOptions,
  SignalNode,
  ComputedNode,
  EffectNode,
  PulsePlugin,
  Stream,
} from '../../types';
import { PulseError, signalDisposedError, computedError } from '../../errors';
import { strictEqual } from '../../utils/equality';
import { getDependencyGraph } from '../../core/dependency-graph';
import { getScheduler } from '../../core/scheduler';

type StreamConstructor = new <T>() => Stream<T>;
let _streamImpl: StreamConstructor | null = null;

export function setStreamImpl(impl: StreamConstructor): void {
  _streamImpl = impl;
}

let currentEffect: EffectNode | null = null;
let currentComputed: ComputedNode | null = null;
let isTracking = true;
let nodeIdCounter = 0;

function generateId(): symbol {
  return Symbol(`pulse-${++nodeIdCounter}`);
}

class SignalImpl<T> implements Signal<T>, SignalNode<T> {
  readonly id: symbol;
  _value: T;
  _disposed = false;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  equals: (a: any, b: any) => boolean;

  private subscribers = new Set<(value: T) => void>();

  constructor(
    initialValue: T,
    private options: SignalOptions<T> = {}
  ) {
    this.id = generateId();
    this._value = initialValue;
    this.equals = options.equals ?? strictEqual;

    getDependencyGraph().register(this as unknown as SignalNode);
  }

  get name(): string | undefined {
    return this.options.name;
  }

  get value(): T {
    return this.get();
  }

  set value(newValue: T) {
    this.set(newValue);
  }

  get disposed(): boolean {
    return this._disposed;
  }

  get(): T {
    if (this._disposed) {
      throw signalDisposedError(this.options.name);
    }

    if (isTracking) {
      const activeTracker = currentEffect ?? currentComputed;
      if (activeTracker) {
        getDependencyGraph().track(this as unknown as SignalNode, activeTracker as unknown as SignalNode);
      }
    }

    return this._value;
  }

  set(newValue: T): void {
    if (this._disposed) {
      throw signalDisposedError(this.options.name);
    }

    if (this.equals(this._value, newValue)) {
      return;
    }

    this._value = newValue;

    const graph = getDependencyGraph();
    graph.markDirty(this as unknown as SignalNode);

    const scheduler = getScheduler();
    const dependents = graph.getDependents(this as unknown as SignalNode);
    for (const depId of dependents) {
      const nodes = graph.getNodes(new Set([depId]));
      for (const node of nodes) {
        if ('dirty' in node) {
          const computedImpl = node as unknown as ComputedImpl<unknown>;
          const computedDependents = graph.getDependents(node);
          if (computedDependents.size > 0 || computedImpl.hasSubscribers()) {
            computedImpl.get();
          }
        } else if ('fn' in node && 'cleanup' in node) {
          scheduler.scheduleEffect(node as unknown as EffectNode);
        }
      }
    }

    for (const subscriber of this.subscribers) {
      try {
        subscriber(newValue);
      } catch (error) {
        console.error('Signal subscriber error:', error);
      }
    }
  }

  update(fn: (current: T) => T): void {
    this.set(fn(this._value));
  }

  peek(): T {
    if (this._disposed) {
      throw signalDisposedError(this.options.name);
    }
    return this._value;
  }

  subscribe(listener: (value: T) => void): () => void {
    if (this._disposed) {
      throw signalDisposedError(this.options.name);
    }

    this.subscribers.add(listener);

    return () => {
      this.subscribers.delete(listener);
    };
  }

  toStream(): Stream<T> {
    if (!_streamImpl) {
      throw new PulseError('STREAM_NOT_INITIALIZED', 'Stream implementation not set. Import stream-plugin first.');
    }
    const output = new _streamImpl<T>();
    
    const unsubscribe = this.subscribe((value) => {
      output.next(value);
    });
    
    const originalDispose = output.dispose.bind(output);
    output.dispose = () => {
      unsubscribe();
      originalDispose();
    };
    
    output.next(this._value);
    return output;
  }

  dispose(): void {
    if (this._disposed) {
      return;
    }

    this._disposed = true;
    this.subscribers.clear();
    getDependencyGraph().unregister(this as unknown as SignalNode);
  }
}

class ComputedImpl<T> implements Computed<T>, ComputedNode<T> {
  readonly id: symbol;
  fn: () => T;
  _value: T | undefined;
  dirty = true;
  _disposed = false;

  private subscribers = new Set<(value: T) => void>();

  /** Whether any external listener is subscribed. @internal */
  hasSubscribers(): boolean {
    return this.subscribers.size > 0;
  }

  constructor(
    computeFn: () => T,
    private options: SignalOptions<T> = {}
  ) {
    this.id = generateId();
    this.fn = computeFn;

    getDependencyGraph().register(this as unknown as ComputedNode);
  }

  get name(): string | undefined {
    return this.options.name;
  }

  get value(): T {
    return this.get();
  }

  get disposed(): boolean {
    return this._disposed;
  }

  get(): T {
    if (this._disposed) {
      throw signalDisposedError(this.options.name);
    }

    if (isTracking) {
      const activeTracker = currentEffect ?? currentComputed;
      if (activeTracker && activeTracker !== this) {
        getDependencyGraph().track(this as unknown as ComputedNode, activeTracker as unknown as ComputedNode);
      }
    }

    if (this.dirty) {
      this.recompute();
    }

    return this._value as T;
  }

  peek(): T {
    if (this._disposed) {
      throw signalDisposedError(this.options.name);
    }

    if (this.dirty) {
      this.recompute();
    }

    return this._value as T;
  }

  subscribe(listener: (value: T) => void): () => void {
    if (this._disposed) {
      throw signalDisposedError(this.options.name);
    }

    // Ensure computed value is up to date
    this.get();

    this.subscribers.add(listener);

    // Emit current value immediately (with error handling)
    try {
      listener(this._value as T);
    } catch (error) {
      console.error('Computed subscriber error:', error);
    }

    return () => {
      this.subscribers.delete(listener);
    };
  }

  toStream(): Stream<T> {
    if (!_streamImpl) {
      throw new PulseError('STREAM_NOT_INITIALIZED', 'Stream implementation not set. Import stream-plugin first.');
    }
    const output = new _streamImpl<T>();
    
    const unsubscribe = this.subscribe((value) => {
      output.next(value);
    });
    
    const originalDispose = output.dispose.bind(output);
    output.dispose = () => {
      unsubscribe();
      originalDispose();
    };
    
    output.next(this._value as T);
    return output;
  }

  dispose(): void {
    if (this._disposed) {
      return;
    }

    this._disposed = true;
    this.subscribers.clear();
    getDependencyGraph().unregister(this as unknown as ComputedNode);
    getDependencyGraph().clearDependencies(this as unknown as ComputedNode);
  }

  private recompute(): void {
    const prevComputed = currentComputed;
    const prevEffect = currentEffect;
    const graph = getDependencyGraph();

    graph.clearDependencies(this as unknown as ComputedNode);

    currentComputed = this;
    currentEffect = null;

    try {
      const oldValue = this._value;
      const newValue = this.fn();

      this._value = newValue;
      this.dirty = false;

      if (oldValue !== undefined && !this.equals(oldValue, newValue)) {
        graph.markDirty(this as unknown as ComputedNode);

        for (const subscriber of this.subscribers) {
          try {
            subscriber(newValue);
          } catch (error) {
            console.error('Computed subscriber error:', error);
          }
        }

        const scheduler = getScheduler();
        const dependents = graph.getDependents(this as unknown as ComputedNode);
        for (const depId of dependents) {
          const nodes = graph.getNodes(new Set([depId]));
          for (const node of nodes) {
            if (!('dirty' in node) && 'fn' in node && 'cleanup' in node) {
              scheduler.scheduleEffect(node as unknown as EffectNode);
            }
          }
        }
      }
    } catch (error) {
      throw computedError(error as Error);
    } finally {
      currentComputed = prevComputed;
      currentEffect = prevEffect;
    }
  }

  private equals(a: T, b: T): boolean {
    return (this.options.equals ?? strictEqual)(a, b);
  }
}

class EffectImpl implements Effect, EffectNode {
  readonly id: symbol;
  fn: () => void | (() => void);
  cleanup: (() => void) | null = null;
  _disposed = false;

  constructor(effectFn: () => void | (() => void)) {
    this.id = generateId();
    this.fn = effectFn;

    getDependencyGraph().register(this as unknown as EffectNode);

    this.run();
  }

  get disposed(): boolean {
    return this._disposed;
  }

  dispose(): void {
    if (this._disposed) {
      return;
    }

    this._disposed = true;

    if (this.cleanup) {
      try {
        this.cleanup();
      } catch (error) {
        console.error('Effect cleanup error:', error);
      }
      this.cleanup = null;
    }

    getDependencyGraph().unregister(this as unknown as EffectNode);
    getDependencyGraph().clearDependencies(this as unknown as EffectNode);
  }

  private run(): void {
    if (this._disposed) {
      return;
    }

    const prevEffect = currentEffect;
    const graph = getDependencyGraph();

    graph.clearDependencies(this as unknown as EffectNode);

    currentEffect = this;

    try {
      const result = this.fn();
      if (typeof result === 'function') {
        this.cleanup = result;
      }
    } finally {
      currentEffect = prevEffect;
    }
  }
}

/**
 * Create a reactive signal.
 *
 * @typeParam T - Value type
 * @param initialValue - Initial value
 * @param options - Signal options
 * @returns Signal instance
 *
 * @example
 * ```typescript
 * const count = signal(0);
 * count.get();        // 0
 * count.set(5);
 * count.value;        // 5
 * ```
 */
export function signal<T>(initialValue: T, options?: SignalOptions<T>): Signal<T> {
  return new SignalImpl(initialValue, options);
}

/**
 * Create a computed value derived from other signals.
 *
 * @typeParam T - Value type
 * @param fn - Computation function
 * @param options - Computed options
 * @returns Computed instance
 *
 * @example
 * ```typescript
 * const firstName = signal('John');
 * const lastName = signal('Doe');
 * const fullName = computed(() => `${firstName.get()} ${lastName.get()}`);
 * fullName.get();  // 'John Doe'
 * ```
 */
export function computed<T>(fn: () => T, options?: SignalOptions<T>): Computed<T> {
  return new ComputedImpl(fn, options);
}

/**
 * Create a side effect that runs when tracked signals change.
 *
 * @param fn - Effect function (can return cleanup function)
 * @returns Disposable effect
 *
 * @example
 * ```typescript
 * const count = signal(0);
 * const dispose = effect(() => {
 *   console.log(`Count: ${count.get()}`);
 *   return () => console.log('Cleanup');
 * });
 * count.set(5);  // Logs: 'Count: 5'
 * dispose();     // Logs: 'Cleanup'
 * ```
 */
export function effect(fn: () => void | (() => void)): Effect {
  return new EffectImpl(fn);
}

/**
 * Execute a function without tracking dependencies.
 *
 * @typeParam T - Return type
 * @param fn - Function to execute
 * @returns Function result
 *
 * @example
 * ```typescript
 * const count = signal(0);
 * const logs = computed(() => {
 *   const current = untracked(() => count.get());  // Not tracked
 *   return `Current: ${current}`;
 * });
 * ```
 */
export function untracked<T>(fn: () => T): T {
  const prevTracking = isTracking;
  isTracking = false;
  try {
    return fn();
  } finally {
    isTracking = prevTracking;
  }
}

/**
 * Signal plugin for the Pulse kernel.
 */
export const SignalPlugin: PulsePlugin = {
  name: 'signal',
  version: '1.0.0',

  install(kernel): void {
    kernel.emit('signal:create', { timestamp: Date.now() });
  },

  onDestroy(): void {
    resetSignalState();
  },
};

/**
 * Reset signal plugin state (for testing).
 */
export function resetSignalState(): void {
  currentEffect = null;
  currentComputed = null;
  isTracking = true;
  nodeIdCounter = 0;
}

/**
 * Get the current effect being tracked.
 * @internal
 */
export function getCurrentEffect(): EffectNode | null {
  return currentEffect;
}

/**
 * Get the current computed being evaluated.
 * @internal
 */
export function getCurrentComputed(): ComputedNode | null {
  return currentComputed;
}

/**
 * Check if dependency tracking is enabled.
 * @internal
 */
export function getIsTracking(): boolean {
  return isTracking;
}

export { SignalImpl, ComputedImpl, EffectImpl };
