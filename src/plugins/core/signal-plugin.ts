/**
 * @fileoverview Signal plugin - reactive signals, computed, and effects
 * @module @oxog/pulse/plugins/core/signal-plugin
 */

import type {
  Disposable,
  KernelEvent,
  NodeLifecycleEvent,
  SignalChangeInfo,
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
import { notifySignalChange } from './devtools-plugin';
import { addEventSink, emitEvent } from '../../core/events';

type StreamConstructor = new <T>() => Stream<T> & {
  setProducer(producer: (output: Stream<T>) => (() => void) | void): void;
  setCurrentValue(read: () => { value: T } | null): void;
};
let _streamImpl: StreamConstructor | null = null;

export function setStreamImpl(impl: StreamConstructor): void {
  _streamImpl = impl;
}

/**
 * Emit `signal:create` / `signal:dispose` on the kernels that installed the
 * signal plugin.
 */
function emitLifecycle(
  event: KernelEvent,
  type: NodeLifecycleEvent['type'],
  node: { readonly id: symbol; readonly name?: string | undefined }
): void {
  emitEvent(
    SignalPlugin,
    event,
    (): NodeLifecycleEvent => ({
      type,
      id: node.id,
      name: node.name ?? node.id.description ?? type,
      timestamp: Date.now(),
    })
  );
}

/**
 * Stream of a signal's or computed's values: every new subscriber first
 * receives the current value (like a BehaviorSubject), then every change.
 * The source is subscribed only while the stream has subscribers.
 */
function toValueStream<T>(
  source: {
    subscribe(listener: (value: T) => void): () => void;
    peek(): T;
    readonly disposed: boolean;
  },
  emitsOnSubscribe: boolean
): Stream<T> {
  if (!_streamImpl) {
    throw new PulseError(
      'STREAM_NOT_INITIALIZED',
      'Stream implementation not set. Import stream-plugin first.'
    );
  }
  const output = new _streamImpl<T>();
  output.setCurrentValue(() => (source.disposed ? null : { value: source.peek() }));
  output.setProducer((out) => {
    if (source.disposed) {
      return;
    }
    // A computed calls a new listener with its current value at once; the
    // subscriber already received it.
    let connecting = emitsOnSubscribe;
    const unsubscribe = source.subscribe((value) => {
      if (!connecting) {
        out.next(value);
      }
    });
    connecting = false;
    return unsubscribe;
  });
  return output;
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

    getDependencyGraph().register(this);
    emitLifecycle('signal:create', 'signal', this);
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
        getDependencyGraph().track(this, activeTracker);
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

    const oldValue = this._value;
    this._value = newValue;

    const change: SignalChangeInfo = {
      name: this.options.name ?? this.id.description ?? 'signal',
      oldValue,
      newValue,
      timestamp: Date.now(),
    };
    notifySignalChange(change);
    emitEvent(SignalPlugin, 'signal:change', () => change);

    const graph = getDependencyGraph();
    graph.markDirty(this);

    const scheduler = getScheduler();
    const dependents = graph.getDependents(this);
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
          scheduler.scheduleEffect(node);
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
    return toValueStream<T>(this, false);
  }

  dispose(): void {
    if (this._disposed) {
      return;
    }

    this._disposed = true;
    this.subscribers.clear();
    getDependencyGraph().unregister(this);
    emitLifecycle('signal:dispose', 'signal', this);
  }
}

class ComputedImpl<T> implements Computed<T>, ComputedNode<T> {
  readonly id: symbol;
  fn: () => T;
  _value: T | undefined;
  dirty = true;
  _disposed = false;
  private hasValue = false;
  private computing = false;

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

    getDependencyGraph().register(this);
    emitLifecycle('signal:create', 'computed', this);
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
        getDependencyGraph().track(this, activeTracker);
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
    return toValueStream<T>(this, true);
  }

  dispose(): void {
    if (this._disposed) {
      return;
    }

    this._disposed = true;
    this.subscribers.clear();
    getDependencyGraph().unregister(this);
    emitLifecycle('signal:dispose', 'computed', this);
    getDependencyGraph().clearDependencies(this);
  }

  private recompute(): void {
    const prevComputed = currentComputed;
    const prevEffect = currentEffect;
    const graph = getDependencyGraph();

    graph.clearDependencies(this);

    // eslint-disable-next-line @typescript-eslint/no-this-alias -- dependency tracking records the running computed
    currentComputed = this;
    currentEffect = null;

    const oldValue = this._value;
    // The first computation has no previous value to compare with, even when
    // the computed legitimately produced `undefined`.
    const hadValue = this.hasValue;
    let newValue: T;

    this.computing = true;
    try {
      newValue = this.fn();

      this._value = newValue;
      this.dirty = false;
      this.hasValue = true;
    } catch (error) {
      throw computedError(error as Error);
    } finally {
      this.computing = false;
      currentComputed = prevComputed;
      currentEffect = prevEffect;
    }

    // Notify outside the tracking context of this computed, so reads made by
    // dependents are not recorded as dependencies of this computed.
    if (hadValue && !this.equals(oldValue as T, newValue)) {
      graph.markDirty(this);

      for (const subscriber of this.subscribers) {
        try {
          subscriber(newValue);
        } catch (error) {
          console.error('Computed subscriber error:', error);
        }
      }

      const scheduler = getScheduler();
      const dependents = graph.getDependents(this);
      for (const depId of dependents) {
        const nodes = graph.getNodes(new Set([depId]));
        for (const node of nodes) {
          if ('dirty' in node) {
            // A computed that depends on this one is observed only through
            // its own dependents/subscribers: recompute it so they are notified.
            // One that is computing right now (it is reading this computed)
            // notifies its dependents itself when it finishes.
            const computedImpl = node as unknown as ComputedImpl<unknown>;
            if (
              !computedImpl.computing &&
              (graph.getDependents(node).size > 0 || computedImpl.hasSubscribers())
            ) {
              computedImpl.get();
            }
          } else if ('fn' in node && 'cleanup' in node) {
            scheduler.scheduleEffect(node);
          }
        }
      }
    }
  }

  private equals(a: T, b: T): boolean {
    return (this.options.equals ?? strictEqual)(a, b);
  }
}

class EffectImpl implements Disposable, EffectNode {
  readonly id: symbol;
  fn: () => void | (() => void);
  cleanup: (() => void) | null = null;
  _disposed = false;

  constructor(effectFn: () => void | (() => void)) {
    this.id = generateId();
    // The scheduler re-runs an effect by calling `fn`, so `fn` itself records
    // the dependencies of every run, not only of the first one.
    this.fn = () => this.track(effectFn);

    getDependencyGraph().register(this);
    emitLifecycle('signal:create', 'effect', this);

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

    getDependencyGraph().unregister(this);
    emitLifecycle('signal:dispose', 'effect', this);
    getDependencyGraph().clearDependencies(this);
  }

  private run(): void {
    if (this._disposed) {
      return;
    }

    const result = this.fn();
    if (typeof result === 'function') {
      this.cleanup = result;
    }
  }

  /**
   * Run the effect function, replacing the recorded dependencies with the
   * signals it reads during this run.
   */
  private track(effectFn: () => void | (() => void)): void | (() => void) {
    const prevEffect = currentEffect;
    const prevTracking = isTracking;

    getDependencyGraph().clearDependencies(this);

    // eslint-disable-next-line @typescript-eslint/no-this-alias -- dependency tracking records the running effect
    currentEffect = this;
    // A re-run triggered from inside untracked() must still track.
    isTracking = true;

    try {
      return effectFn();
    } finally {
      currentEffect = prevEffect;
      isTracking = prevTracking;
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
  const node = new EffectImpl(fn);

  // A callable handle, so `const dispose = effect(...); dispose()` works,
  // that keeps the members of the effect object.
  const handle = (() => node.dispose()) as Effect & EffectNode;
  Object.defineProperties(handle, {
    id: { get: () => node.id, enumerable: true },
    fn: {
      get: () => node.fn,
      set: (value: EffectNode['fn']) => {
        node.fn = value;
      },
      enumerable: true,
    },
    cleanup: {
      get: () => node.cleanup,
      set: (value: EffectNode['cleanup']) => {
        node.cleanup = value;
      },
      enumerable: true,
    },
    disposed: { get: () => node.disposed, enumerable: true },
    dispose: { value: () => node.dispose(), enumerable: true },
  });

  return handle;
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
    // signal:create / signal:dispose / signal:change are emitted on this
    // kernel for every signal, computed and effect from now on.
    addEventSink(kernel, SignalPlugin);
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
