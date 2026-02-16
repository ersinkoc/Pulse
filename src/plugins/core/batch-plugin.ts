/**
 * @fileoverview Batch plugin - grouped signal updates
 * @module @oxog/pulse/plugins/core/batch-plugin
 */

import type { PulsePlugin } from '../../types';
import { batchNestedError } from '../../errors';
import { getScheduler } from '../../core/scheduler';

/**
 * Execute a function with batched signal updates.
 * All effects are deferred until the batch completes.
 *
 * @typeParam T - Return type
 * @param fn - Function to execute
 * @returns Function result
 *
 * @example
 * ```typescript
 * const firstName = signal('John');
 * const lastName = signal('Doe');
 * const fullName = computed(() => `${firstName.get()} ${lastName.get()}`);
 *
 * effect(() => console.log(fullName.get()));  // 'John Doe'
 *
 * // Without batch: effect runs twice
 * firstName.set('Jane');
 * lastName.set('Smith');
 *
 * // With batch: effect runs once
 * batch(() => {
 *   firstName.set('Jane');
 *   lastName.set('Smith');
 * });  // Logs: 'Jane Smith'
 * ```
 */
export function batch<T>(fn: () => T): T {
  const scheduler = getScheduler();

  if (scheduler.inBatch) {
    throw batchNestedError();
  }

  return scheduler.batch(fn);
}

/**
 * Batch plugin for the Pulse kernel.
 */
export const BatchPlugin: PulsePlugin = {
  name: 'batch',
  version: '1.0.0',

  install(): void {
    // Batch uses the global scheduler
  },

  onDestroy(): void {
    // Scheduler cleanup is handled elsewhere
  },
};

/**
 * Reset batch plugin state (for testing).
 */
export function resetBatchState(): void {
  // Handled by scheduler reset
}
