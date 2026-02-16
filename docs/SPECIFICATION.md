# @oxog/pulse - Package Specification

## 1. Package Identity

| Field | Value |
|-------|-------|
| **NPM Package** | `@oxog/pulse` |
| **GitHub Repository** | `https://github.com/ersinkoc/pulse` |
| **Documentation Site** | `https://pulse.oxog.dev` |
| **License** | MIT |
| **Author** | Ersin Koç (ersinkoc) |

---

## 2. Package Description

**One-line:** Reactive signals & streams library with TC39 compliance, unified API, and micro-kernel plugin architecture - part of @oxog ecosystem

**Extended:** @oxog/pulse is a universal reactive primitives library that unifies **Signals** (fine-grained reactivity à la TC39 Signals Proposal) and **Reactive Streams** (observable/pipe/operator pattern à la RxJS) under a single, lightweight API. It provides framework-agnostic reactivity with optional plugins for React, Vue, and Svelte — built on the @oxog ecosystem (@oxog/plugin, @oxog/emitter, @oxog/types) with full TypeScript strict mode.

---

## 3. Core Features

### 3.1 Reactive Signals (TC39 Compliant)

Fine-grained reactivity primitives fully aligned with the TC39 Signals Proposal.

**API Surface:**
- `signal<T>(initialValue: T, options?: SignalOptions<T>): Signal<T>`
- `computed<T>(fn: () => T, options?: SignalOptions<T>): Computed<T>`
- `effect(fn: () => void | (() => void)): Effect`
- `untracked<T>(fn: () => T): T`

**Signal Interface:**
```typescript
interface Signal<T> extends Disposable {
  get(): T;
  set(value: T): void;
  update(fn: (current: T) => T): void;
  readonly value: T;
  toStream(): Stream<T>;
  subscribe(listener: (value: T) => void): () => void;
  peek(): T;
}
```

**Computed Interface:**
```typescript
interface Computed<T> extends Disposable {
  get(): T;
  readonly value: T;
  toStream(): Stream<T>;
  subscribe(listener: (value: T) => void): () => void;
  peek(): T;
}
```

### 3.2 Reactive Streams (RxJS Alternative)

Observable-based reactive streams with rich operator pipeline.

**API Surface:**
- `stream<T>(options?: StreamOptions): Stream<T>`
- `pipe<T, R>(source: Stream<T>, ...operators: Operator<any, any>[]): Stream<R>`
- `merge<T>(...streams: Stream<T>[]): Stream<T>`
- `combineLatest<T extends unknown[]>(...streams: { [K in keyof T]: Stream<T[K]> }): Stream<T>`

**Stream Interface:**
```typescript
interface Stream<T> extends Disposable {
  next(value: T): void;
  error(err: Error): void;
  complete(): void;
  subscribe(observer: Observer<T> | ((value: T) => void)): () => void;
  pipe<R>(operator: Operator<T, R>): Stream<R>;
  toSignal(initialValue: T): Signal<T>;
}

interface Observer<T> {
  next?: (value: T) => void;
  error?: (err: Error) => void;
  complete?: () => void;
}

type Operator<In, Out> = (source: Stream<In>) => Stream<Out>;
```

### 3.3 Signal ↔ Stream Bridge

Seamlessly convert between signals and streams.

**Methods:**
- `signal.toStream(): Stream<T>` - Every signal change emits on stream
- `stream.toSignal(initial: T): Signal<T>` - Latest stream value stored in signal

### 3.4 Batch Updates

Group multiple signal mutations into single flush.

**API:**
```typescript
function batch<T>(fn: () => T): T;
```

### 3.5 DevTools & Debug

Built-in development tooling.

**API Surface:**
- `enableDevTools(options?: DevToolsOptions): void`
- `getDependencyGraph(): DependencyGraph`
- `onSignalChange(callback: (info: SignalChangeInfo) => void): () => void`

### 3.6 Stream Operators (30+ Operators)

**Transformation:** map, scan, reduce, buffer, pluck, mapTo
**Filtering:** filter, take, skip, takeWhile, skipWhile, takeUntil, skipUntil, distinct, distinctUntilChanged
**Timing:** debounce, throttle, delay, timeout, interval, sample
**Combination:** merge, combineLatest, withLatestFrom, zip, race, concat, forkJoin
**Higher-Order:** switchMap, mergeMap (flatMap), concatMap, exhaustMap
**Error Handling:** catchError, retry, retryWhen, onErrorResumeNext
**Utility:** tap, finalize, defaultIfEmpty, every, some, count, find, findIndex, isEmpty

---

## 4. Plugin System

### 4.1 Plugin Interface

```typescript
interface PulsePlugin<TContext = unknown> {
  name: string;
  version: string;
  dependencies?: string[];
  install: (kernel: PulseKernel<TContext>) => void;
  onInit?: (context: TContext) => void | Promise<void>;
  onDestroy?: () => void | Promise<void>;
  onError?: (error: Error) => void;
}
```

### 4.2 Core Plugins (Always Loaded)

| Plugin | Description |
|--------|-------------|
| `SignalPlugin` | Reactive signals, computed values, effects |
| `StreamPlugin` | Observable streams with pipe operators |
| `BatchPlugin` | Batched synchronous updates |
| `DevToolsPlugin` | Debug tracing and dependency graph |

### 4.3 Optional Plugins (Opt-in)

| Plugin | Export Path | Description |
|--------|-------------|-------------|
| `ReactPlugin` | `@oxog/pulse/react` | useSignal, useComputed, useStream hooks |
| `VuePlugin` | `@oxog/pulse/vue` | toVueRef, useSignal composables |
| `SveltePlugin` | `@oxog/pulse/svelte` | toSvelteStore |
| `PersistPlugin` | `@oxog/pulse/plugins` | localStorage/sessionStorage sync |
| `HistoryPlugin` | `@oxog/pulse/plugins` | undo/redo, time-travel |
| `OperatorsPlugin` | `@oxog/pulse/operators` | 30+ stream operators |

---

## 5. Type Definitions

### 5.1 Core Types

```typescript
interface Disposable {
  dispose(): void;
  readonly disposed: boolean;
}

interface SignalOptions<T> {
  name?: string;
  equals?: (a: T, b: T) => boolean;
}

interface StreamOptions {
  name?: string;
  bufferSize?: number;
}

interface DevToolsOptions {
  trace?: boolean;
  performance?: boolean;
}

interface DependencyGraph {
  nodes: string[];
  edges: [string, string][];
}

interface SignalChangeInfo {
  name: string;
  oldValue: unknown;
  newValue: unknown;
  timestamp: number;
}
```

### 5.2 Kernel Types

```typescript
interface PulseKernel<TContext = unknown> {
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

type KernelEvent = 
  | 'plugin:installed'
  | 'plugin:unregistered'
  | 'plugin:error'
  | 'signal:change'
  | 'signal:create'
  | 'signal:dispose'
  | 'stream:create'
  | 'stream:complete'
  | 'error';
```

---

## 6. Error Handling

### 6.1 Error Types

```typescript
class PulseError extends Error {
  readonly code: PulseErrorCode;
  readonly details?: Record<string, unknown>;
}

type PulseErrorCode =
  | 'SIGNAL_DISPOSED'
  | 'CIRCULAR_DEPENDENCY'
  | 'STREAM_COMPLETED'
  | 'PLUGIN_NOT_FOUND'
  | 'PLUGIN_DEPENDENCY_MISSING'
  | 'BATCH_NESTED'
  | 'INVALID_OPERATOR'
  | 'SUBSCRIPTION_ERROR';
```

### 6.2 Error Messages

| Code | Meaning | Solution |
|------|---------|----------|
| `SIGNAL_DISPOSED` | Signal already disposed | Check lifecycle, don't use after dispose |
| `CIRCULAR_DEPENDENCY` | Circular computed dependency | Review computed dependency chain |
| `STREAM_COMPLETED` | Stream already completed | Create new stream or check completion |
| `PLUGIN_NOT_FOUND` | Referenced plugin not registered | Register plugin before use |
| `PLUGIN_DEPENDENCY_MISSING` | Plugin dependency not met | Install required plugins first |
| `BATCH_NESTED` | Nested batch calls | Flatten batch calls |
| `INVALID_OPERATOR` | Invalid operator provided | Check operator function signature |
| `SUBSCRIPTION_ERROR` | Error in subscription callback | Wrap callback in try-catch |

---

## 7. Technical Requirements

| Requirement | Value |
|-------------|-------|
| Runtime | Universal (Node.js + Browser + Edge/Workers) |
| Module Format | ESM + CJS dual |
| Node.js Version | >= 18 |
| TypeScript Version | >= 5.0 |
| Bundle Size (core) | < 5KB gzipped |
| Bundle Size (all plugins) | < 15KB gzipped |
| Test Coverage | 100% (lines, branches, functions, statements) |
| Dependencies | 0 (zero runtime dependencies) |

---

## 8. Export Structure

### 8.1 Main Export (`@oxog/pulse`)

```typescript
// Signals
export { signal, computed, effect, untracked };
export type { Signal, Computed, Effect };

// Streams
export { stream, pipe, merge, combineLatest };
export type { Stream, Observer, Operator };

// Batching
export { batch };

// DevTools
export { enableDevTools, getDependencyGraph, onSignalChange };

// Kernel
export { createPulse, getDefaultPulse, use, unregister, listPlugins };
export type { PulseKernel, PulsePlugin };

// Types
export type { 
  Disposable, 
  SignalOptions, 
  StreamOptions,
  DevToolsOptions,
  DependencyGraph,
  SignalChangeInfo
};

// Errors
export { PulseError };
export type { PulseErrorCode };
```

### 8.2 Plugin Exports

```typescript
// @oxog/pulse/plugins
export { persist, withHistory };

// @oxog/pulse/react
export { useSignal, useComputed, useStream };

// @oxog/pulse/vue
export { toVueRef, useSignal };

// @oxog/pulse/svelte
export { toSvelteStore };

// @oxog/pulse/operators
export {
  // Transformation
  map, mapTo, scan, reduce, buffer, pluck,
  // Filtering
  filter, take, skip, takeWhile, skipWhile, takeUntil, skipUntil,
  distinct, distinctUntilChanged,
  // Timing
  debounce, throttle, delay, timeout, sample,
  // Combination
  merge, combineLatest, withLatestFrom, zip, race, concat, forkJoin,
  // Higher-Order
  switchMap, mergeMap, concatMap, exhaustMap,
  // Error Handling
  catchError, retry, retryWhen,
  // Utility
  tap, finalize, defaultIfEmpty, every, some, count, find, isEmpty
};
```

---

## 9. File Structure

```
pulse/
├── src/
│   ├── index.ts                # Main entry
│   ├── kernel.ts               # Pulse kernel
│   ├── types.ts                # Type definitions
│   ├── errors.ts               # Error classes
│   ├── core/
│   │   ├── dependency-graph.ts # Dependency tracking
│   │   ├── scheduler.ts        # Microtask scheduler
│   │   └── disposal.ts         # Cleanup management
│   ├── plugins/
│   │   ├── index.ts
│   │   ├── core/
│   │   │   ├── signal-plugin.ts
│   │   │   ├── stream-plugin.ts
│   │   │   ├── batch-plugin.ts
│   │   │   └── devtools-plugin.ts
│   │   └── optional/
│   │       ├── react-plugin.ts
│   │       ├── vue-plugin.ts
│   │       ├── svelte-plugin.ts
│   │       ├── persist-plugin.ts
│   │       ├── history-plugin.ts
│   │       └── operators-plugin.ts
│   └── utils/
│       ├── index.ts
│       ├── equality.ts
│       ├── queue.ts
│       └── is.ts
├── tests/
│   ├── unit/
│   │   ├── kernel.test.ts
│   │   ├── core/
│   │   └── plugins/
│   ├── integration/
│   └── fixtures/
├── examples/
│   ├── 01-basic/
│   ├── 02-streams/
│   ├── 03-bridge/
│   ├── 04-batch/
│   ├── 05-plugins/
│   ├── 06-operators/
│   ├── 07-error-handling/
│   ├── 08-typescript/
│   ├── 09-integrations/
│   ├── 10-real-world/
│   └── 11-migration/
├── mcp-server/
├── website/
├── llms.txt
├── SPECIFICATION.md
├── IMPLEMENTATION.md
├── TASKS.md
├── README.md
├── CHANGELOG.md
├── LICENSE
├── package.json
├── tsconfig.json
├── tsup.config.ts
└── vitest.config.ts
```

---

## 10. Non-Negotiable Constraints

1. **Zero Runtime Dependencies** - `dependencies: {}` must be empty
2. **100% Test Coverage** - All lines, branches, functions must be tested
3. **TypeScript Strict Mode** - All strict flags enabled
4. **TC39 Signals Compliance** - API aligned with TC39 Signals Proposal
5. **Universal Runtime** - Works in Node.js, Browser, Edge/Workers
6. **LLM-Native Design** - llms.txt, predictable API, rich JSDoc
7. **No External Links** - Only GitHub, npm, and pulse.oxog.dev allowed
