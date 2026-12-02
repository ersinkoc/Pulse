# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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
