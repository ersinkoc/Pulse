/**
 * @oxog/pulse
 *
 * Zero-dependency reactive signals & streams library with TC39 compliance,
 * unified API, and micro-kernel plugin architecture.
 *
 * @packageDocumentation
 */

// Types
export type {
  Disposable,
  Signal,
  Computed,
  Effect,
  Stream,
  Observer,
  Operator,
  SignalOptions,
  StreamOptions,
  PulsePlugin,
  PulseKernel,
  KernelEvent,
  EventHandler,
  DevToolsOptions,
  DependencyGraph,
  SignalChangeInfo,
  NodeLifecycleEvent,
  StreamLifecycleEvent,
} from './types';

// Errors
export {
  PulseError,
  signalDisposedError,
  circularDependencyError,
  streamCompletedError,
  streamError,
  pluginNotFoundError,
  pluginDependencyMissingError,
  pluginDependencyCycleError,
  batchNestedError,
  invalidOperatorError,
  subscriptionError,
  effectError,
  computedError,
} from './errors';
export type { PulseErrorCode } from './errors';

// Kernel
export {
  createPulse,
  getDefaultPulse,
  resetDefaultKernel,
  use,
  unregister,
  listPlugins,
  getPlugin,
} from './kernel';

// Signals (from signal-plugin)
export { signal, computed, effect, untracked, SignalPlugin } from './plugins/core/signal-plugin';

// Streams (from stream-plugin)
export {
  stream,
  pipe,
  merge,
  combineLatest,
  StreamPlugin,
} from './plugins/core/stream-plugin';

// Batch (from batch-plugin)
export { batch, BatchPlugin } from './plugins/core/batch-plugin';

// DevTools (from devtools-plugin)
export {
  enableDevTools,
  disableDevTools,
  isDevToolsEnabled,
  getDependencyGraphSnapshot,
  onSignalChange,
  getDevToolsOptions,
  DevToolsPlugin,
  getDependencyGraph,
} from './plugins/core/devtools-plugin';

// Core plugins registration
import { SignalPlugin, signal } from './plugins/core/signal-plugin';
import { StreamPlugin, StreamImpl, setSignalFactory } from './plugins/core/stream-plugin';
import { setStreamImpl } from './plugins/core/signal-plugin';
import { BatchPlugin } from './plugins/core/batch-plugin';
import { DevToolsPlugin } from './plugins/core/devtools-plugin';
import { getDefaultPulse } from './kernel';

// Wire up signal-stream bridge (avoid circular dependencies)
setStreamImpl(StreamImpl);
setSignalFactory(signal);

let corePluginsRegistered = false;

/**
 * Register all core plugins with the default kernel.
 * Called automatically on first use, but can be called explicitly.
 */
export function initializePulse(): void {
  if (corePluginsRegistered) {
    return;
  }

  const kernel = getDefaultPulse();
  kernel.use(SignalPlugin);
  kernel.use(StreamPlugin);
  kernel.use(BatchPlugin);
  kernel.use(DevToolsPlugin);

  corePluginsRegistered = true;
}

// Auto-initialize on import
initializePulse();

// Internal utilities (for advanced usage)
export { strictEqual, shallowEqual, deepEqual } from './utils/equality';
export { Queue, PriorityQueue, BoundedQueue } from './utils/queue';
export {
  isFunction,
  isObject,
  isArray,
  isPromise,
  isString,
  isNumber,
  isNullOrUndefined,
} from './utils/is';
