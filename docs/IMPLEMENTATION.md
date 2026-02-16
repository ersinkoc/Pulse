# @oxog/pulse - Implementation Guide

## 1. Architecture Overview

```
┌──────────────────────────────────────────────────────────────┐
│                        User Code                              │
│   signal() · computed() · effect() · stream() · pipe()       │
├──────────────────────────────────────────────────────────────┤
│                   Plugin Registry API                         │
│          use() · unregister() · listPlugins() · on()         │
├─────────┬─────────┬─────────┬──────────┬─────────────────────┤
│ Signal  │ Stream  │ Batch   │ DevTools │   Optional Plugins  │
│ Plugin  │ Plugin  │ Plugin  │ Plugin   │ React/Vue/Svelte/..│
├─────────┴─────────┴─────────┴──────────┴─────────────────────┤
│                      Pulse Kernel                             │
│  Dependency Graph · Scheduler · Dispose · Error Boundary     │
├──────────────────────────────────────────────────────────────┤
│                     Internal Utilities                        │
│            equality · queue · type-checks                     │
└──────────────────────────────────────────────────────────────┘
```

---

## 2. Pulse Kernel Design

### 2.1 Kernel Responsibilities

The kernel is minimal and delegates most work to plugins:

1. **Plugin Lifecycle Management**
   - Registration with dependency resolution
   - Installation order based on dependencies
   - Cleanup on unregister

2. **Event System**
   - Pub/sub for inter-plugin communication
   - Typed events for signal/stream lifecycle

3. **Global State**
   - Single shared context
   - Currently executing effect tracking
   - Batch depth counter

### 2.2 Kernel Implementation

```typescript
class PulseKernelImpl implements PulseKernel {
  private plugins = new Map<string, PulsePlugin>();
  private eventHandlers = new Map<string, Set<EventHandler>>();
  private batchDepth = 0;
  private pendingEffects = new Set<EffectNode>();
  private currentEffect: EffectNode | null = null;
  
  // Global tracking for dependency graph
  private signalDependencies = new Map<SignalNode, Set<EffectNode | ComputedNode>>();
  private computedDependencies = new Map<ComputedNode, Set<SignalNode | ComputedNode>>();
}
```

### 2.3 Dependency Graph Algorithm

**Approach:** Topological sort with cycle detection for computed chain.

```
Signal A ──┐
           ├──► Computed C ──┐
Signal B ──┘                 ├──► Computed E
                             │
Signal D ────────────────────┘

Order: [A, B, D] → [C] → [E]
```

**Algorithm:**
1. When signal changes, mark all dependents as dirty
2. Dirty computed values are re-evaluated lazily on read
3. Use depth-first traversal for propagation
4. Detect cycles by tracking current evaluation path

```typescript
function propagateChange(signal: SignalNode): void {
  const dependents = this.getDependents(signal);
  
  for (const dependent of dependents) {
    if (dependent instanceof ComputedNode) {
      dependent.dirty = true;
      propagateChange(dependent); // Recursive propagation
    }
    if (dependent instanceof EffectNode) {
      this.scheduleEffect(dependent);
    }
  }
}
```

**Cycle Detection:**
```typescript
function detectCycle(node: Node, path: Set<Node>): boolean {
  if (path.has(node)) return true;
  path.add(node);
  
  for (const dep of node.dependencies) {
    if (detectCycle(dep, path)) return true;
  }
  
  path.delete(node);
  return false;
}
```

---

## 3. Scheduler Design

### 3.1 Synchronous Batch + Microtask Async

**Two-phase update strategy:**

1. **Synchronous Phase (Batch)**
   - All signal mutations within `batch()` are collected
   - Effects are scheduled but not executed
   - Computed marked dirty but not re-evaluated

2. **Async Phase (Microtask)**
   - After batch completes, schedule microtask
   - Flush all pending effects
   - Re-evaluate dirty computed values on-demand

```typescript
class Scheduler {
  private pendingEffects = new Set<EffectNode>();
  private flushing = false;
  private batchDepth = 0;
  
  batch<T>(fn: () => T): T {
    this.batchDepth++;
    try {
      return fn();
    } finally {
      this.batchDepth--;
      if (this.batchDepth === 0) {
        this.scheduleFlush();
      }
    }
  }
  
  scheduleEffect(effect: EffectNode): void {
    if (this.batchDepth > 0) {
      this.pendingEffects.add(effect);
    } else {
      this.runEffect(effect);
    }
  }
  
  private scheduleFlush(): void {
    if (this.flushing) return;
    this.flushing = true;
    
    queueMicrotask(() => {
      this.flushEffects();
      this.flushing = false;
    });
  }
  
  private flushEffects(): void {
    const effects = [...this.pendingEffects];
    this.pendingEffects.clear();
    
    for (const effect of effects) {
      this.runEffect(effect);
    }
  }
}
```

### 3.2 Priority-Based Execution

Effects can have priorities for deterministic ordering:

```typescript
enum EffectPriority {
  High = 0,    // UI updates
  Normal = 1,  // Default
  Low = 2,     // Analytics, logging
}
```

---

## 4. Memory Management

### 4.1 WeakRef for Auto-Cleanup

Use WeakRef to track signals without preventing GC:

```typescript
class DependencyGraph {
  // WeakRef allows GC of signals when no strong references exist
  private dependencies = new WeakMap<SignalNode, Set<WeakRef<EffectNode>>>();
  
  track(signal: SignalNode, effect: EffectNode): void {
    if (!this.dependencies.has(signal)) {
      this.dependencies.set(signal, new Set());
    }
    this.dependencies.get(signal)!.add(new WeakRef(effect));
  }
  
  getDependents(signal: SignalNode): EffectNode[] {
    const weakRefs = this.dependencies.get(signal);
    if (!weakRefs) return [];
    
    const result: EffectNode[] = [];
    for (const ref of weakRefs) {
      const node = ref.deref();
      if (node && !node.disposed) {
        result.push(node);
      } else {
        weakRefs.delete(ref); // Cleanup dead refs
      }
    }
    return result;
  }
}
```

### 4.2 FinalizationRegistry for Cleanup

```typescript
const signalRegistry = new FinalizationRegistry((heldValue: string) => {
  // Cleanup any remaining references when signal is GC'd
  cleanupSignalReferences(heldValue);
});
```

### 4.3 Disposal Pattern

All disposable resources follow this pattern:

```typescript
interface Disposable {
  dispose(): void;
  readonly disposed: boolean;
}

class SignalNode<T> implements Disposable {
  private _disposed = false;
  
  get disposed(): boolean {
    return this._disposed;
  }
  
  dispose(): void {
    if (this._disposed) return;
    this._disposed = true;
    
    // Remove from dependency graph
    removeFromDependencyGraph(this);
    
    // Clear all references
    this.subscribers.clear();
    this.dependents.clear();
  }
}
```

---

## 5. Stream Implementation

### 5.1 Push-Based Stream Model

Streams are push-based with observer pattern:

```typescript
class StreamImpl<T> implements Stream<T> {
  private observers = new Set<Observer<T>>();
  private _completed = false;
  private _error: Error | null = null;
  private buffer: T[] = [];
  
  constructor(private options: StreamOptions = {}) {}
  
  next(value: T): void {
    if (this._completed) {
      throw new PulseError('STREAM_COMPLETED', 'Cannot push to completed stream');
    }
    
    if (this.options.bufferSize && this.options.bufferSize > 0) {
      this.buffer.push(value);
      if (this.buffer.length > this.options.bufferSize) {
        this.buffer.shift();
      }
    }
    
    for (const observer of this.observers) {
      try {
        observer.next?.(value);
      } catch (err) {
        this.handleError(err as Error);
      }
    }
  }
  
  subscribe(observer: Observer<T> | ((value: T) => void)): () => void {
    if (typeof observer === 'function') {
      observer = { next: observer };
    }
    
    this.observers.add(observer);
    
    // Replay buffer for new subscribers
    for (const value of this.buffer) {
      observer.next?.(value);
    }
    
    return () => {
      this.observers.delete(observer);
    };
  }
}
```

### 5.2 Backpressure Strategy

**Strategy:** Buffer + Drop Oldest

- Configurable buffer size (default: 0, no buffering)
- When buffer full, drop oldest value
- Never block producer

```typescript
class BoundedStream<T> extends StreamImpl<T> {
  private buffer: T[] = [];
  
  next(value: T): void {
    if (this.options.bufferSize && this.buffer.length >= this.options.bufferSize) {
      this.buffer.shift(); // Drop oldest
    }
    super.next(value);
  }
}
```

### 5.3 Cold vs Hot Streams

**Hot Stream (default):**
- Multiple subscribers share same source
- Values emitted regardless of subscribers

**Cold Stream (via operator):**
- Each subscription creates new source
- Lazy evaluation

```typescript
function cold<T>(factory: () => Stream<T>): Stream<T> {
  return {
    subscribe: (observer) => {
      const source = factory();
      return source.subscribe(observer);
    }
  } as Stream<T>;
}
```

---

## 6. Operator Implementation

### 6.1 Operator Pattern

All operators follow the same pattern:

```typescript
type Operator<In, Out> = (source: Stream<In>) => Stream<Out>;

function map<In, Out>(fn: (value: In) => Out): Operator<In, Out> {
  return (source: Stream<In>): Stream<Out> => {
    const output = stream<Out>();
    
    source.subscribe({
      next: (value) => {
        try {
          output.next(fn(value));
        } catch (err) {
          output.error(err as Error);
        }
      },
      error: (err) => output.error(err),
      complete: () => output.complete()
    });
    
    return output;
  };
}
```

### 6.2 Higher-Order Operators

**switchMap:** Cancel previous inner stream on new value

```typescript
function switchMap<In, Out>(fn: (value: In) => Stream<Out>): Operator<In, Out> {
  return (source: Stream<In>): Stream<Out> => {
    const output = stream<Out>();
    let currentSubscription: (() => void) | null = null;
    
    source.subscribe({
      next: (value) => {
        currentSubscription?.(); // Cancel previous
        const inner = fn(value);
        currentSubscription = inner.subscribe({
          next: (v) => output.next(v),
          error: (e) => output.error(e),
          complete: () => { currentSubscription = null; }
        });
      },
      error: (e) => output.error(e),
      complete: () => output.complete()
    });
    
    return output;
  };
}
```

### 6.3 Time-Based Operators

**debounce:** Emit only after silence period

```typescript
function debounce<T>(ms: number): Operator<T, T> {
  return (source: Stream<T>): Stream<T> => {
    const output = stream<T>();
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    
    source.subscribe({
      next: (value) => {
        if (timeoutId) clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
          output.next(value);
          timeoutId = null;
        }, ms);
      },
      error: (e) => output.error(e),
      complete: () => {
        if (timeoutId) {
          clearTimeout(timeoutId);
          // Emit last pending value on complete
        }
        output.complete();
      }
    });
    
    return output;
  };
}
```

---

## 7. Plugin Isolation & Error Boundaries

### 7.1 Error Boundary Pattern

Each plugin is wrapped in an error boundary:

```typescript
function wrapPlugin<TContext>(plugin: PulsePlugin<TContext>): PulsePlugin<TContext> {
  return {
    ...plugin,
    install: (kernel) => {
      try {
        plugin.install(kernel);
      } catch (err) {
        kernel.emit('plugin:error', { plugin: plugin.name, error: err });
        if (plugin.onError) {
          plugin.onError(err as Error);
        }
      }
    },
    onDestroy: async () => {
      try {
        await plugin.onDestroy?.();
      } catch (err) {
        kernel.emit('plugin:error', { plugin: plugin.name, error: err });
      }
    }
  };
}
```

### 7.2 Plugin Dependency Resolution

```typescript
function resolveDependencies(
  plugins: PulsePlugin[],
  registered: Map<string, PulsePlugin>
): PulsePlugin[] {
  const sorted: PulsePlugin[] = [];
  const visited = new Set<string>();
  const visiting = new Set<string>();
  
  function visit(plugin: PulsePlugin): void {
    if (visited.has(plugin.name)) return;
    if (visiting.has(plugin.name)) {
      throw new PulseError('PLUGIN_DEPENDENCY_CYCLE', `Circular dependency: ${plugin.name}`);
    }
    
    visiting.add(plugin.name);
    
    for (const depName of plugin.dependencies || []) {
      const dep = registered.get(depName);
      if (!dep) {
        throw new PulseError('PLUGIN_DEPENDENCY_MISSING', 
          `Plugin ${plugin.name} requires ${depName}`);
      }
      visit(dep);
    }
    
    visiting.delete(plugin.name);
    visited.add(plugin.name);
    sorted.push(plugin);
  }
  
  for (const plugin of plugins) {
    visit(plugin);
  }
  
  return sorted;
}
```

---

## 8. Signal ↔ Stream Bridge

### 8.1 Signal to Stream

```typescript
class SignalImpl<T> implements Signal<T> {
  toStream(): Stream<T> {
    const output = stream<T>();
    
    // Subscribe to signal changes
    const unsubscribe = this.subscribe((value) => {
      output.next(value);
    });
    
    // Clean up subscription when stream is disposed
    const originalDispose = output.dispose.bind(output);
    output.dispose = () => {
      unsubscribe();
      originalDispose();
    };
    
    // Emit current value immediately
    output.next(this.get());
    
    return output;
  }
}
```

### 8.2 Stream to Signal

```typescript
class StreamImpl<T> implements Stream<T> {
  toSignal(initialValue: T): Signal<T> {
    const sig = signal(initialValue);
    
    const unsubscribe = this.subscribe({
      next: (value) => sig.set(value),
      error: (err) => console.error('Stream error in toSignal:', err)
    });
    
    // Clean up on signal disposal
    const originalDispose = sig.dispose.bind(sig);
    sig.dispose = () => {
      unsubscribe();
      originalDispose();
    };
    
    return sig;
  }
}
```

---

## 9. Framework Integration Patterns

### 9.1 React Hooks Pattern

```typescript
function useSignal<T>(signal: Signal<T>): T {
  const [, forceUpdate] = useReducer((x) => x + 1, 0);
  
  useEffect(() => {
    return signal.subscribe(() => forceUpdate());
  }, [signal]);
  
  return signal.get();
}
```

### 9.2 Vue Composable Pattern

```typescript
function toVueRef<T>(signal: Signal<T>): Ref<T> {
  const ref = vueRef(signal.get());
  
  watchEffect(() => {
    ref.value = signal.get();
  });
  
  return ref;
}
```

### 9.3 Svelte Store Pattern

```typescript
function toSvelteStore<T>(signal: Signal<T>): SvelteStore<T> {
  return {
    subscribe: (run) => {
      run(signal.get());
      return signal.subscribe(run);
    },
    set: (value) => signal.set(value),
    update: (fn) => signal.update(fn)
  };
}
```

---

## 10. Performance Optimizations

### 10.1 Lazy Computed Evaluation

Computed values are only re-evaluated when read:

```typescript
class ComputedImpl<T> implements Computed<T> {
  private _value: T | undefined;
  private _dirty = true;
  
  get(): T {
    if (this._dirty) {
      this._value = this.recompute();
      this._dirty = false;
    }
    return this._value!;
  }
  
  private recompute(): T {
    // Track dependencies during computation
    const prevEffect = currentEffect;
    currentEffect = this;
    
    try {
      return this.fn();
    } finally {
      currentEffect = prevEffect;
    }
  }
}
```

### 10.2 Batch Effect Deduplication

When batching, deduplicate effects to prevent redundant runs:

```typescript
class Scheduler {
  private pendingEffects = new Set<EffectNode>(); // Set for dedup
  
  batch<T>(fn: () => T): T {
    this.batchDepth++;
    try {
      return fn();
    } finally {
      this.batchDepth--;
      if (this.batchDepth === 0) {
        this.flush();
      }
    }
  }
  
  private flush(): void {
    // Set ensures each effect runs only once
    for (const effect of this.pendingEffects) {
      this.runEffect(effect);
    }
    this.pendingEffects.clear();
  }
}
```

### 10.3 Equality Check Skip

Skip effect runs when new value equals old value:

```typescript
class SignalImpl<T> {
  set(value: T): void {
    if (this.equals(this._value, value)) return;
    this._value = value;
    this.notifyDependents();
  }
  
  private equals(a: T, b: T): boolean {
    return Object.is(a, b);
  }
}
```

---

## 11. Bundle Size Optimization

### 11.1 Tree-Shaking Strategy

- All operators exported as individual functions
- No barrel re-exports in main bundle
- Explicit imports for optional plugins

```typescript
// ✅ Tree-shakeable - only imports map
import { map } from '@oxog/pulse/operators';

// ❌ Would prevent tree-shaking
import * as operators from '@oxog/pulse/operators';
```

### 11.2 Code Splitting

Optional plugins are separate entry points:

```
dist/
├── index.js          # Core (~3KB)
├── react.js          # React plugin (~0.5KB)
├── vue.js            # Vue plugin (~0.5KB)
├── svelte.js         # Svelte plugin (~0.5KB)
├── operators.js      # All operators (~6KB)
└── plugins.js        # Persist, History (~1KB)
```

---

## 12. Testing Strategy

### 12.1 Unit Tests

- Each module tested in isolation
- Mock kernel for plugin tests
- Edge cases covered (null, undefined, errors)

### 12.2 Integration Tests

- Signal → Stream → Signal round-trip
- Batch with nested effects
- Plugin composition

### 12.3 Coverage Requirements

```typescript
// vitest.config.ts
coverage: {
  thresholds: {
    lines: 100,
    functions: 100,
    branches: 100,
    statements: 100
  }
}
```
