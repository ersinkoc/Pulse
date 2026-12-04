/**
 * @fileoverview Pulse kernel - using @oxog ecosystem
 * @module @oxog/pulse/kernel
 */

import { createEmitter } from '@oxog/emitter';
import type {
  PulsePlugin,
  KernelEvent,
  EventHandler,
  PulseKernel,
  SignalChangeInfo,
  NodeLifecycleEvent,
  StreamLifecycleEvent,
} from './types';

interface PulseEvents {
  'plugin:installed': { name: string };
  'plugin:unregistered': { name: string };
  'plugin:error': { name: string; error: unknown };
  'signal:change': SignalChangeInfo;
  'signal:create': NodeLifecycleEvent;
  'signal:dispose': NodeLifecycleEvent;
  'stream:create': StreamLifecycleEvent;
  'stream:complete': StreamLifecycleEvent;
  error: Error;
  [key: string]: unknown;
}

/**
 * Report the rejection of an async hook (such as `onDestroy`) the same way as
 * a synchronous throw, instead of leaving an unhandled rejection.
 */
function onRejected(result: unknown, report: (error: unknown) => void): void {
  if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
    (result as PromiseLike<unknown>).then(undefined, report);
  }
}

/**
 * Pass an error to the plugin's onError. If onError itself throws, that is
 * printed: it must not replace the original error, stop unregister() halfway
 * or escape from a rejection handler as an unhandled rejection.
 */
function callOnError(plugin: PulsePlugin, error: unknown): void {
  if (!plugin.onError) {
    return;
  }
  try {
    plugin.onError(error as Error);
  } catch (handlerError) {
    console.error(`[@oxog/pulse] onError of plugin '${plugin.name}' failed:`, handlerError);
  }
}

class PulseKernelImpl implements PulseKernel {
  readonly plugins: Map<string, PulsePlugin>;
  private emitter: ReturnType<typeof createEmitter<PulseEvents>>;

  constructor(public readonly context: unknown = {}) {
    this.plugins = new Map();
    this.emitter = createEmitter<PulseEvents>();
  }

  use(plugin: PulsePlugin): void {
    if (this.plugins.has(plugin.name)) {
      console.warn(`Plugin '${plugin.name}' is already registered`);
      return;
    }

    if (plugin.dependencies) {
      for (const depName of plugin.dependencies) {
        if (!this.plugins.has(depName)) {
          throw new Error(`Plugin '${plugin.name}' requires '${depName}' to be registered first`);
        }
      }
    }

    try {
      plugin.install(this);
      this.plugins.set(plugin.name, plugin);
      this.emitter.emit('plugin:installed', { name: plugin.name });
    } catch (error) {
      callOnError(plugin, error);
      this.emitter.emit('plugin:error', { name: plugin.name, error });
      throw error;
    }
  }

  unregister(name: string): boolean {
    const plugin = this.plugins.get(name);
    if (!plugin) {
      return false;
    }

    for (const [pName, p] of this.plugins) {
      if (p.dependencies?.includes(name)) {
        throw new Error(`Cannot unregister '${name}' because '${pName}' depends on it`);
      }
    }

    const reportError = (error: unknown): void => {
      callOnError(plugin, error);
      this.emitter.emit('plugin:error', { name, error });
    };
    try {
      if (plugin.onDestroy) {
        onRejected(plugin.onDestroy(), reportError);
      }
    } catch (error) {
      reportError(error);
    }

    this.plugins.delete(name);
    this.emitter.emit('plugin:unregistered', { name });
    return true;
  }

  getPlugin<T extends PulsePlugin>(name: string): T | undefined {
    return this.plugins.get(name) as T | undefined;
  }

  listPlugins(): string[] {
    return [...this.plugins.keys()];
  }

  on(event: KernelEvent, handler: EventHandler): () => void {
    return this.emitter.on(event as keyof PulseEvents, handler);
  }

  emit(event: KernelEvent, payload?: unknown): void {
    this.emitter.emit(event, payload as PulseEvents[typeof event]);
  }

  /**
   * Whether a handler (including `*` and `prefix:*` wildcards) would receive
   * `event`.
   * @internal
   */
  hasListeners(event: KernelEvent): boolean {
    const separator = event.indexOf(':');
    return (
      this.emitter.hasListeners(event) ||
      this.emitter.hasListeners('*') ||
      (separator > 0 && this.emitter.hasListeners(`${event.slice(0, separator)}:*`))
    );
  }

  dispose(): void {
    for (const [name, plugin] of [...this.plugins]) {
      const reportError = (error: unknown): void => {
        console.error(`Error disposing plugin '${name}':`, error);
      };
      try {
        if (plugin.onDestroy) {
          onRejected(plugin.onDestroy(), reportError);
        }
      } catch (error) {
        reportError(error);
      }
    }

    this.plugins.clear();
    this.emitter.removeAllListeners();
  }
}

let defaultKernel: PulseKernel | null = null;

export function createPulse(context?: unknown): PulseKernel {
  return new PulseKernelImpl(context);
}

export function getDefaultPulse(): PulseKernel {
  if (!defaultKernel) {
    defaultKernel = createPulse({});
  }
  return defaultKernel;
}

export function resetDefaultKernel(): void {
  if (defaultKernel) {
    defaultKernel.dispose();
    defaultKernel = null;
  }
}

export function use(plugin: PulsePlugin): void {
  getDefaultPulse().use(plugin);
}

export function unregister(name: string): boolean {
  return getDefaultPulse().unregister(name);
}

export function listPlugins(): string[] {
  return getDefaultPulse().listPlugins();
}

export function getPlugin<T extends PulsePlugin>(name: string): T | undefined {
  return getDefaultPulse().getPlugin<T>(name);
}
