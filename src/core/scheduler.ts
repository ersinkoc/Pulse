/**
 * @fileoverview Scheduler for batched effect execution
 * @module @oxog/pulse/core/scheduler
 */

import type { EffectNode } from '../types';
import { PriorityQueue } from '../utils/queue';

type EffectPriority = 0 | 1 | 2;

const PRIORITY_HIGH: EffectPriority = 0;
const PRIORITY_NORMAL: EffectPriority = 1;
const PRIORITY_LOW: EffectPriority = 2;

/**
 * Scheduler manages batched effect execution.
 * Effects are collected during batch and executed in priority order.
 */
export class Scheduler {
  private pendingEffects = new PriorityQueue<{ effect: EffectNode; priority: EffectPriority }>();
  private effectSet = new Set<symbol>();
  private batchDepth = 0;
  private flushing = false;
  private scheduled = false;

  /**
   * Check if currently in a batch.
   */
  get inBatch(): boolean {
    return this.batchDepth > 0;
  }

  /**
   * Check if currently flushing effects.
   */
  get isFlushing(): boolean {
    return this.flushing;
  }

  /**
   * Schedule an effect for execution.
   * If in batch, defers until batch ends.
   *
   * @param effect - Effect to schedule
   * @param priority - Effect priority (0=high, 1=normal, 2=low)
   */
  scheduleEffect(effect: EffectNode, priority: EffectPriority = PRIORITY_NORMAL): void {
    if (effect.disposed) {
      return;
    }

    if (this.effectSet.has(effect.id)) {
      return;
    }

    this.effectSet.add(effect.id);
    this.pendingEffects.enqueue({ effect, priority }, priority);

    if (this.batchDepth) {
      if (!this.scheduled) {
        this.scheduled = true;
      }
    } else {
      this.flush();
    }
  }

  /**
   * Execute a function within a batch.
   * All effect executions are deferred until batch ends.
   *
   * @typeParam T - Return type of the function
   * @param fn - Function to execute
   * @returns Return value of the function
   */
  batch<T>(fn: () => T): T {
    this.batchDepth++;
    try {
      return fn();
    } finally {
      this.batchDepth--;
      if (this.batchDepth === 0 && !this.flushing && this.pendingEffects.size > 0) {
        this.flush();
      }
    }
  }

  /**
   * Flush all pending effects immediately.
   * Effects are executed in priority order.
   */
  flush(): void {
    if (this.flushing) {
      return;
    }

    this.flushing = true;
    this.scheduled = false;

    try {
      while (this.pendingEffects.size > 0) {
        const entry = this.pendingEffects.dequeue();
        if (entry && !entry.effect.disposed) {
          this.runEffect(entry.effect);
        }
      }
    } finally {
      this.flushing = false;
      this.effectSet.clear();
    }
  }

  /**
   * Schedule a microtask to flush effects.
   */
  scheduleFlush(): void {
    if (this.scheduled || this.flushing) {
      return;
    }

    this.scheduled = true;
    queueMicrotask(() => {
      this.flush();
    });
  }

  /**
   * Clear all pending effects without executing them.
   */
  clear(): void {
    this.pendingEffects.clear();
    this.effectSet.clear();
    this.scheduled = false;
  }

  /**
   * Get the number of pending effects.
   */
  get pendingCount(): number {
    return this.pendingEffects.size;
  }

  private runEffect(effect: EffectNode): void {
    if (effect.disposed) {
      return;
    }

    if (effect.cleanup) {
      try {
        effect.cleanup();
      } catch (error) {
        // Reported as when the effect is disposed; the effect still re-runs
        console.error('[@oxog/pulse] Effect cleanup error:', error);
      }
      effect.cleanup = null;
    }

    try {
      const cleanup = effect.fn();
      if (typeof cleanup === 'function') {
        effect.cleanup = cleanup;
      }
    } catch (error) {
      console.error('Effect error:', error);
    }
  }
}

let globalScheduler: Scheduler | null = null;

/**
 * Get the global scheduler instance.
 *
 * @returns Global Scheduler
 */
export function getScheduler(): Scheduler {
  if (!globalScheduler) {
    globalScheduler = new Scheduler();
  }
  return globalScheduler;
}

/**
 * Reset the global scheduler (for testing).
 */
export function resetScheduler(): void {
  globalScheduler = null;
}

export { PRIORITY_HIGH, PRIORITY_NORMAL, PRIORITY_LOW };
export type { EffectPriority };
