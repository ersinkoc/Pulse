/**
 * @fileoverview Lifecycle events of reactive nodes, delivered to the kernels
 * that installed the plugin owning them.
 * @module @oxog/pulse/core/events
 * @internal
 */

import type { KernelEvent, PulseKernel, PulsePlugin } from '../types';

interface Sink {
  kernel: PulseKernel;
  plugin: PulsePlugin;
}

const sinks = new Set<Sink>();

/**
 * Deliver `plugin`'s lifecycle events to `kernel` while the plugin stays
 * installed there. Called from the plugin's `install()`.
 */
export function addEventSink(kernel: PulseKernel, plugin: PulsePlugin): void {
  for (const sink of sinks) {
    if (sink.kernel === kernel && sink.plugin === plugin) {
      return;
    }
  }
  sinks.add({ kernel, plugin });
}

function listening(sink: Sink, event: KernelEvent): boolean {
  try {
    if (sink.kernel.getPlugin(sink.plugin.name) === sink.plugin) {
      const { hasListeners } = sink.kernel as { hasListeners?: (event: KernelEvent) => boolean };
      return hasListeners ? hasListeners.call(sink.kernel, event) : true;
    }
  } catch {
    // Not a usable kernel: forget it below.
  }
  // Unregistered, or the kernel was disposed.
  sinks.delete(sink);
  return false;
}

/**
 * Whether any kernel that installed `plugin` listens to `event`; lets hot
 * paths skip building payloads nobody receives.
 */
export function hasEventListeners(plugin: PulsePlugin, event: KernelEvent): boolean {
  for (const sink of sinks) {
    if (sink.plugin === plugin && listening(sink, event)) {
      return true;
    }
  }
  return false;
}

/**
 * Emit `event` on every kernel that installed `plugin` and listens to it. The
 * payload is created only when there is a listener.
 */
export function emitEvent(plugin: PulsePlugin, event: KernelEvent, payload: () => unknown): void {
  let value: unknown;
  let created = false;
  for (const sink of [...sinks]) {
    if (sink.plugin !== plugin || !listening(sink, event)) {
      continue;
    }
    if (!created) {
      value = payload();
      created = true;
    }
    try {
      sink.kernel.emit(event, value);
    } catch (error) {
      console.error(`Pulse '${event}' listener error:`, error);
    }
  }
}

/**
 * Forget every sink (for testing).
 */
export function resetEventSinks(): void {
  sinks.clear();
}
