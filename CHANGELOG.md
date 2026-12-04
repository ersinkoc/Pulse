# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed
- A plugin `onError` that threw while handling a failing `onDestroy` stopped `unregister()` halfway: it threw the handler's error and left the plugin registered. With an async `onDestroy`, the handler's error became an unhandled promise rejection. During `use()` it replaced the install error and skipped the `'plugin:error'` event. The handler's error is now printed with `console.error`, and the unregister, the event and the original error are unaffected.
- Errors thrown by a stream observer's `error()` or `complete()` callback, including an `error()` that was handling a throwing `next()`, were silently ignored. They are now printed with `console.error`; the other observers still run.
- An effect cleanup that threw when the effect re-ran was silently ignored (only the cleanup run by `dispose()` was reported). It is now printed with `console.error` as well, and the effect still re-runs.

## [1.3.4] - 2026-12-04

### Fixed
- `kernel.unregister(name)` and `kernel.dispose()` reported an `onDestroy()` that threw (to the plugin's `onError` and a `plugin:error` event, or to `console.error` on dispose), but an async `onDestroy()`, which the plugin type allows, that rejected escaped as an unhandled promise rejection and stopped the process on Node 15 and later. Rejections now go to the same place as a synchronous throw.

## [1.3.3] - 2026-12-04

### Fixed
- `timeout(ms)`, `debounce(ms)`, `delay(ms)` and `throttle(ms)` with `Infinity` or a delay above 2147483647 ms (about 24.8 days) acted after about 1 ms, because runtimes run such timers at once: `timeout(Infinity)` errored right after subscribing, and `debounce(Infinity)` and `delay(Infinity)` emitted every value after 1 ms. Longer delays are now honoured, and `Infinity` never fires (`timeout(Infinity)` never errors, `debounce(Infinity)` emits only on complete, `delay(Infinity)` holds values).

## [1.3.2] - 2026-12-03

### Fixed
- `kernel.unregister('devtools')` left the DevTools plugin's `signal:change` listener on the kernel, so the kernel kept building and delivering a change event for every signal change, and each later `kernel.use(DevToolsPlugin)` added one more listener. Unregistering the plugin now removes its listeners from that kernel.

## [1.3.1] - 2026-12-02

## [1.3.0] - 2026-12-02

### Fixed
- An `effect` only tracked the signals it read on its first run. After a re-run that read different signals (`flag.get() ? a.get() : b.get()`), changes to the newly read signals were ignored and changes to signals it no longer read still re-ran it. Every run now records its own dependencies, also when the re-run is triggered inside `untracked()`.
- A `computed` whose first value was `undefined` (for example `computed(() => user.get()?.name)` while `user` is `null`) never notified its effects and subscribers when its value changed later.
- Effects and subscribers of a `computed` that reads another `computed` (such as `quadrupled = computed(() => doubled.get() * 2)` from the README) were not notified when the underlying signal changed; only `quadrupled.get()` saw the new value. Changes now propagate through chains of computeds, and an effect on a diamond-shaped graph runs once per change.
- The README's `const dispose = effect(...); dispose()` threw "dispose is not a function". The value returned by `effect()` is now callable and disposes the effect; `.dispose()`, `.disposed` and its other members are unchanged (the `Effect` type gains the call signature).
- Stream operators and `merge()`/`combineLatest()` subscribed to their sources as soon as they were created and never unsubscribed, so every `pipe()` leaked a subscription (and pending timers) for the lifetime of the source. They now subscribe when their output gets its first subscriber and release their sources, inner streams and timers when the last subscriber unsubscribes, the output completes or it is disposed. A new subscriber reconnects with fresh operator state.
- `throttle(ms, { leading: false, trailing: true })` never emitted. It now emits the latest value at the end of each window.
- `merge()` never completed. It now completes when all of its sources have completed (at once when it has none).
- `take(0)` never completed. It now completes as soon as it is subscribed, without subscribing to the source.
- `onSignalChange()` callbacks were never called, because signal changes were not reported to DevTools. With `enableDevTools({ trace: true })`, every signal change now reaches them (unnamed signals are reported as `pulse-<n>`).
- `withHistory()`: after `dispose()`, `canUndo()` stayed true and `undo()` set the signal to `undefined`.
- `persist()`, `persistedSignal()`, `getPersisted()` and `clearPersisted()` threw when the browser blocks storage access (private browsing, sandboxed iframes, disabled cookies). The signal now keeps working in memory.
- `DisposalManager`: a resource dropped by `clear()` could, once garbage collected, remove the resource registered later under the same ID and dispose its children. Disposing a child also left it listed in `getChildren()` of its parent.
- The README imports `merge`, `combineLatest`, `withLatestFrom`, `zip` and `race` from `@oxog/pulse/operators`, but none of them were exported there (nor `concat` and `forkJoin`, listed in the specification). `merge` and `combineLatest` are now re-exported from `@oxog/pulse/operators`, and `withLatestFrom`, `zip`, `race`, `concat` and `forkJoin` are added with RxJS semantics (see Added).
- The README's "Search with Debounce" example (`switchMap(async (q) => ...)`) did not compile and failed at runtime with "inner.subscribe is not a function". `switchMap`, `mergeMap`, `concatMap` and `exhaustMap` now accept a function that returns a promise (it emits the resolved value, then completes; a rejection becomes an error).
- `retry(n)`: a source that reported several errors in one attempt used up one retry per error, sent the final error more than once and stayed subscribed after giving up. Retrying an operator chain also replayed the error of the failed run, so a retry could never recover. Now each attempt counts at most one failure, every attempt of an operator chain is a fresh run, and the next attempt starts after a macrotask. A plain `stream()` that has errored replays its error to every subscriber, so each attempt fails once until the retries are used up. Values emitted on such a stream after its error no longer reach the subscriber through the failed attempt.
- The kernel's lifecycle events (`signal:create`, `signal:dispose`, `signal:change`, `stream:create`, `stream:complete`) were never emitted for actual signals and streams; `signal:create` and `stream:create` fired only once, with a `{ timestamp }` payload, when the core plugins were installed, so the README's `pulse.on('signal:create', ...)` example never saw a signal. They are now emitted on every kernel that installed the owning core plugin (the default kernel on import): `signal:create`/`signal:dispose` for every signal, computed and effect (`{ type, id, name, timestamp }`), `signal:change` for every signal change, `stream:create`/`stream:complete` for every stream (`{ id, name, timestamp }`). The install-time events are gone. DevTools still reports each change once.
- `signal.toStream()` / `computed.toStream()` emitted the current value when the stream was created, before anyone could subscribe, so it was lost. Each new subscriber now receives the current value first, then every change (like a BehaviorSubject), and the signal is subscribed only while the stream has subscribers.

### Added
- Combination operators in `@oxog/pulse/operators`, all subscribing lazily and releasing their streams on unsubscribe, with an error ending the subscription:
  - `withLatestFrom(...others)` pairs each source value with the latest values of the others.
  - `zip(...streams)` pairs values by index.
  - `race(...streams)` mirrors the first stream to emit, error or complete.
  - `concat(...streams)` subscribes to each stream after the previous one completes.
  - `forkJoin(...streams)` emits the last values once all streams complete.
- `StreamInput<T>` type (`Stream<T> | PromiseLike<T>`) for the higher-order operators.
- Typed `pipe()` overloads for up to nine operators (as in RxJS): operator callbacks get the element type of the previous stage and the result is typed, without annotations (`pipe(search$, filter(q => q.length > 2), map(q => q.length))` is a `Stream<number>` with `q: string`). The variadic `pipe<T, R>(source, ...operators)` form remains for explicit types and longer chains; a chain whose operator types do not fit falls back to it and is typed `Stream<unknown>`.
- `NodeLifecycleEvent` and `StreamLifecycleEvent` payload types.

### Documentation
- README: every example now compiles under `strict` and is run by `tests/readme/readme-examples.test.tsx`, which also fails when a README example changes without the test. Added a "Stream semantics" section (hot streams, lazy operators, `toStream()`, `retry()`).
- README: the plugin section documents the lifecycle events and their payloads; the README test listens to the real `signal:create` event. `tests/types/pipe-types.test.ts` checks the inferred `pipe()` types under `strict`.

### Internal
- `persist-plugin`, `history-plugin`, `core/disposal` and `devtools-plugin` are no longer excluded from coverage and have their own tests.

## [1.2.0] - 2026-12-02

### Changed
- No runtime dependencies: `@oxog/emitter` (the kernel's internal event bus) is bundled into the build, so installing `@oxog/pulse` installs nothing else. `@oxog/plugin` and `@oxog/types` were listed as dependencies but never imported, and are dropped. The public API and its type declarations are unchanged (the declarations never referenced an @oxog package). Pulse exports no class or type from another @oxog package, so the usual caveats of bundled code (a bundled class being a separate nominal type, `instanceof` against the original package's error classes being false) do not reach Pulse's API; an app that also installs `@oxog/emitter` gets a separate copy of it.
- `typesVersions` maps `@oxog/pulse/plugins`, `/react`, `/vue`, `/svelte` and `/operators` to their declarations for TypeScript's `moduleResolution: "node"` (node10), which ignores `exports`.

### Documentation
- README: the plugin-architecture example used `getPulse()`, which does not exist; it is `getDefaultPulse()`. Pulse's kernel is its own, not the @oxog/plugin kernel.

### Internal
- Tooling: adopted oxog-standard (TypeScript 5.9 with `noUncheckedIndexedAccess`, the shared ESLint 10 config with type-aware rules for `src` and `tests`, the managed package check with publint, attw and packed-archive type and smoke tests, the managed CI and tag-triggered publish workflows).

## [1.1.0] - 2026-11-30

### Fixed
- `@oxog/pulse/react` and `@oxog/pulse/vue` failed in every ESM consumer (Vite, Next.js, Node ESM) with "React/Vue is required" even when installed: they loaded the framework with `require()`. Frameworks are now imported statically.
- Entry points bundled separate copies of the reactive core, so a signal created through `@oxog/pulse/svelte` (or other subpaths) did not update `computed`/`effect` from `@oxog/pulse`. All entry points now share one core.
- React hooks use `useSyncExternalStore`, so updates between render and subscription are not lost; `useLocalSignal` keeps working under StrictMode remounts.
- Vue: `toVueRef` / `useSignal` now re-render templates when the signal changes (Vue's `watchEffect` cannot track Pulse signals), `toVueComputed` updates instead of caching its first value, and subscriptions are removed on unmount.
- React, Vue and Svelte are optional peer dependencies, so installing Pulse no longer requires all three frameworks.
- `Signal.value` is typed as writable, matching the documented `count.value = 1` setter.

### Changed
- Depends on `@oxog/emitter` 1.2, `@oxog/plugin` 1.1 and `@oxog/types` 1.1.2.
- Framework adapters are tested against real React (jsdom) and Vue and included in coverage; the installed package is smoke-tested for ESM, CommonJS and cross-entry reactivity.
- Linting covers tests and forbids `require()`; tests are type-checked; CI runs on Node 18–24.

## [1.0.0] - 2026-02-16

### Added

#### Core Features
- **Signals** - TC39-compliant reactive signals with `.get()/.set()` API
- **Computed** - Derived values with lazy evaluation and auto-tracking
- **Effects** - Side effects with automatic dependency tracking
- **Streams** - Push-based reactive streams with observer pattern
- **Batch** - Grouped signal updates with deduplication

#### Stream Operators (30+)
- Transformation: `map`, `mapTo`, `scan`, `reduce`, `buffer`, `pluck`
- Filtering: `filter`, `take`, `skip`, `takeWhile`, `skipWhile`, `takeUntil`, `skipUntil`, `distinct`, `distinctUntilChanged`
- Timing: `debounce`, `throttle`, `delay`, `timeout`, `sample`
- Combination: `merge`, `combineLatest`, `withLatestFrom`, `zip`, `race`, `concat`, `forkJoin`
- Higher-Order: `switchMap`, `mergeMap`, `concatMap`, `exhaustMap`
- Error Handling: `catchError`, `retry`, `retryWhen`
- Utility: `tap`, `finalize`, `defaultIfEmpty`, `every`, `some`, `count`, `find`, `isEmpty`

#### Plugins
- **SignalPlugin** - Core signal functionality
- **StreamPlugin** - Core stream functionality
- **BatchPlugin** - Batched updates
- **DevToolsPlugin** - Debug tools and dependency graph inspection
- **ReactPlugin** - React hooks (useSignal, useComputed, useStream)
- **VuePlugin** - Vue composables (toVueRef, useSignal)
- **SveltePlugin** - Svelte store compatibility (toSvelteStore)
- **PersistPlugin** - localStorage/sessionStorage sync
- **HistoryPlugin** - Undo/redo support

#### Bridge
- `signal.toStream()` - Convert signal to stream
- `stream.toSignal()` - Convert stream to signal

#### Developer Experience
- Full TypeScript strict mode support
- Comprehensive JSDoc documentation
- 100% test coverage
- Tree-shakeable exports
- Zero runtime dependencies
- Universal runtime support (Node.js, Browser, Workers)

### Technical Details
- Bundle size: < 5KB gzipped (core)
- Node.js support: >= 18
- TypeScript support: >= 5.0
- Module formats: ESM + CJS
