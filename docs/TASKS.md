# @oxog/pulse - Task List

Tasks are ordered by dependency. Complete each task before moving to the next.

---

## Phase 1: Project Setup

### Task 1.1: Initialize Package Structure
- [ ] Create `package.json` with all required fields
- [ ] Create `tsconfig.json` with strict mode
- [ ] Create `tsup.config.ts` for building
- [ ] Create `vitest.config.ts` with coverage thresholds
- [ ] Create `.gitignore`
- [ ] Create `LICENSE` (MIT)
- [ ] Create directory structure:
  ```
  src/
  ├── index.ts
  ├── kernel.ts
  ├── types.ts
  ├── errors.ts
  ├── core/
  ├── plugins/
  │   ├── core/
  │   └── optional/
  └── utils/
  tests/
  ├── unit/
  ├── integration/
  └── fixtures/
  examples/
  ```

### Task 1.2: Create Core Type Definitions
**Depends on:** Task 1.1
- [ ] Create `src/types.ts`
  - [ ] `Disposable` interface
  - [ ] `Signal<T>` interface
  - [ ] `Computed<T>` interface
  - [ ] `Effect` type
  - [ ] `Stream<T>` interface
  - [ ] `Observer<T>` interface
  - [ ] `Operator<In, Out>` type
  - [ ] `SignalOptions<T>` interface
  - [ ] `StreamOptions` interface
  - [ ] `PulsePlugin<TContext>` interface
  - [ ] `PulseKernel<TContext>` interface
  - [ ] All JSDoc with @example

### Task 1.3: Create Error Classes
**Depends on:** Task 1.2
- [ ] Create `src/errors.ts`
  - [ ] `PulseError` class with code and details
  - [ ] `PulseErrorCode` union type
  - [ ] Error messages for each code
  - [ ] Unit tests

### Task 1.4: Create Internal Utilities
**Depends on:** Task 1.2
- [ ] Create `src/utils/equality.ts`
  - [ ] `strictEqual(a, b)` - Object.is wrapper
  - [ ] `shallowEqual(a, b)` - Shallow comparison
  - [ ] Unit tests
- [ ] Create `src/utils/queue.ts`
  - [ ] `Queue<T>` class with enqueue/dequeue/peek
  - [ ] `PriorityQueue<T>` class
  - [ ] Unit tests
- [ ] Create `src/utils/is.ts`
  - [ ] `isFunction(val)`
  - [ ] `isObject(val)`
  - [ ] `isPromise(val)`
  - [ ] `isArray(val)`
  - [ ] Unit tests
- [ ] Create `src/utils/index.ts` barrel export

---

## Phase 2: Core Infrastructure

### Task 2.1: Implement Dependency Graph
**Depends on:** Task 1.4
- [ ] Create `src/core/dependency-graph.ts`
  - [ ] `DependencyGraph` class
  - [ ] `track(source, dependent)` - Add edge
  - [ ] `untrack(source, dependent)` - Remove edge
  - [ ] `getDependents(source)` - Get all dependents
  - [ ] `getDependencies(dependent)` - Get all dependencies
  - [ ] `detectCycle()` - Cycle detection
  - [ ] `clear(node)` - Remove all edges for node
  - [ ] Use WeakRef for memory management
  - [ ] Unit tests (100% coverage)

### Task 2.2: Implement Scheduler
**Depends on:** Task 1.4
- [ ] Create `src/core/scheduler.ts`
  - [ ] `Scheduler` class
  - [ ] `schedule(effect)` - Schedule effect for execution
  - [ ] `flush()` - Execute all pending effects
  - [ ] `batch(fn)` - Batch wrapper
  - [ ] Microtask-based async flush
  - [ ] Deduplication of effects
  - [ ] Unit tests (100% coverage)

### Task 2.3: Implement Disposal Manager
**Depends on:** Task 1.2
- [ ] Create `src/core/disposal.ts`
  - [ ] `DisposalManager` class
  - [ ] `register(disposable)` - Register for cleanup
  - [ ] `dispose(disposable)` - Dispose single item
  - [ ] `disposeAll()` - Dispose all registered
  - [ ] Parent-child disposal hierarchy
  - [ ] Unit tests (100% coverage)

### Task 2.4: Create Core Exports
**Depends on:** Tasks 2.1, 2.2, 2.3
- [ ] Create `src/core/index.ts` barrel export

---

## Phase 3: Pulse Kernel

### Task 3.1: Implement Pulse Kernel
**Depends on:** Task 2.4
- [ ] Create `src/kernel.ts`
  - [ ] `PulseKernelImpl` class
  - [ ] `use(plugin)` - Register plugin
  - [ ] `unregister(name)` - Remove plugin
  - [ ] `getPlugin(name)` - Get plugin by name
  - [ ] `listPlugins()` - List all plugins
  - [ ] `on(event, handler)` - Subscribe to events
  - [ ] `emit(event, payload)` - Emit event
  - [ ] `dispose()` - Cleanup kernel
  - [ ] Plugin dependency resolution
  - [ ] Error boundary wrapping
  - [ ] Unit tests (100% coverage)

### Task 3.2: Create Singleton Instance
**Depends on:** Task 3.1
- [ ] Export `createPulse()` factory function
- [ ] Export `getDefaultPulse()` singleton
- [ ] Export `use()` as alias for `getDefaultPulse().use`
- [ ] Export `unregister()` as alias
- [ ] Export `listPlugins()` as alias
- [ ] Unit tests

---

## Phase 4: Signal Plugin (Core)

### Task 4.1: Implement Signal Class
**Depends on:** Task 3.2
- [ ] Create `src/plugins/core/signal-plugin.ts`
  - [ ] `SignalImpl<T>` class
  - [ ] `get()` - Get current value
  - [ ] `set(value)` - Set new value
  - [ ] `update(fn)` - Update with function
  - [ ] `value` getter/setter
  - [ ] `peek()` - Read without tracking
  - [ ] `subscribe(listener)` - Subscribe to changes
  - [ ] `toStream()` - Convert to stream (stub)
  - [ ] `dispose()` - Cleanup
  - [ ] Integration with dependency graph
  - [ ] Unit tests (100% coverage)

### Task 4.2: Implement Computed Class
**Depends on:** Task 4.1
- [ ] In `src/plugins/core/signal-plugin.ts`
  - [ ] `ComputedImpl<T>` class
  - [ ] Lazy evaluation
  - [ ] Auto-dependency tracking
  - [ ] Dirty flag propagation
  - [ ] `get()` - Get computed value
  - [ ] `value` getter
  - [ ] `peek()` - Read without tracking
  - [ ] `subscribe(listener)` - Subscribe to changes
  - [ ] `toStream()` - Convert to stream (stub)
  - [ ] `dispose()` - Cleanup
  - [ ] Cycle detection on creation
  - [ ] Unit tests (100% coverage)

### Task 4.3: Implement Effect
**Depends on:** Task 4.2
- [ ] In `src/plugins/core/signal-plugin.ts`
  - [ ] `EffectImpl` class
  - [ ] Auto-dependency tracking
  - [ ] Immediate first run
  - [ ] Re-run on dependency change
  - [ ] Cleanup function support
  - [ ] `dispose()` - Cleanup
  - [ ] Integration with scheduler
  - [ ] Unit tests (100% coverage)

### Task 4.4: Implement untracked
**Depends on:** Task 4.1
- [ ] `untracked<T>(fn: () => T): T`
- [ ] Execute fn without tracking dependencies
- [ ] Unit tests

### Task 4.5: Create Signal Plugin
**Depends on:** Tasks 4.1-4.4
- [ ] `SignalPlugin` object implementing `PulsePlugin`
- [ ] Register signal, computed, effect, untracked on kernel
- [ ] Install/destroy lifecycle
- [ ] Unit tests

---

## Phase 5: Stream Plugin (Core)

### Task 5.1: Implement Stream Class
**Depends on:** Task 3.2
- [ ] Create `src/plugins/core/stream-plugin.ts`
  - [ ] `StreamImpl<T>` class
  - [ ] `next(value)` - Push value
  - [ ] `error(err)` - Signal error
  - [ ] `complete()` - Complete stream
  - [ ] `subscribe(observer)` - Subscribe to values
  - [ ] `pipe(operator)` - Method chaining
  - [ ] `toSignal(initial)` - Convert to signal (stub)
  - [ ] `dispose()` - Cleanup
  - [ ] Buffer support (bufferSize option)
  - [ ] Completion state tracking
  - [ ] Error handling
  - [ ] Unit tests (100% coverage)

### Task 5.2: Implement Pipe Function
**Depends on:** Task 5.1
- [ ] `pipe<T, R>(source, ...operators): Stream<R>`
- [ ] Functional composition
- [ ] Unit tests

### Task 5.3: Implement Merge/CombineLatest
**Depends on:** Task 5.1
- [ ] `merge<T>(...streams): Stream<T>`
- [ ] `combineLatest<T extends unknown[]>(...streams): Stream<T>`
- [ ] Unit tests

### Task 5.4: Create Stream Plugin
**Depends on:** Tasks 5.1-5.3
- [ ] `StreamPlugin` object implementing `PulsePlugin`
- [ ] Register stream, pipe, merge, combineLatest on kernel
- [ ] Unit tests

---

## Phase 6: Batch Plugin (Core)

### Task 6.1: Implement Batch
**Depends on:** Task 2.2
- [ ] Create `src/plugins/core/batch-plugin.ts`
  - [ ] `batch<T>(fn: () => T): T`
  - [ ] Increment batch depth
  - [ ] Execute fn
  - [ ] Decrement batch depth
  - [ ] Flush if depth = 0
  - [ ] Error handling (nested batch detection)
  - [ ] Unit tests (100% coverage)

### Task 6.2: Create Batch Plugin
**Depends on:** Task 6.1
- [ ] `BatchPlugin` object implementing `PulsePlugin`
- [ ] Register batch on kernel
- [ ] Integration with scheduler
- [ ] Unit tests

---

## Phase 7: DevTools Plugin (Core)

### Task 7.1: Implement DevTools
**Depends on:** Task 4.5
- [ ] Create `src/plugins/core/devtools-plugin.ts`
  - [ ] `enableDevTools(options)` function
  - [ ] `getDependencyGraph()` function
  - [ ] `onSignalChange(callback)` function
  - [ ] Signal name tracking
  - [ ] Change history (optional)
  - [ ] Performance timing (optional)
  - [ ] Unit tests (100% coverage)

### Task 7.2: Create DevTools Plugin
**Depends on:** Task 7.1
- [ ] `DevToolsPlugin` object implementing `PulsePlugin`
- [ ] Register devtools functions on kernel
- [ ] Event handlers for signal changes
- [ ] Unit tests

---

## Phase 8: Signal ↔ Stream Bridge

### Task 8.1: Complete Signal.toStream()
**Depends on:** Tasks 4.5, 5.4
- [ ] Implement in `SignalImpl`
- [ ] Subscribe to signal changes
- [ ] Emit to stream on change
- [ ] Cleanup on stream disposal
- [ ] Unit tests (100% coverage)

### Task 8.2: Complete Stream.toSignal()
**Depends on:** Tasks 4.5, 5.4
- [ ] Implement in `StreamImpl`
- [ ] Subscribe to stream
- [ ] Update signal on next
- [ ] Cleanup on signal disposal
- [ ] Unit tests (100% coverage)

### Task 8.3: Integration Tests
**Depends on:** Tasks 8.1, 8.2
- [ ] Signal → Stream → Signal round-trip
- [ ] Mixed composition tests
- [ ] Disposal chain tests

---

## Phase 9: Stream Operators

### Task 9.1: Transformation Operators
**Depends on:** Task 5.4
- [ ] Create `src/plugins/optional/operators-plugin.ts`
  - [ ] `map(fn)` - Transform values
  - [ ] `mapTo(value)` - Map to constant
  - [ ] `scan(fn, seed)` - Accumulate values
  - [ ] `reduce(fn, seed)` - Final accumulation
  - [ ] `buffer(count)` - Buffer values
  - [ ] `pluck(key)` - Extract property
- [ ] Unit tests for each (100% coverage)

### Task 9.2: Filtering Operators
**Depends on:** Task 5.4
- [ ] `filter(predicate)` - Filter values
- [ ] `take(count)` - Take first N
- [ ] `skip(count)` - Skip first N
- [ ] `takeWhile(predicate)` - Take while true
- [ ] `skipWhile(predicate)` - Skip while true
- [ ] `takeUntil(stream)` - Take until stream emits
- [ ] `skipUntil(stream)` - Skip until stream emits
- [ ] `distinct()` - Remove duplicates
- [ ] `distinctUntilChanged()` - Remove consecutive duplicates
- [ ] Unit tests for each (100% coverage)

### Task 9.3: Timing Operators
**Depends on:** Task 5.4
- [ ] `debounce(ms)` - Debounce by time
- [ ] `throttle(ms)` - Throttle by time
- [ ] `delay(ms)` - Delay emission
- [ ] `timeout(ms)` - Error if no value in time
- [ ] `sample(stream)` - Sample when stream emits
- [ ] Unit tests for each (100% coverage)

### Task 9.4: Combination Operators
**Depends on:** Task 5.4
- [ ] `merge(...streams)` - Merge streams
- [ ] `combineLatest(...streams)` - Combine latest values
- [ ] `withLatestFrom(stream)` - Pair with latest from other
- [ ] `zip(...streams)` - Pair by index
- [ ] `race(...streams)` - First to emit wins
- [ ] `concat(...streams)` - Sequential concatenation
- [ ] `forkJoin(...streams)` - Wait for all to complete
- [ ] Unit tests for each (100% coverage)

### Task 9.5: Higher-Order Operators
**Depends on:** Task 5.4
- [ ] `switchMap(fn)` - Switch to inner stream
- [ ] `mergeMap(fn)` - Merge inner streams
- [ ] `concatMap(fn)` - Concat inner streams
- [ ] `exhaustMap(fn)` - Ignore until complete
- [ ] Unit tests for each (100% coverage)

### Task 9.6: Error Handling Operators
**Depends on:** Task 5.4
- [ ] `catchError(fn)` - Catch and recover
- [ ] `retry(count)` - Retry on error
- [ ] `retryWhen(fn)` - Conditional retry
- [ ] Unit tests for each (100% coverage)

### Task 9.7: Utility Operators
**Depends on:** Task 5.4
- [ ] `tap(fn)` - Side effect without modification
- [ ] `finalize(fn)` - Run on complete/error
- [ ] `defaultIfEmpty(value)` - Default if no values
- [ ] `every(predicate)` - All pass predicate
- [ ] `some(predicate)` - Any pass predicate
- [ ] `count()` - Count emissions
- [ ] `find(predicate)` - Find first match
- [ ] `isEmpty()` - Check if no emissions
- [ ] Unit tests for each (100% coverage)

### Task 9.8: Create Operators Plugin
**Depends on:** Tasks 9.1-9.7
- [ ] Export all operators from barrel file
- [ ] Add to `tsup.config.ts` as entry point

---

## Phase 10: Optional Plugins

### Task 10.1: React Plugin
**Depends on:** Task 4.5
- [ ] Create `src/plugins/optional/react-plugin.ts`
- [ ] `useSignal(signal)` - Subscribe to signal
- [ ] `useComputed(computed)` - Subscribe to computed
- [ ] `useStream(stream)` - Subscribe to stream
- [ ] Handle cleanup on unmount
- [ ] Unit tests with React Testing Library

### Task 10.2: Vue Plugin
**Depends on:** Task 4.5
- [ ] Create `src/plugins/optional/vue-plugin.ts`
- [ ] `toVueRef(signal)` - Convert to Vue ref
- [ ] `useSignal(signal)` - Composable wrapper
- [ ] Handle cleanup
- [ ] Unit tests

### Task 10.3: Svelte Plugin
**Depends on:** Task 4.5
- [ ] Create `src/plugins/optional/svelte-plugin.ts`
- [ ] `toSvelteStore(signal)` - Convert to Svelte store
- [ ] Implement subscribe/set/update
- [ ] Unit tests

### Task 10.4: Persist Plugin
**Depends on:** Task 4.5
- [ ] Create `src/plugins/optional/persist-plugin.ts`
- [ ] `persist(signal, options)` - Auto-sync to storage
- [ ] localStorage support
- [ ] sessionStorage support
- [ ] JSON serialization
- [ ] Hydration on init
- [ ] Unit tests

### Task 10.5: History Plugin
**Depends on:** Task 4.5
- [ ] Create `src/plugins/optional/history-plugin.ts`
- [ ] `withHistory(signal, options)` - Add undo/redo
- [ ] `undo()` - Undo last change
- [ ] `redo()` - Redo last undo
- [ ] `canUndo()` - Check if can undo
- [ ] `canRedo()` - Check if can redo
- [ ] `entries()` - Get all history
- [ ] Max size limit
- [ ] Unit tests

---

## Phase 11: Main Entry Point

### Task 11.1: Create Main Index
**Depends on:** All core plugins
- [ ] Create `src/index.ts`
- [ ] Export all core functions
- [ ] Export all types
- [ ] Export kernel functions
- [ ] JSDoc for module

### Task 11.2: Create Plugin Indexes
**Depends on:** All optional plugins
- [ ] Create `src/plugins/index.ts`
- [ ] Export persist, withHistory
- [ ] Individual plugin entry points verified

---

## Phase 12: Integration Tests

### Task 12.1: Signal-Stream Bridge Tests
**Depends on:** Phase 8
- [ ] Signal to stream conversion
- [ ] Stream to signal conversion
- [ ] Bidirectional sync
- [ ] Disposal propagation

### Task 12.2: Batch-Effects Tests
**Depends on:** Phase 6
- [ ] Multiple signal batch
- [ ] Nested computed in batch
- [ ] Effect deduplication
- [ ] Error handling in batch

### Task 12.3: Plugin Composition Tests
**Depends on:** All plugins
- [ ] Multiple plugins together
- [ ] Plugin dependency resolution
- [ ] Plugin error isolation

### Task 12.4: Full Flow Tests
**Depends on:** All phases
- [ ] Real-world scenario: Counter app
- [ ] Real-world scenario: Search autocomplete
- [ ] Real-world scenario: Form validation
- [ ] Real-world scenario: Shopping cart

---

## Phase 13: Examples

### Task 13.1: Basic Examples
- [ ] `01-signal-basics.ts`
- [ ] `02-computed-values.ts`
- [ ] `03-effects.ts`
- [ ] `04-value-accessor.ts`
- [ ] `05-signal-options.ts`

### Task 13.2: Stream Examples
- [ ] `01-stream-basics.ts`
- [ ] `02-functional-pipe.ts`
- [ ] `03-method-chaining.ts`
- [ ] `04-stream-lifecycle.ts`

### Task 13.3: Bridge Examples
- [ ] `01-signal-to-stream.ts`
- [ ] `02-stream-to-signal.ts`
- [ ] `03-mixed-composition.ts`

### Task 13.4: Batch Examples
- [ ] `01-basic-batch.ts`
- [ ] `02-performance-gain.ts`

### Task 13.5: Plugin Examples
- [ ] `01-using-core-plugins.ts`
- [ ] `02-optional-plugins.ts`
- [ ] `03-custom-plugin.ts`

### Task 13.6: Operator Examples
- [ ] `01-transform-operators.ts`
- [ ] `02-filter-operators.ts`
- [ ] `03-time-operators.ts`
- [ ] `04-combine-operators.ts`
- [ ] `05-higher-order.ts`
- [ ] `06-error-operators.ts`

### Task 13.7: Integration Examples
- [ ] React counter
- [ ] React todo app
- [ ] Vue counter
- [ ] Svelte counter
- [ ] Express reactive API

### Task 13.8: Real-World Examples
- [ ] Search autocomplete
- [ ] Form validation
- [ ] Shopping cart
- [ ] Live dashboard
- [ ] Undo/redo editor

### Task 13.9: Migration Examples
- [ ] From RxJS
- [ ] From Preact Signals
- [ ] From MobX

---

## Phase 14: LLM-Native Design

### Task 14.1: Create llms.txt
**Depends on:** All phases
- [ ] Install command
- [ ] Basic usage
- [ ] API summary
- [ ] Common patterns
- [ ] Error codes
- [ ] Links
- [ ] Verify < 2000 tokens

### Task 14.2: Add JSDoc to All Public APIs
**Depends on:** All phases
- [ ] Every exported function has JSDoc
- [ ] Every JSDoc has @param
- [ ] Every JSDoc has @returns
- [ ] Every JSDoc has @example
- [ ] Every JSDoc has @throws where applicable

---

## Phase 15: Documentation & Finalization

### Task 15.1: Create README.md
**Depends on:** All phases
- [ ] TL;DR section
- [ ] Install section
- [ ] Quick Start
- [ ] API Reference tables
- [ ] Examples link
- [ ] Plugins section
- [ ] Migration guide
- [ ] Badge placeholders

### Task 15.2: Create CHANGELOG.md
- [ ] Initial 1.0.0 release notes

### Task 15.3: Final Verification
- [ ] `npm run build` succeeds
- [ ] `npm run test:coverage` shows 100%
- [ ] `npm run typecheck` passes
- [ ] `npm run lint` passes
- [ ] All examples run successfully
- [ ] README is accurate
- [ ] llms.txt < 2000 tokens

---

## Task Count Summary

| Phase | Tasks | Priority |
|-------|-------|----------|
| Phase 1: Project Setup | 4 | HIGH |
| Phase 2: Core Infrastructure | 4 | HIGH |
| Phase 3: Pulse Kernel | 2 | HIGH |
| Phase 4: Signal Plugin | 5 | HIGH |
| Phase 5: Stream Plugin | 4 | HIGH |
| Phase 6: Batch Plugin | 2 | MEDIUM |
| Phase 7: DevTools Plugin | 2 | MEDIUM |
| Phase 8: Signal ↔ Stream Bridge | 3 | HIGH |
| Phase 9: Stream Operators | 8 | HIGH |
| Phase 10: Optional Plugins | 5 | MEDIUM |
| Phase 11: Main Entry Point | 2 | HIGH |
| Phase 12: Integration Tests | 4 | HIGH |
| Phase 13: Examples | 9 | MEDIUM |
| Phase 14: LLM-Native Design | 2 | MEDIUM |
| Phase 15: Documentation | 3 | MEDIUM |
| **Total** | **59** | - |

---

## Execution Order

Complete phases in order. Within each phase, tasks with dependencies must be completed sequentially. Tasks without explicit dependencies can be parallelized.

```
Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5
                ↓           ↓
            Phase 6      Phase 8 ← Phase 7
                              ↓
                          Phase 9
                              ↓
                          Phase 10
                              ↓
                          Phase 11
                              ↓
                          Phase 12
                              ↓
                          Phase 13 → Phase 14 → Phase 15
```
