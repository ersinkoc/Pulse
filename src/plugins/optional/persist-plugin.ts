/**
 * @fileoverview Persist plugin - sync signals to storage
 * @module @oxog/pulse/plugins
 */

import type { Signal, PulsePlugin } from '../../types';
import { signal } from '../core/signal-plugin';
import { isBrowser } from '../../utils/is';

/**
 * Storage type options.
 */
type StorageType = 'local' | 'session';

/**
 * Options for persist function.
 */
interface PersistOptions {
  /**
   * Storage key.
   */
  key: string;

  /**
   * Storage type: 'local' or 'session'.
   * @default 'local'
   */
  storage?: StorageType;

  /**
   * Custom serialization function.
   */
  serialize?: (value: unknown) => string;

  /**
   * Custom deserialization function.
   */
  deserialize?: (value: string) => unknown;
}

function getStorage(type: StorageType): Storage | null {
  if (!isBrowser()) {
    return null;
  }

  try {
    return type === 'session' ? sessionStorage : localStorage;
  } catch {
    // Accessing storage throws a SecurityError when it is blocked (private
    // browsing, sandboxed iframes, disabled cookies): keep values in memory.
    return null;
  }
}

const defaultSerialize = (value: unknown): string => JSON.stringify(value);
const defaultDeserialize = (value: string): unknown => JSON.parse(value);

/**
 * Persist a signal to storage.
 * Automatically syncs signal value to localStorage/sessionStorage.
 *
 * @typeParam T - Signal value type
 * @param signal - Signal to persist
 * @param options - Persist options
 * @returns Cleanup function
 *
 * @example
 * ```typescript
 * import { signal } from '@oxog/pulse';
 * import { persist } from '@oxog/pulse/plugins';
 *
 * const theme = signal('dark');
 * persist(theme, { key: 'app-theme' });
 *
 * // Value persists across page reloads
 * ```
 */
export function persist<T>(sig: Signal<T>, options: PersistOptions): () => void {
  const {
    key,
    storage: storageType = 'local',
    serialize = defaultSerialize,
    deserialize = defaultDeserialize,
  } = options;

  const storage = getStorage(storageType);

  if (storage) {
    const stored = storage.getItem(key);
    if (stored !== null) {
      try {
        const value = deserialize(stored) as T;
        sig.set(value);
      } catch {
        console.warn(`Failed to deserialize stored value for key: ${key}`);
      }
    }
  }

  const unsubscribe = sig.subscribe((value) => {
    if (storage) {
      try {
        storage.setItem(key, serialize(value));
      } catch (err) {
        console.error(`Failed to persist value for key: ${key}`, err);
      }
    }
  });

  return () => {
    unsubscribe();
  };
}

/**
 * Create a persisted signal.
 * Creates a signal that automatically syncs to storage.
 *
 * @typeParam T - Signal value type
 * @param initialValue - Initial value
 * @param options - Persist options
 * @returns Signal instance
 *
 * @example
 * ```typescript
 * import { persistedSignal } from '@oxog/pulse/plugins';
 *
 * const theme = persistedSignal('dark', { key: 'app-theme' });
 * ```
 */
export function persistedSignal<T>(initialValue: T, options: PersistOptions): Signal<T> {
  const sig = signal(initialValue);
  persist(sig, options);
  return sig;
}

/**
 * Clear persisted value from storage.
 *
 * @param key - Storage key
 * @param storageType - Storage type
 */
export function clearPersisted(key: string, storageType: StorageType = 'local'): void {
  const storage = getStorage(storageType);
  if (storage) {
    storage.removeItem(key);
  }
}

/**
 * Get persisted value from storage without signal.
 *
 * @typeParam T - Value type
 * @param key - Storage key
 * @param storageType - Storage type
 * @param deserialize - Custom deserializer
 * @returns Stored value or undefined
 */
export function getPersisted<T>(
  key: string,
  storageType: StorageType = 'local',
  deserialize: (value: string) => unknown = defaultDeserialize
): T | undefined {
  const storage = getStorage(storageType);
  if (!storage) {
    return undefined;
  }

  const stored = storage.getItem(key);
  if (stored === null) {
    return undefined;
  }

  try {
    return deserialize(stored) as T;
  } catch {
    return undefined;
  }
}

/**
 * Persist plugin for the Pulse kernel.
 */
export const PersistPlugin: PulsePlugin = {
  name: 'persist',
  version: '1.0.0',
  dependencies: ['signal'],

  install(): void {
    // Storage is available on demand
  },

  onDestroy(): void {
    // No cleanup needed
  },
};
