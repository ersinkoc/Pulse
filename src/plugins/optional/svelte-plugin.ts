/**
 * @fileoverview Svelte plugin - store-compatible interface
 * @module @oxog/pulse/svelte
 */

import type { Signal, PulsePlugin } from '../../types';

/**
 * Svelte store interface.
 */
interface SvelteStore<T> {
  subscribe: (run: (value: T) => void) => () => void;
  set?: (value: T) => void;
  update?: (fn: (value: T) => T) => void;
}

/**
 * Convert a Pulse signal to a Svelte-compatible store.
 * Enables use with Svelte's $ syntax.
 *
 * @typeParam T - Signal value type
 * @param signal - Signal to convert
 * @returns Svelte store
 *
 * @example
 * ```svelte
 * <script>
 * import { signal } from '@oxog/pulse';
 * import { toSvelteStore } from '@oxog/pulse/svelte';
 *
 * const count = signal(0);
 * const countStore = toSvelteStore(count);
 * </script>
 *
 * <button on:click={() => countStore.update(n => n + 1)}>
 *   {$countStore}
 * </button>
 * ```
 */
export function toSvelteStore<T>(sig: Signal<T>): SvelteStore<T> {
  return {
    subscribe: (run: (value: T) => void) => {
      run(sig.get());
      return sig.subscribe(run);
    },
    set: (value: T) => sig.set(value),
    update: (fn: (value: T) => T) => sig.update(fn),
  };
}

/**
 * Create a readable Svelte store from a Pulse signal.
 * Does not allow direct mutation.
 *
 * @typeParam T - Signal value type
 * @param signal - Signal to convert
 * @returns Read-only Svelte store
 */
export function toReadableStore<T>(sig: Signal<T>): SvelteStore<T> {
  return {
    subscribe: (run: (value: T) => void) => {
      run(sig.get());
      return sig.subscribe(run);
    },
  };
}

/**
 * Create a Pulse signal from a Svelte store.
 *
 * @typeParam T - Store value type
 * @param store - Svelte store to convert
 * @param initialValue - Initial value for the signal
 * @returns Pulse signal
 */
export function fromSvelteStore<T>(store: SvelteStore<T>, initialValue: T): Signal<T> {
  const { signal } = require('../core/signal-plugin') as typeof import('../core/signal-plugin');
  const sig = signal(initialValue);

  const unsubscribe = store.subscribe((value) => {
    sig.set(value);
  });

  const originalDispose = sig.dispose.bind(sig);
  sig.dispose = () => {
    unsubscribe();
    originalDispose();
  };

  return sig;
}

/**
 * Svelte plugin for the Pulse kernel.
 */
export const SveltePlugin: PulsePlugin = {
  name: 'svelte',
  version: '1.0.0',
  dependencies: ['signal'],

  install(): void {
    // Svelte stores don't require Svelte runtime
  },

  onDestroy(): void {
    // No cleanup needed
  },
};
