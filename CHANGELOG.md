# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
