# @oxog/pulse - Zero-Dependency NPM Package

## Package Identity

| Field | Value |
|-------|-------|
| **NPM Package** | `@oxog/pulse` |
| **GitHub Repository** | `https://github.com/ersinkoc/pulse` |
| **Documentation Site** | `https://pulse.oxog.dev` |
| **License** | MIT |
| **Author** | Ersin Koç (ersinkoc) |

> **NO social media, Discord, email, or external links allowed.**

---

## Package Description

**One-line:** Zero-dependency reactive signals & streams library with TC39 compliance, unified API, and micro-kernel plugin architecture

@oxog/pulse is a universal reactive primitives library that unifies **Signals** (fine-grained reactivity à la TC39 Signals Proposal) and **Reactive Streams** (observable/pipe/operator pattern à la RxJS) under a single, lightweight API. It provides framework-agnostic reactivity with optional plugins for React, Vue, and Svelte — all with zero runtime dependencies, full TypeScript strict mode, and a micro-kernel plugin architecture. Pulse replaces RxJS (~50KB), @preact/signals, MobX, and aligns with the upcoming TC39 Signals standard — in under 15KB with all plugins included.

---

## NON-NEGOTIABLE RULES

These rules are **ABSOLUTE** and must be followed without exception.

### 1. ZERO RUNTIME DEPENDENCIES

```json
{
  "dependencies": {}  // MUST BE EMPTY - NO EXCEPTIONS
}
```

- Implement EVERYTHING from scratch
- No lodash, no axios, no moment - nothing
- Write your own utilities, parsers, validators
- If you think you need a dependency, you don't

**Allowed devDependencies only:**
```json
{
  "devDependencies": {
    "typescript": "^5.0.0",
    "vitest": "^2.0.0",
    "@vitest/coverage-v8": "^2.0.0",
    "tsup": "^8.0.0",
    "@types/node": "^20.0.0",
    "prettier": "^3.0.0",
    "eslint": "^9.0.0"
  }
}
```

### 2. 100% TEST COVERAGE

- Every line of code must be tested
- Every branch must be tested
- Every function must be tested
- **All tests must pass** (100% success rate)
- Use Vitest for testing
- Coverage thresholds enforced in config

### 3. MICRO-KERNEL ARCHITECTURE

```
┌──────────────────────────────────────────────────────────┐
│                      User Code                            │
│  signal() · computed() · effect() · stream() · pipe()     │
├──────────────────────────────────────────────────────────┤
│                 Plugin Registry API                        │
│        use() · register() · unregister() · list()         │
├──────────┬──────────┬──────────┬───────────┬─────────────┤
│  Signal  │  Stream  │  Batch   │ DevTools  │  Optional   │
│  Plugin  │  Plugin  │  Plugin  │  Plugin   │  Plugins    │
├──────────┴──────────┴──────────┴───────────┴─────────────┤
│                    Pulse Kernel                            │
│   Dependency Graph · Scheduler · Dispose · Error Boundary │
└──────────────────────────────────────────────────────────┘
```

**Kernel responsibilities (minimal):**
- Plugin registration and lifecycle
- Dependency graph tracking for signals
- Scheduler for batched updates
- Disposal and cleanup management
- Error boundary and recovery
- Configuration management

### 4. DEVELOPMENT WORKFLOW

Create these documents **FIRST**, before any code:

1. **SPECIFICATION.md** - Complete package specification
2. **IMPLEMENTATION.md** - Architecture and design decisions
3. **TASKS.md** - Ordered task list with dependencies

Only after all three documents are complete, implement code following TASKS.md sequentially.

### 5. TYPESCRIPT STRICT MODE

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noEmit": true,
    "declaration": true,
    "declarationMap": true,
    "moduleResolution": "bundler",
    "target": "ES2022",
    "module": "ESNext"
  }
}
```

### 6. LLM-NATIVE DESIGN

Package must be designed for both humans AND AI assistants:

- **llms.txt** file in root (< 2000 tokens)
- **Predictable API** naming (`signal`, `computed`, `effect`, `stream`, `pipe`, `batch`)
- **Rich JSDoc** with @example on every public API
- **30+ examples** organized by category
- **README** optimized for LLM consumption
- **MCP Server** with docs search, example fetch, API reference tools

### 7. NO EXTERNAL LINKS

- ✅ GitHub repository URL
- ✅ Custom domain (pulse.oxog.dev)
- ✅ npm package URL
- ❌ Social media (Twitter, LinkedIn, etc.)
- ❌ Discord/Slack links
- ❌ Email addresses
- ❌ Donation/sponsor links

---

## CORE FEATURES

### 1. Reactive Signals (TC39 Compliant)

Fine-grained reactivity primitives fully aligned with the TC39 Signals Proposal. Signals are the foundational reactive unit — a container for a value that notifies dependents when it changes.

**API Example:**
```typescript
import { signal, computed, effect } from '@oxog/pulse';

// Create a signal (TC39: Signal.State)
const count = signal(0);

// Read & write via .get()/.set() (TC39 standard)
count.get();          // 0
count.set(5);         // void
count.update(n => n + 1); // void — convenience method

// Also supports .value property accessor (Preact/Vue style)
count.value;          // 6
count.value = 10;     // triggers dependents

// Computed signal (TC39: Signal.Computed) — auto-tracks dependencies
const doubled = computed(() => count.get() * 2);
doubled.get();        // 20 — recomputed lazily

// Effect — runs side effects when tracked signals change
const dispose = effect(() => {
  console.log(`Count is now: ${count.get()}`);
});
// Logs immediately: "Count is now: 10"

count.set(42);
// Logs: "Count is now: 42"

dispose(); // cleanup
```

### 2. Reactive Streams (RxJS Alternative)

Observable-based reactive streams with a rich operator pipeline. Streams represent asynchronous sequences of values over time.

**API Example:**
```typescript
import { stream, pipe, map, filter, debounce, merge } from '@oxog/pulse';

// Create a stream (push-based)
const click$ = stream<MouseEvent>();

// Functional pipe style (tree-shakeable)
const result$ = pipe(click$,
  map(e => e.clientX),
  filter(x => x > 100),
  debounce(300)
);

// Subscribe to stream
const unsub = result$.subscribe(x => console.log('X:', x));

// Method chaining style (RxJS familiar)
const alt$ = click$
  .pipe(map(e => e.clientY))
  .pipe(filter(y => y > 50));

// Merge multiple streams
const merged$ = merge(result$, alt$);

// Push values into stream
click$.next(new MouseEvent('click', { clientX: 150, clientY: 200 }));
// Logs after 300ms: "X: 150"

unsub(); // cleanup
```

### 3. Signal ↔ Stream Bridge

Seamlessly convert between signals and streams — the unified API's killer feature.

**API Example:**
```typescript
import { signal, stream, pipe, map } from '@oxog/pulse';

const count = signal(0);

// Signal → Stream: every signal change emits on stream
const count$ = count.toStream();
count$.subscribe(v => console.log('Stream got:', v));

count.set(1); // Logs: "Stream got: 1"
count.set(2); // Logs: "Stream got: 2"

// Stream → Signal: latest stream value stored in signal
const input$ = stream<string>();
const currentInput = input$.toSignal(''); // initial value required

input$.next('hello');
currentInput.get(); // 'hello'

// Compose both worlds
const tick$ = stream<number>();
const multiplier = signal(2);

const result$ = pipe(tick$,
  map(t => t * multiplier.get()) // signal read inside stream operator
);
```

### 4. Batch Updates

Group multiple signal mutations into a single synchronous flush — prevents redundant recomputations and re-renders.

**API Example:**
```typescript
import { signal, computed, effect, batch } from '@oxog/pulse';

const firstName = signal('John');
const lastName = signal('Doe');
const fullName = computed(() => `${firstName.get()} ${lastName.get()}`);

let renderCount = 0;
effect(() => {
  renderCount++;
  console.log(fullName.get());
});
// Logs: "John Doe", renderCount = 1

// Without batch: 2 effect runs
firstName.set('Jane');  // effect runs
lastName.set('Smith');  // effect runs again
// renderCount = 3

// With batch: 1 effect run
batch(() => {
  firstName.set('Alice');
  lastName.set('Wonder');
});
// Logs once: "Alice Wonder", renderCount = 4
```

### 5. DevTools & Debug

Built-in development tooling for inspecting reactive dependency graphs, tracing signal changes, and profiling performance.

**API Example:**
```typescript
import { signal, computed, effect, enableDevTools } from '@oxog/pulse';

// Enable dev tools (no-op in production)
enableDevTools({ trace: true, performance: true });

const a = signal(1, { name: 'a' }); // named signal for debugging
const b = signal(2, { name: 'b' });
const sum = computed(() => a.get() + b.get(), { name: 'sum' });

// Get dependency graph
import { getDependencyGraph } from '@oxog/pulse';
const graph = getDependencyGraph();
// { nodes: ['a', 'b', 'sum'], edges: [['a','sum'], ['b','sum']] }

// Trace signal changes
import { onSignalChange } from '@oxog/pulse';
onSignalChange((info) => {
  console.log(`${info.name}: ${info.oldValue} → ${info.newValue}`);
});

a.set(10); // Logs: "a: 1 → 10"
```

### 6. React Integration (Optional Plugin)

React hooks that bind signals directly to component rendering — no selectors, no boilerplate.

**API Example:**
```typescript
import { signal, computed } from '@oxog/pulse';
import { useSignal, useComputed, useStream } from '@oxog/pulse/react';

// Global signals
const count = signal(0);
const doubled = computed(() => count.get() * 2);

function Counter() {
  // useSignal: re-renders on signal change
  const value = useSignal(count);
  const dbl = useComputed(doubled);

  return (
    <div>
      <p>Count: {value}</p>
      <p>Doubled: {dbl}</p>
      <button onClick={() => count.update(n => n + 1)}>+1</button>
    </div>
  );
}

// Local signal (component-scoped, auto-disposed)
function LocalCounter() {
  const local = useSignal(() => signal(0)); // factory pattern
  return <button onClick={() => local.update(n => n + 1)}>{local.get()}</button>;
}
```

### 7. Vue Integration (Optional Plugin)

Composables that bridge Pulse signals with Vue's reactivity system.

**API Example:**
```typescript
import { signal, computed } from '@oxog/pulse';
import { useSignal, toVueRef } from '@oxog/pulse/vue';

const count = signal(0);

// In Vue component setup()
const countRef = toVueRef(count);   // Pulse signal → Vue ref
countRef.value++;                    // Updates both systems

// useSignal composable
const { value, set } = useSignal(count);
```

### 8. Svelte Integration (Optional Plugin)

Svelte store-compatible interface for seamless `$` syntax usage.

**API Example:**
```typescript
import { signal } from '@oxog/pulse';
import { toSvelteStore } from '@oxog/pulse/svelte';

const count = signal(0);
const countStore = toSvelteStore(count);

// In Svelte component:
// <p>{$countStore}</p>
// <button on:click={() => count.set(count.get() + 1)}>+1</button>
```

### 9. Persist Plugin

Automatically sync signal values to localStorage/sessionStorage with serialization.

**API Example:**
```typescript
import { signal } from '@oxog/pulse';
import { persist } from '@oxog/pulse/plugins';

const theme = signal('dark');
persist(theme, { key: 'app-theme', storage: 'local' });

// Value persists across page reloads
// On load: reads from localStorage
// On change: writes to localStorage
```

### 10. History Plugin (Undo/Redo)

Time-travel debugging and undo/redo support for signals.

**API Example:**
```typescript
import { signal } from '@oxog/pulse';
import { withHistory } from '@oxog/pulse/plugins';

const text = signal('');
const history = withHistory(text, { maxSize: 50 });

text.set('Hello');
text.set('Hello World');
text.set('Hello World!');

history.undo();     // text.get() === 'Hello World'
history.undo();     // text.get() === 'Hello'
history.redo();     // text.get() === 'Hello World'
history.canUndo();  // true
history.canRedo();  // true
history.entries();  // ['', 'Hello', 'Hello World', 'Hello World!']
```

### 11. Stream Operators (RxJS-Compatible Plugin)

Comprehensive operator library for stream transformation, filtering, combination, and error handling.

**API Example:**
```typescript
import { stream, pipe } from '@oxog/pulse';
import {
  map, filter, debounce, throttle,
  switchMap, mergeMap, concatMap,
  take, skip, distinctUntilChanged,
  combineLatest, withLatestFrom,
  catchError, retry, timeout,
  scan, reduce, buffer, share
} from '@oxog/pulse/operators';

const search$ = stream<string>();

const results$ = pipe(search$,
  debounce(300),
  distinctUntilChanged(),
  filter(q => q.length > 2),
  switchMap(q => fromPromise(fetchResults(q))),
  catchError(err => stream.of([])),
  share()
);

// Combination operators
const a$ = stream<number>();
const b$ = stream<string>();
const combined$ = combineLatest(a$, b$);
combined$.subscribe(([num, str]) => console.log(num, str));

// Accumulation
const sum$ = pipe(a$, scan((acc, val) => acc + val, 0));
```

---

## PLUGIN SYSTEM

### Plugin Interface

```typescript
/**
 * Plugin interface for extending Pulse kernel functionality.
 *
 * @typeParam TContext - Shared context type between plugins
 *
 * @example
 * ```typescript
 * const myPlugin: PulsePlugin = {
 *   name: 'my-plugin',
 *   version: '1.0.0',
 *   install: (kernel) => {
 *     kernel.on('signal:change', handler);
 *   }
 * };
 * pulse.use(myPlugin);
 * ```
 */
export interface PulsePlugin<TContext = unknown> {
  /** Unique plugin identifier (kebab-case) */
  name: string;

  /** Semantic version (e.g., "1.0.0") */
  version: string;

  /** Other plugins this plugin depends on */
  dependencies?: string[];

  /**
   * Called when plugin is registered.
   * @param kernel - The Pulse kernel instance
   */
  install: (kernel: PulseKernel<TContext>) => void;

  /**
   * Called after all plugins are installed.
   * @param context - Shared context object
   */
  onInit?: (context: TContext) => void | Promise<void>;

  /**
   * Called when plugin is unregistered.
   */
  onDestroy?: () => void | Promise<void>;

  /**
   * Called on error in this plugin.
   * @param error - The error that occurred
   */
  onError?: (error: Error) => void;
}
```

### Core Plugins (Always Loaded)

| Plugin | Description |
|--------|-------------|
| `SignalPlugin` | Reactive signals, computed values, and effects — TC39 Signals Proposal compliant with `.get()/.set()` + `.value` proxy access |
| `StreamPlugin` | Observable reactive streams with push-based values, subscribe/unsubscribe, and `toSignal()`/`toStream()` bridge |
| `BatchPlugin` | Synchronous batched updates via `batch()`, microtask scheduler for async batching, prevents redundant recomputations |
| `DevToolsPlugin` | Dependency graph inspection, signal change tracing, performance profiling, named signals for debugging |

### Optional Plugins (Opt-in)

| Plugin | Description | Enable |
|--------|-------------|--------|
| `ReactPlugin` | `useSignal()`, `useComputed()`, `useStream()` hooks for React 18/19 | `import { useSignal } from '@oxog/pulse/react'` |
| `VuePlugin` | `toVueRef()`, `useSignal()` composables for Vue 3 reactivity bridge | `import { toVueRef } from '@oxog/pulse/vue'` |
| `SveltePlugin` | `toSvelteStore()` for Svelte `$`-store compatibility | `import { toSvelteStore } from '@oxog/pulse/svelte'` |
| `PersistPlugin` | Auto-sync signals to localStorage/sessionStorage with serialization | `import { persist } from '@oxog/pulse/plugins'` |
| `HistoryPlugin` | Undo/redo and time-travel debugging for signals | `import { withHistory } from '@oxog/pulse/plugins'` |
| `OperatorsPlugin` | 30+ RxJS-compatible stream operators (map, filter, switchMap, combineLatest...) | `import { map, filter } from '@oxog/pulse/operators'` |

---

## API DESIGN

### Main Export

```typescript
// === Core API (always available) ===
import {
  // Signals (TC39 compliant)
  signal,           // Create reactive signal — Signal.State
  computed,         // Create derived computation — Signal.Computed
  effect,           // Create side effect — auto-tracks dependencies
  untracked,        // Read signal without tracking

  // Streams
  stream,           // Create push-based reactive stream
  pipe,             // Functional pipe composition (tree-shakeable)

  // Batching
  batch,            // Group signal updates into single flush

  // Bridge
  // signal.toStream() and stream.toSignal() are instance methods

  // DevTools
  enableDevTools,   // Enable debug mode
  getDependencyGraph, // Inspect dependency graph
  onSignalChange,   // Trace signal mutations

  // Kernel
  createPulse,      // Create new Pulse kernel instance
  getDefaultPulse,  // Get singleton instance

  // Plugin API
  use,              // Register plugin
  unregister,       // Remove plugin
  listPlugins,      // List registered plugins

  // Types (re-exported)
  type Signal,
  type Computed,
  type Effect,
  type Stream,
  type PulsePlugin,
  type PulseKernel,
  type Disposable,
  type SignalOptions,
  type StreamOptions,
  type BatchFn,
} from '@oxog/pulse';

// === Optional Plugins ===
import { useSignal, useComputed, useStream } from '@oxog/pulse/react';
import { toVueRef, useSignal as useVueSignal } from '@oxog/pulse/vue';
import { toSvelteStore } from '@oxog/pulse/svelte';
import { persist } from '@oxog/pulse/plugins';
import { withHistory } from '@oxog/pulse/plugins';
import { map, filter, debounce, switchMap, combineLatest } from '@oxog/pulse/operators';
```

### Type Definitions

```typescript
/** Reactive signal container — TC39 Signal.State compatible */
export interface Signal<T> extends Disposable {
  /** Get current value (TC39 standard) */
  get(): T;
  /** Set new value (TC39 standard) */
  set(value: T): void;
  /** Update value with function */
  update(fn: (current: T) => T): void;
  /** Property accessor (Preact/Vue style) */
  value: T;
  /** Convert signal to stream */
  toStream(): Stream<T>;
  /** Subscribe to changes */
  subscribe(listener: (value: T) => void): () => void;
  /** Peek value without tracking */
  peek(): T;
}

/** Derived computation — TC39 Signal.Computed compatible */
export interface Computed<T> extends Disposable {
  /** Get current computed value (lazy evaluation) */
  get(): T;
  /** Property accessor */
  readonly value: T;
  /** Convert to stream */
  toStream(): Stream<T>;
  /** Subscribe to changes */
  subscribe(listener: (value: T) => void): () => void;
  /** Peek value without tracking */
  peek(): T;
}

/** Side effect that auto-tracks signal dependencies */
export type Effect = Disposable;

/** Push-based reactive stream */
export interface Stream<T> extends Disposable {
  /** Push a value into the stream */
  next(value: T): void;
  /** Signal an error */
  error(err: Error): void;
  /** Complete the stream (no more values) */
  complete(): void;
  /** Subscribe to stream values */
  subscribe(observer: Observer<T> | ((value: T) => void)): () => void;
  /** Method chaining pipe */
  pipe<R>(operator: Operator<T, R>): Stream<R>;
  /** Convert stream to signal (requires initial value) */
  toSignal(initialValue: T): Signal<T>;
}

/** Observer interface for streams */
export interface Observer<T> {
  next?: (value: T) => void;
  error?: (err: Error) => void;
  complete?: () => void;
}

/** Operator function type */
export type Operator<In, Out> = (source: Stream<In>) => Stream<Out>;

/** Disposable resource */
export interface Disposable {
  dispose(): void;
  readonly disposed: boolean;
}

/** Signal creation options */
export interface SignalOptions<T> {
  /** Signal name for debugging */
  name?: string;
  /** Custom equality check (default: Object.is) */
  equals?: (a: T, b: T) => boolean;
}

/** Stream creation options */
export interface StreamOptions {
  /** Stream name for debugging */
  name?: string;
  /** Buffer size for replay (default: 0) */
  bufferSize?: number;
}
```

---

## TECHNICAL REQUIREMENTS

| Requirement | Value |
|-------------|-------|
| Runtime | Universal (Node.js + Browser + Edge/Workers) |
| Module Format | ESM + CJS dual |
| Node.js Version | >= 18 |
| TypeScript Version | >= 5.0 |
| Bundle Size (core) | < 5KB gzipped |
| Bundle Size (all plugins) | < 15KB gzipped |

---

## LLM-NATIVE REQUIREMENTS

### 1. llms.txt File

Create `/llms.txt` in project root (< 2000 tokens):

```markdown
# @oxog/pulse

> Zero-dependency reactive signals & streams library with TC39 compliance and micro-kernel plugin architecture

## Install

npm install @oxog/pulse

## Basic Usage

import { signal, computed, effect } from '@oxog/pulse';
const count = signal(0);
const doubled = computed(() => count.get() * 2);
effect(() => console.log(doubled.get()));
count.set(5); // logs: 10

## API Summary

### Signals (TC39 Compliant)
- `signal(initialValue, options?)` - Create reactive signal
- `computed(fn, options?)` - Create derived computation
- `effect(fn)` - Create auto-tracking side effect
- `untracked(fn)` - Read without dependency tracking
- `batch(fn)` - Group updates into single flush

### Streams (RxJS Alternative)
- `stream<T>()` - Create push-based reactive stream
- `pipe(source, ...operators)` - Functional composition
- `merge(...streams)` - Merge multiple streams
- `combineLatest(...streams)` - Combine latest values

### Bridge
- `signal.toStream()` - Convert signal to stream
- `stream.toSignal(initial)` - Convert stream to signal

### Signal Access (Dual API)
- `.get()` / `.set(value)` - TC39 standard methods
- `.value` - Property accessor (Preact/Vue style)
- `.update(fn)` - Functional update
- `.peek()` - Read without tracking

### Core Plugins
- `SignalPlugin` - Reactive signals, computed, effects
- `StreamPlugin` - Observable streams with pipe operators
- `BatchPlugin` - Batched synchronous updates
- `DevToolsPlugin` - Debug tracing and dependency graph

### Optional Plugins
- `ReactPlugin` - useSignal, useComputed, useStream hooks
- `VuePlugin` - Vue 3 ref-compatible composables
- `SveltePlugin` - Svelte $-store compatibility
- `PersistPlugin` - localStorage/sessionStorage sync
- `HistoryPlugin` - Undo/redo and time-travel
- `OperatorsPlugin` - 30+ RxJS-compatible operators

## Common Patterns

### Reactive Counter
import { signal, computed, effect } from '@oxog/pulse';
const count = signal(0);
const doubled = computed(() => count.get() * 2);
effect(() => console.log(doubled.get()));
count.update(n => n + 1);

### Search Stream
import { stream, pipe } from '@oxog/pulse';
import { debounce, distinctUntilChanged, switchMap } from '@oxog/pulse/operators';
const search$ = stream<string>();
const results$ = pipe(search$, debounce(300), distinctUntilChanged(), switchMap(q => fromPromise(fetch(q))));

### Signal ↔ Stream Bridge
import { signal, stream } from '@oxog/pulse';
const count = signal(0);
const count$ = count.toStream();
count$.subscribe(v => console.log(v));
count.set(42); // logs: 42

## Errors

| Code | Meaning | Solution |
|------|---------|----------|
| `SIGNAL_DISPOSED` | Signal already disposed | Check lifecycle, don't use after dispose |
| `CIRCULAR_DEPENDENCY` | Circular computed dependency | Review computed dependency chain |
| `STREAM_COMPLETED` | Stream already completed | Create new stream or check completion |
| `PLUGIN_NOT_FOUND` | Referenced plugin not registered | Register plugin before use |
| `BATCH_NESTED` | Nested batch calls | Flatten batch calls, batches don't nest |

## Links

- Docs: https://pulse.oxog.dev
- GitHub: https://github.com/ersinkoc/pulse
```

### 2. API Naming Standards

Use predictable patterns LLMs can infer:

```typescript
// ✅ GOOD - Predictable
signal()           // Create reactive signal
computed()         // Create derived computation
effect()           // Create side effect
stream()           // Create reactive stream
pipe()             // Functional composition
batch()            // Group updates
use()              // Register plugin
unregister()       // Remove plugin
list()             // List plugins
get()              // Read value
set()              // Write value
subscribe()        // Listen to changes
dispose()          // Cleanup

// ❌ BAD - Unpredictable
x(), proc(), do(), handle(), mgr(), exec()
```

### 3. JSDoc Requirements

Every public API MUST have:

```typescript
/**
 * Brief description of what this does.
 *
 * Longer explanation with context if needed.
 *
 * @param options - Configuration options
 * @param options.name - Signal name for debugging
 * @param options.equals - Custom equality function
 * @returns Description of return value
 * @throws {PulseError} When value is invalid
 *
 * @example Basic usage
 * ```typescript
 * const count = signal(0);
 * count.get(); // 0
 * count.set(5);
 * ```
 *
 * @example With options
 * ```typescript
 * const count = signal(0, { name: 'counter', equals: Object.is });
 * ```
 *
 * @see {@link computed}
 */
```

### 4. Example Organization

Minimum 30 examples in organized folders:

```
examples/
├── 01-basic/
│   ├── 01-signal-basics.ts         # signal(), get, set, update
│   ├── 02-computed-values.ts       # computed() with auto-tracking
│   ├── 03-effects.ts              # effect() side effects
│   ├── 04-value-accessor.ts       # .value property access
│   ├── 05-signal-options.ts       # name, equals options
│   └── README.md
├── 02-streams/
│   ├── 01-stream-basics.ts        # stream(), next, subscribe
│   ├── 02-functional-pipe.ts      # pipe(stream$, op1, op2)
│   ├── 03-method-chaining.ts      # stream$.pipe(op)
│   ├── 04-stream-lifecycle.ts     # complete, error, dispose
│   └── README.md
├── 03-bridge/
│   ├── 01-signal-to-stream.ts     # signal.toStream()
│   ├── 02-stream-to-signal.ts     # stream.toSignal()
│   ├── 03-mixed-composition.ts    # signals + streams together
│   └── README.md
├── 04-batch/
│   ├── 01-basic-batch.ts          # batch() usage
│   ├── 02-performance-gain.ts     # batch vs no-batch comparison
│   └── README.md
├── 05-plugins/
│   ├── 01-using-core-plugins.ts   # DevTools, batch
│   ├── 02-optional-plugins.ts     # Enabling persist, history
│   ├── 03-custom-plugin.ts        # Writing your own plugin
│   ├── 04-plugin-composition.ts   # Multiple plugins together
│   └── README.md
├── 06-operators/
│   ├── 01-transform-operators.ts  # map, scan, reduce
│   ├── 02-filter-operators.ts     # filter, take, skip, distinct
│   ├── 03-time-operators.ts       # debounce, throttle, delay
│   ├── 04-combine-operators.ts    # merge, combineLatest, withLatest
│   ├── 05-higher-order.ts         # switchMap, mergeMap, concatMap
│   ├── 06-error-operators.ts      # catchError, retry, timeout
│   └── README.md
├── 07-error-handling/
│   ├── 01-try-catch.ts
│   ├── 02-custom-errors.ts
│   ├── 03-error-recovery.ts
│   └── README.md
├── 08-typescript/
│   ├── 01-strict-types.ts
│   ├── 02-generics.ts
│   ├── 03-type-narrowing.ts
│   └── README.md
├── 09-integrations/
│   ├── react/
│   │   ├── counter.tsx             # useSignal basic
│   │   ├── todo-app.tsx            # full React app
│   │   └── nextjs-example.tsx      # Next.js SSR
│   ├── vue/
│   │   ├── counter.vue             # toVueRef basic
│   │   └── composable.vue          # useSignal composable
│   ├── svelte/
│   │   ├── counter.svelte          # toSvelteStore basic
│   │   └── sveltekit.svelte        # SvelteKit example
│   ├── express/
│   │   └── reactive-api.ts         # Express + signals
│   ├── vanilla/
│   │   └── dom-binding.ts          # Vanilla DOM reactive
│   └── README.md
├── 10-real-world/
│   ├── search-autocomplete/        # Full search with debounce + API
│   ├── form-validation/            # Reactive form with signals
│   ├── shopping-cart/              # Cart state with computed totals
│   ├── live-dashboard/             # Real-time dashboard with streams
│   ├── undo-redo-editor/           # Text editor with history plugin
│   └── README.md
└── 11-migration/
    ├── from-rxjs.ts                # RxJS → Pulse migration guide
    ├── from-preact-signals.ts      # Preact Signals → Pulse
    ├── from-mobx.ts                # MobX → Pulse
    └── README.md
```

Each example MUST:
- Run with `npx tsx examples/01-basic/01-signal-basics.ts`
- Include expected output in comments
- Have explanatory comments
- Follow package's TypeScript standards

### 5. README Structure

First 500 tokens are critical:

```markdown
# @oxog/pulse

> Zero-dependency reactive signals & streams library with TC39 compliance and micro-kernel plugin architecture

[![npm](badge)](link) [![bundle size](badge)](link) [![coverage](badge)](link)

## TL;DR

import { signal, computed, effect } from '@oxog/pulse';
const count = signal(0);
const doubled = computed(() => count.get() * 2);
effect(() => console.log(doubled.get()));
count.set(5); // logs: 10

## Install

npm install @oxog/pulse

## Quick Start
<!-- 3-5 step reactive flow -->

## API Reference
<!-- Tables + examples -->

## Examples
<!-- Link to examples/ -->

## Plugins
<!-- Core + Optional tables -->

## Migration
<!-- From RxJS, Preact Signals, MobX -->

## FAQ
<!-- Common questions -->
```

### 6. Package.json Keywords

```json
{
  "keywords": [
    "signals",
    "reactive",
    "streams",
    "observable",
    "rxjs-alternative",
    "zero-dependency",
    "typescript",
    "plugin",
    "micro-kernel",
    "tc39-signals",
    "state-management",
    "oxog"
  ]
}
```

---

## PROJECT STRUCTURE

```
pulse/
├── .github/
│   └── workflows/
│       └── deploy.yml          # Website deploy ONLY
├── src/
│   ├── index.ts                # Main entry, public exports
│   ├── kernel.ts               # Pulse micro kernel core
│   ├── types.ts                # Type definitions (JSDoc rich!)
│   ├── errors.ts               # Custom error classes (PulseError, SignalError, StreamError)
│   ├── core/                   # Core internal modules
│   │   ├── dependency-graph.ts # Reactive dependency tracking
│   │   ├── scheduler.ts        # Microtask scheduler
│   │   └── disposal.ts         # Cleanup and disposal management
│   ├── plugins/
│   │   ├── index.ts            # Plugin exports
│   │   ├── core/               # Core plugins (always loaded)
│   │   │   ├── index.ts
│   │   │   ├── signal-plugin.ts    # signal(), computed(), effect()
│   │   │   ├── stream-plugin.ts    # stream(), pipe(), operators bridge
│   │   │   ├── batch-plugin.ts     # batch(), scheduler integration
│   │   │   └── devtools-plugin.ts  # debug, trace, dependency graph
│   │   └── optional/           # Optional plugins (opt-in)
│   │       ├── index.ts
│   │       ├── react-plugin.ts     # useSignal, useComputed, useStream
│   │       ├── vue-plugin.ts       # toVueRef, useSignal composable
│   │       ├── svelte-plugin.ts    # toSvelteStore
│   │       ├── persist-plugin.ts   # localStorage/sessionStorage sync
│   │       ├── history-plugin.ts   # undo/redo, time-travel
│   │       └── operators-plugin.ts # 30+ stream operators
│   └── utils/                  # Internal utilities
│       ├── index.ts
│       ├── equality.ts         # Equality comparators
│       ├── queue.ts            # Internal queue implementation
│       └── is.ts               # Type checks
├── tests/
│   ├── unit/
│   │   ├── kernel.test.ts
│   │   ├── core/
│   │   │   ├── dependency-graph.test.ts
│   │   │   ├── scheduler.test.ts
│   │   │   └── disposal.test.ts
│   │   ├── plugins/
│   │   │   ├── signal-plugin.test.ts
│   │   │   ├── stream-plugin.test.ts
│   │   │   ├── batch-plugin.test.ts
│   │   │   ├── devtools-plugin.test.ts
│   │   │   ├── react-plugin.test.ts
│   │   │   ├── vue-plugin.test.ts
│   │   │   ├── svelte-plugin.test.ts
│   │   │   ├── persist-plugin.test.ts
│   │   │   ├── history-plugin.test.ts
│   │   │   └── operators-plugin.test.ts
│   │   └── utils/
│   ├── integration/
│   │   ├── signal-stream-bridge.test.ts
│   │   ├── batch-effects.test.ts
│   │   ├── plugin-composition.test.ts
│   │   └── full-flow.test.ts
│   └── fixtures/
│       └── test-helpers.ts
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
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── index.ts            # MCP Server entry
│   │   ├── tools/
│   │   │   ├── search.ts       # Documentation search
│   │   │   ├── examples.ts     # Example retrieval
│   │   │   └── api.ts          # API reference lookup
│   │   └── data/
│   │       ├── docs.json       # Searchable docs
│   │       └── examples/       # Example files
│   └── README.md
├── website/
│   ├── public/
│   │   ├── CNAME               # pulse.oxog.dev
│   │   ├── llms.txt            # Copied from root
│   │   ├── favicon.svg
│   │   └── og-image.png
│   ├── src/
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── index.css
│   │   ├── components/
│   │   │   ├── ui/             # shadcn/ui components
│   │   │   ├── layout/
│   │   │   │   ├── Layout.tsx
│   │   │   │   ├── Header.tsx
│   │   │   │   ├── Sidebar.tsx
│   │   │   │   └── Footer.tsx
│   │   │   ├── code/
│   │   │   │   ├── CodeBlock.tsx   # IDE-style @oxog/codeshine wrapper
│   │   │   │   └── CodePreview.tsx
│   │   │   ├── home/
│   │   │   │   ├── Hero.tsx
│   │   │   │   ├── Features.tsx
│   │   │   │   └── Stats.tsx
│   │   │   └── common/
│   │   │       ├── ThemeToggle.tsx
│   │   │       ├── CopyButton.tsx
│   │   │       ├── GitHubStar.tsx
│   │   │       ├── InstallTabs.tsx
│   │   │       └── SearchDialog.tsx
│   │   ├── pages/
│   │   │   ├── Home.tsx
│   │   │   ├── docs/
│   │   │   │   ├── Introduction.tsx
│   │   │   │   ├── Installation.tsx
│   │   │   │   ├── QuickStart.tsx
│   │   │   │   ├── Signals.tsx
│   │   │   │   ├── Streams.tsx
│   │   │   │   ├── Bridge.tsx
│   │   │   │   └── Batch.tsx
│   │   │   ├── api/
│   │   │   │   ├── Overview.tsx
│   │   │   │   ├── Functions.tsx
│   │   │   │   └── Types.tsx
│   │   │   ├── Examples.tsx
│   │   │   ├── Plugins.tsx
│   │   │   ├── Migration.tsx
│   │   │   └── Playground.tsx
│   │   ├── hooks/
│   │   │   ├── useTheme.ts
│   │   │   └── useClipboard.ts
│   │   └── lib/
│   │       ├── utils.ts
│   │       └── constants.ts
│   ├── index.html
│   ├── vite.config.ts
│   ├── tailwind.config.ts
│   ├── components.json
│   ├── tsconfig.json
│   └── package.json
├── llms.txt                    # LLM reference (< 2000 tokens)
├── SPECIFICATION.md
├── IMPLEMENTATION.md
├── TASKS.md
├── README.md
├── CHANGELOG.md
├── LICENSE                     # MIT
├── package.json
├── tsconfig.json
├── tsup.config.ts
├── vitest.config.ts
└── .gitignore
```

---

## Website Requirements

Create a documentation website following these specifications:

### Technology Stack
- React 19 + Vite 6 + TypeScript
- Tailwind CSS v4 (CSS-first configuration)
- shadcn/ui for UI components
- @oxog/codeshine for syntax highlighting
- Lucide React for icons
- React Router 7 for routing
- JetBrains Mono + Inter fonts

### @oxog/codeshine Integration

Use @oxog/codeshine for ALL code blocks:
```tsx
import { CodeBlock } from '@oxog/codeshine/react';

// Theme must sync with app theme
const codeTheme = isDarkMode ? 'github-dark' : 'github-light';

<CodeBlock
  code={code}
  language="typescript"
  theme={codeTheme}
  lineNumbers
  copyButton
/>
```

### Required Features
- IDE-style code blocks with macOS traffic lights
- Dark/Light theme toggle (synced with codeshine)
- GitHub star button with real count
- Footer: "Made with ❤️ by Ersin KOÇ"
- Links to github.com/ersinkoc/pulse
- npm package link
- CNAME: pulse.oxog.dev
- Mobile responsive (320px - 1920px)
- Search dialog (Cmd+K)
- Install command tabs (npm/yarn/pnpm/bun)

### Required Pages
1. **Landing Page** — Hero, features grid, quick example, stats bar
2. **Docs** — Getting started, signals, streams, bridge, batch
3. **API Reference** — All public functions, types, examples
4. **Examples** — Categorized, copy-paste ready
5. **Plugins** — Core + Optional, custom plugin guide
6. **Migration** — From RxJS, Preact Signals, MobX
7. **Playground** — Live code editor with output

### Code Block Wrapper Component

Create wrapper that provides:
- macOS-style window chrome (traffic light dots)
- Filename display
- Language badge
- Copy button with feedback
- Theme-aware (dark: github-dark, light: github-light)

---

## GITHUB ACTIONS

Single workflow file: `.github/workflows/deploy.yml`

```yaml
name: Deploy Website

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: "pages"
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm run test:coverage

      - name: Build package
        run: npm run build

      - name: Build website
        working-directory: ./website
        run: |
          npm ci
          npm run build

      - name: Setup Pages
        uses: actions/configure-pages@v4

      - name: Upload artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: './website/dist'

  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
```

---

## CONFIG FILES

### tsup.config.ts

```typescript
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: [
    'src/index.ts',
    'src/plugins/index.ts',
    'src/plugins/optional/react-plugin.ts',
    'src/plugins/optional/vue-plugin.ts',
    'src/plugins/optional/svelte-plugin.ts',
    'src/plugins/optional/operators-plugin.ts',
  ],
  format: ['cjs', 'esm'],
  dts: true,
  splitting: false,
  sourcemap: true,
  clean: true,
  treeshake: true,
  minify: false,
  external: ['react', 'vue', 'svelte'],
});
```

### vitest.config.ts

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'tests/',
        'website/',
        'examples/',
        'mcp-server/',
        '*.config.*',
      ],
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100,
      },
    },
  },
});
```

### package.json

```json
{
  "name": "@oxog/pulse",
  "version": "1.0.0",
  "description": "Zero-dependency reactive signals & streams library with TC39 compliance, unified API, and micro-kernel plugin architecture",
  "type": "module",
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": {
        "types": "./dist/index.d.ts",
        "default": "./dist/index.js"
      },
      "require": {
        "types": "./dist/index.d.cts",
        "default": "./dist/index.cjs"
      }
    },
    "./plugins": {
      "import": {
        "types": "./dist/plugins/index.d.ts",
        "default": "./dist/plugins/index.js"
      },
      "require": {
        "types": "./dist/plugins/index.d.cts",
        "default": "./dist/plugins/index.cjs"
      }
    },
    "./react": {
      "import": {
        "types": "./dist/plugins/optional/react-plugin.d.ts",
        "default": "./dist/plugins/optional/react-plugin.js"
      },
      "require": {
        "types": "./dist/plugins/optional/react-plugin.d.cts",
        "default": "./dist/plugins/optional/react-plugin.cjs"
      }
    },
    "./vue": {
      "import": {
        "types": "./dist/plugins/optional/vue-plugin.d.ts",
        "default": "./dist/plugins/optional/vue-plugin.js"
      },
      "require": {
        "types": "./dist/plugins/optional/vue-plugin.d.cts",
        "default": "./dist/plugins/optional/vue-plugin.cjs"
      }
    },
    "./svelte": {
      "import": {
        "types": "./dist/plugins/optional/svelte-plugin.d.ts",
        "default": "./dist/plugins/optional/svelte-plugin.js"
      },
      "require": {
        "types": "./dist/plugins/optional/svelte-plugin.d.cts",
        "default": "./dist/plugins/optional/svelte-plugin.cjs"
      }
    },
    "./operators": {
      "import": {
        "types": "./dist/plugins/optional/operators-plugin.d.ts",
        "default": "./dist/plugins/optional/operators-plugin.js"
      },
      "require": {
        "types": "./dist/plugins/optional/operators-plugin.d.cts",
        "default": "./dist/plugins/optional/operators-plugin.cjs"
      }
    }
  },
  "files": ["dist"],
  "sideEffects": false,
  "scripts": {
    "build": "tsup",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "lint": "eslint src/",
    "format": "prettier --write .",
    "typecheck": "tsc --noEmit",
    "prepublishOnly": "npm run build && npm run test:coverage"
  },
  "keywords": [
    "signals",
    "reactive",
    "streams",
    "observable",
    "rxjs-alternative",
    "zero-dependency",
    "typescript",
    "plugin",
    "micro-kernel",
    "tc39-signals",
    "state-management",
    "oxog"
  ],
  "author": "Ersin Koç",
  "license": "MIT",
  "repository": {
    "type": "git",
    "url": "git+https://github.com/ersinkoc/pulse.git"
  },
  "bugs": {
    "url": "https://github.com/ersinkoc/pulse/issues"
  },
  "homepage": "https://pulse.oxog.dev",
  "engines": {
    "node": ">=18"
  },
  "peerDependencies": {
    "react": ">=18.0.0",
    "vue": ">=3.0.0",
    "svelte": ">=4.0.0"
  },
  "peerDependenciesMeta": {
    "react": { "optional": true },
    "vue": { "optional": true },
    "svelte": { "optional": true }
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "@vitest/coverage-v8": "^2.0.0",
    "eslint": "^9.0.0",
    "prettier": "^3.0.0",
    "tsup": "^8.0.0",
    "typescript": "^5.0.0",
    "vitest": "^2.0.0"
  }
}
```

---

## IMPLEMENTATION CHECKLIST

### Before Starting
- [ ] Create SPECIFICATION.md with complete spec
- [ ] Create IMPLEMENTATION.md with architecture
- [ ] Create TASKS.md with ordered task list
- [ ] All three documents reviewed and complete

### During Implementation
- [ ] Follow TASKS.md sequentially
- [ ] Write tests before or with each feature
- [ ] Maintain 100% coverage throughout
- [ ] JSDoc on every public API with @example
- [ ] Create examples as features are built

### Package Completion
- [ ] All tests passing (100%)
- [ ] Coverage at 100% (lines, branches, functions)
- [ ] No TypeScript errors
- [ ] ESLint passes
- [ ] Package builds without errors

### LLM-Native Completion
- [ ] llms.txt created (< 2000 tokens)
- [ ] llms.txt copied to website/public/
- [ ] README first 500 tokens optimized
- [ ] All public APIs have JSDoc + @example
- [ ] 30+ examples in organized folders
- [ ] package.json has 12 keywords
- [ ] API uses standard naming patterns
- [ ] MCP Server implemented with 3 tools (search, examples, API reference)

### Website Completion
- [ ] All 7 pages implemented (Home, Docs, API, Examples, Plugins, Migration, Playground)
- [ ] IDE-style code blocks with line numbers via @oxog/codeshine
- [ ] Copy buttons working
- [ ] Dark/Light theme toggle synced with codeshine
- [ ] CNAME file with pulse.oxog.dev
- [ ] Mobile responsive
- [ ] Footer with "Made with ❤️ by Ersin KOÇ", MIT, GitHub only
- [ ] Search dialog (Cmd+K)

### Final Verification
- [ ] `npm run build` succeeds
- [ ] `npm run test:coverage` shows 100%
- [ ] Website builds without errors
- [ ] All examples run successfully
- [ ] README is complete and accurate
- [ ] llms.txt is under 2000 tokens
- [ ] MCP server works

---

## BEGIN IMPLEMENTATION

Start by creating **SPECIFICATION.md** with the complete package specification based on everything above.

Then create **IMPLEMENTATION.md** with architecture decisions including:
- Dependency graph algorithm (topological sort for computed chain)
- Scheduler design (synchronous batch + microtask async)
- Memory management (WeakRef for auto-cleanup)
- Stream backpressure strategy
- Plugin isolation and error boundaries

Then create **TASKS.md** with ordered, numbered tasks.

Only after all three documents are complete, begin implementing code by following TASKS.md sequentially.

**Remember:**
- This package will be published to npm as `@oxog/pulse`
- It must be production-ready
- Zero runtime dependencies
- 100% test coverage
- Professionally documented
- LLM-native design with MCP server
- Beautiful documentation website at pulse.oxog.dev
- TC39 Signals Proposal compliance
- Universal runtime (Node.js + Browser + Edge/Workers)
- Framework bindings for React, Vue, Svelte as optional plugins
- 30+ organized examples with migration guides from RxJS, Preact Signals, MobX
