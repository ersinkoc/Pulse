/**
 * @fileoverview History plugin - undo/redo for signals
 * @module @oxog/pulse/plugins
 */

import type { Signal, PulsePlugin } from '../../types';
import { signal } from '../core/signal-plugin';

/**
 * Options for history function.
 */
interface HistoryOptions {
  /**
   * Maximum history size.
   * @default 50
   */
  maxSize?: number;

  /**
   * Equality check to avoid duplicate entries.
   */
  equals?: (a: unknown, b: unknown) => boolean;
}

/**
 * History controller returned by withHistory.
 */
interface HistoryController<T> {
  /**
   * Undo last change.
   */
  undo: () => void;

  /**
   * Redo last undone change.
   */
  redo: () => void;

  /**
   * Check if undo is available.
   */
  canUndo: () => boolean;

  /**
   * Check if redo is available.
   */
  canRedo: () => boolean;

  /**
   * Get all history entries.
   */
  entries: () => T[];

  /**
   * Get current index in history.
   */
  getIndex: () => number;

  /**
   * Clear history.
   */
  clear: () => void;

  /**
   * Dispose history tracking.
   */
  dispose: () => void;
}

const defaultEquals = (a: unknown, b: unknown): boolean => a === b;

/**
 * Add undo/redo support to a signal.
 *
 * @typeParam T - Signal value type
 * @param signal - Signal to add history to
 * @param options - History options
 * @returns History controller
 *
 * @example
 * ```typescript
 * import { signal } from '@oxog/pulse';
 * import { withHistory } from '@oxog/pulse/plugins';
 *
 * const text = signal('');
 * const history = withHistory(text, { maxSize: 50 });
 *
 * text.set('Hello');
 * text.set('Hello World');
 *
 * history.undo();     // text.get() === 'Hello'
 * history.redo();     // text.get() === 'Hello World'
 * history.canUndo();  // true
 * history.canRedo();  // true
 * ```
 */
export function withHistory<T>(
  sig: Signal<T>,
  options: HistoryOptions = {}
): HistoryController<T> {
  const { maxSize = 50, equals = defaultEquals } = options;

  const history: T[] = [sig.peek()];
  let currentIndex = 0;
  let isApplying = false;

  const unsubscribe = sig.subscribe((value) => {
    if (isApplying) {
      return;
    }

    if (currentIndex < history.length - 1) {
      history.length = currentIndex + 1;
    }

    if (!equals(history[history.length - 1], value)) {
      history.push(value);
      if (history.length > maxSize) {
        history.shift();
      } else {
        currentIndex++;
      }
    }
  });

  const undo = () => {
    if (currentIndex > 0) {
      currentIndex--;
      isApplying = true;
      sig.set(history[currentIndex] as T);
      isApplying = false;
    }
  };

  const redo = () => {
    if (currentIndex < history.length - 1) {
      currentIndex++;
      isApplying = true;
      sig.set(history[currentIndex] as T);
      isApplying = false;
    }
  };

  const canUndo = () => currentIndex > 0;

  const canRedo = () => currentIndex < history.length - 1;

  const entries = () => [...history];

  const getIndex = () => currentIndex;

  const clear = () => {
    history.length = 1;
    history[0] = sig.peek();
    currentIndex = 0;
  };

  const dispose = () => {
    unsubscribe();
    history.length = 0;
    // Nothing is left to undo or redo; undo() must not set `undefined`.
    currentIndex = 0;
  };

  return {
    undo,
    redo,
    canUndo,
    canRedo,
    entries,
    getIndex,
    clear,
    dispose,
  };
}

/**
 * Create a signal with history support built-in.
 *
 * @typeParam T - Signal value type
 * @param initialValue - Initial value
 * @param options - History options
 * @returns Signal with history property
 *
 * @example
 * ```typescript
 * import { signalWithHistory } from '@oxog/pulse/plugins';
 *
 * const text = signalWithHistory('', { maxSize: 50 });
 * text.set('Hello');
 * text.history.undo();
 * ```
 */
export function signalWithHistory<T>(
  initialValue: T,
  options: HistoryOptions = {}
): Signal<T> & { history: HistoryController<T> } {
  const sig = signal(initialValue);
  const history = withHistory(sig, options);

  const extended = sig as Signal<T> & { history: HistoryController<T> };
  extended.history = history;

  const originalDispose = sig.dispose.bind(sig);
  sig.dispose = () => {
    history.dispose();
    originalDispose();
  };

  return extended;
}

/**
 * History plugin for the Pulse kernel.
 */
export const HistoryPlugin: PulsePlugin = {
  name: 'history',
  version: '1.0.0',
  dependencies: ['signal'],

  install(): void {
    // History is created on demand
  },

  onDestroy(): void {
    // No cleanup needed
  },
};
