/**
 * @fileoverview Pulse kernel - using @oxog ecosystem
 * @module @oxog/pulse/kernel
 */

import { createEmitter } from '@oxog/emitter';
import type { PulsePlugin, KernelEvent, EventHandler, PulseKernel } from './types';

interface PulseEvents {
  'plugin:installed': { name: string };
  'plugin:unregistered': { name: string };
  'plugin:error': { name: string; error: unknown };
  'signal:change': { name: string; oldValue: unknown; newValue: unknown };
  'signal:create': { timestamp: number };
  'signal:dispose': { name: string };
  'stream:create': { timestamp: number };
  'stream:complete': { name: string };
  'error': Error;
  [key: string]: unknown;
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
      this.plugins.set(plugin.name, plugin as unknown as PulsePlugin);
      this.emitter.emit('plugin:installed', { name: plugin.name });
    } catch (error) {
      if (plugin.onError) {
        plugin.onError(error as Error);
      }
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

    try {
      if (plugin.onDestroy) {
        plugin.onDestroy();
      }
    } catch (error) {
      if (plugin.onError) {
        plugin.onError(error as Error);
      }
      this.emitter.emit('plugin:error', { name, error });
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
    return this.emitter.on(event as keyof PulseEvents, handler as (data: unknown) => void);
  }

  emit(event: KernelEvent, payload?: unknown): void {
    this.emitter.emit(event as keyof PulseEvents, payload as never);
  }

  dispose(): void {
    for (const [name, plugin] of [...this.plugins]) {
      try {
        if (plugin.onDestroy) {
          plugin.onDestroy();
        }
      } catch (error) {
        console.error(`Error disposing plugin '${name}':`, error);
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
