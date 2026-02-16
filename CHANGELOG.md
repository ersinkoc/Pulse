# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
