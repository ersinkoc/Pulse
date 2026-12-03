/**
 * @fileoverview DevTools plugin - debugging and inspection
 * @module @oxog/pulse/plugins/core/devtools-plugin
 */

import type {
  DevToolsOptions,
  DependencyGraph as DependencyGraphType,
  SignalChangeInfo,
  PulsePlugin,
} from '../../types';
import { getDependencyGraph } from '../../core/dependency-graph';

let devToolsEnabled = false;
let devToolsOptions: DevToolsOptions = {};
const signalChangeCallbacks = new Set<(info: SignalChangeInfo) => void>();
const delivered = new WeakSet<SignalChangeInfo>();

/**
 * Enable DevTools for debugging.
 *
 * @param options - DevTools options
 *
 * @example
 * ```typescript
 * enableDevTools({ trace: true, performance: true });
 * ```
 */
export function enableDevTools(options: DevToolsOptions = {}): void {
  devToolsEnabled = true;
  devToolsOptions = options;
}

/**
 * Disable DevTools.
 */
export function disableDevTools(): void {
  devToolsEnabled = false;
  devToolsOptions = {};
}

/**
 * Check if DevTools is enabled.
 */
export function isDevToolsEnabled(): boolean {
  return devToolsEnabled;
}

/**
 * Get the dependency graph snapshot.
 *
 * @returns Dependency graph with nodes and edges
 *
 * @example
 * ```typescript
 * const graph = getDependencyGraphSnapshot();
 * console.log(graph.nodes);  // ['count', 'doubled']
 * console.log(graph.edges);  // [['count', 'doubled']]
 * ```
 */
export function getDependencyGraphSnapshot(): DependencyGraphType {
  const graph = getDependencyGraph();
  return graph.getSnapshot();
}

/**
 * Subscribe to signal changes for debugging.
 *
 * @param callback - Callback for signal changes
 * @returns Unsubscribe function
 *
 * @example
 * ```typescript
 * onSignalChange((info) => {
 *   console.log(`${info.name}: ${info.oldValue} -> ${info.newValue}`);
 * });
 * ```
 */
export function onSignalChange(callback: (info: SignalChangeInfo) => void): () => void {
  signalChangeCallbacks.add(callback);
  return () => {
    signalChangeCallbacks.delete(callback);
  };
}

/**
 * Notify DevTools of a signal change (internal).
 *
 * @param info - Signal change info
 * @internal
 */
export function notifySignalChange(info: SignalChangeInfo): void {
  if (!devToolsEnabled || !devToolsOptions.trace) {
    return;
  }
  // A change reported directly by a signal is also emitted as the kernel's
  // `signal:change` event, which this plugin forwards: deliver it once.
  if (typeof info === 'object' && info !== null) {
    if (delivered.has(info)) {
      return;
    }
    delivered.add(info);
  }

  for (const callback of signalChangeCallbacks) {
    try {
      callback(info);
    } catch (error) {
      console.error('Signal change callback error:', error);
    }
  }
}

/**
 * Get current DevTools options.
 */
export function getDevToolsOptions(): DevToolsOptions {
  return { ...devToolsOptions };
}

/**
 * DevTools plugin for the Pulse kernel.
 */
export const DevToolsPlugin: PulsePlugin = {
  name: 'devtools',
  version: '1.0.0',

  install(kernel): void {
    const offChange = kernel.on('signal:change', (payload) => {
      if (devToolsEnabled) {
        notifySignalChange(payload as SignalChangeInfo);
      }
    });
    // onDestroy() is not told which kernel unregistered the plugin, so drop
    // this kernel's listeners when it reports the unregistration.
    const offUnregistered = kernel.on('plugin:unregistered', (payload) => {
      if ((payload as { name: string }).name === DevToolsPlugin.name) {
        offChange();
        offUnregistered();
      }
    });
  },

  onDestroy(): void {
    resetDevToolsState();
  },
};

/**
 * Reset DevTools state (for testing).
 */
export function resetDevToolsState(): void {
  devToolsEnabled = false;
  devToolsOptions = {};
  signalChangeCallbacks.clear();
}

export { getDependencyGraph };
