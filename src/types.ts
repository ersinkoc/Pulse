/**
 * @fileoverview Core type definitions for @oxog/pulse
 * @module @oxog/pulse/types
 */

/**
 * Represents a disposable resource that can be cleaned up.
 */
export interface Disposable {
  dispose(): void;
  readonly disposed: boolean;
}

/**
 * Options for creating a signal.
 */
export interface SignalOptions<T> {
  name?: string;
  equals?: (a: T, b: T) => boolean;
}

/**
 * Options for creating a stream.
 */
export interface StreamOptions {
  name?: string;
  bufferSize?: number;
}

/**
 * Reactive signal container - TC39 Signal.State compatible.
 */
export interface Signal<T> extends Disposable {
  get(): T;
  set(value: T): void;
  update(fn: (current: T) => T): void;
  /** Current value; assigning sets the signal (same as `set`) */
  value: T;
  /**
   * Stream of this value: each new subscriber first receives the current
   * value (like a BehaviorSubject), then every change.
   */
  toStream(): Stream<T>;
  subscribe(listener: (value: T) => void): () => void;
  peek(): T;
}

/**
 * Derived computation - TC39 Signal.Computed compatible.
 */
export interface Computed<T> extends Disposable {
  get(): T;
  readonly value: T;
  /**
   * Stream of this value: each new subscriber first receives the current
   * value (like a BehaviorSubject), then every change.
   */
  toStream(): Stream<T>;
  subscribe(listener: (value: T) => void): () => void;
  peek(): T;
}

/**
 * Side effect that auto-tracks signal dependencies.
 *
 * The handle is callable: `effect(fn)()` disposes the effect, like
 * `effect(fn).dispose()`.
 */
export interface Effect extends Disposable {
  (): void;
}

/**
 * Observer interface for stream subscriptions.
 */
export interface Observer<T> {
  next?: (value: T) => void;
  error?: (err: Error) => void;
  complete?: () => void;
}

/**
 * Operator function type for transforming streams.
 */
export type Operator<In, Out> = (source: Stream<In>) => Stream<Out>;

/**
 * Push-based reactive stream.
 */
export interface Stream<T> extends Disposable {
  next(value: T): void;
  error(err: Error): void;
  complete(): void;
  subscribe(observer: Observer<T> | ((value: T) => void)): () => void;
  pipe<R>(operator: Operator<T, R>): Stream<R>;
  toSignal(initialValue: T): Signal<T>;
}

/**
 * Plugin interface for extending Pulse kernel functionality.
 */
export interface PulsePlugin<TContext = unknown> {
  name: string;
  version: string;
  dependencies?: string[];
  install: (kernel: PulseKernel<TContext>) => void;
  onInit?: (context: TContext) => void | Promise<void>;
  onDestroy?: () => void | Promise<void>;
  onError?: (error: Error) => void;
}

/**
 * Event types emitted by the Pulse kernel.
 */
export type KernelEvent =
  | 'plugin:installed'
  | 'plugin:unregistered'
  | 'plugin:error'
  | 'signal:change'
  | 'signal:create'
  | 'signal:dispose'
  | 'stream:create'
  | 'stream:complete'
  | 'error';

/**
 * Event handler function type.
 */
export type EventHandler = (payload?: unknown) => void;

/**
 * Pulse kernel interface - the core of the plugin system.
 */
export interface PulseKernel<TContext = unknown> {
  readonly plugins: Map<string, PulsePlugin>;
  readonly context: TContext;
  use(plugin: PulsePlugin<TContext>): void;
  unregister(name: string): boolean;
  getPlugin<T extends PulsePlugin>(name: string): T | undefined;
  listPlugins(): string[];
  on(event: KernelEvent, handler: EventHandler): () => void;
  emit(event: KernelEvent, payload?: unknown): void;
  dispose(): void;
}

/**
 * Options for DevTools.
 */
export interface DevToolsOptions {
  trace?: boolean;
  performance?: boolean;
}

/**
 * Dependency graph structure for DevTools.
 */
export interface DependencyGraph {
  nodes: string[];
  edges: [string, string][];
}

/**
 * Payload of the kernel's `signal:create` and `signal:dispose` events, fired for
 * every signal, computed and effect.
 */
export interface NodeLifecycleEvent {
  type: 'signal' | 'computed' | 'effect';
  id: symbol;
  /** `options.name`, or the id's description (`pulse-<n>`) */
  name: string;
  timestamp: number;
}

/**
 * Payload of the kernel's `stream:create` and `stream:complete` events.
 */
export interface StreamLifecycleEvent {
  id: symbol;
  /** The id's description (`stream-<n>`) */
  name: string;
  timestamp: number;
}

/**
 * Information about a signal change for DevTools (also the payload of the
 * kernel's `signal:change` event).
 */
export interface SignalChangeInfo {
  name: string;
  oldValue: unknown;
  newValue: unknown;
  timestamp: number;
}

/**
 * Internal node types for dependency tracking.
 * @internal
 */
export type ReactiveNode = SignalNode | ComputedNode | EffectNode;

/**
 * @internal
 */
export interface SignalNode<T = unknown> {
  readonly id: symbol;
  readonly name?: string;
  value: T;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  equals: (a: any, b: any) => boolean;
  disposed: boolean;
}

/**
 * @internal
 */
export interface ComputedNode<T = unknown> {
  readonly id: symbol;
  readonly name?: string;
  fn: () => T;
  value: T | undefined;
  dirty: boolean;
  disposed: boolean;
}

/**
 * @internal
 */
export interface EffectNode {
  readonly id: symbol;
  fn: () => void | (() => void);
  cleanup: (() => void) | null;
  disposed: boolean;
}
