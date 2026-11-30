/**
 * @fileoverview React plugin - hooks for signal binding
 * @module @oxog/pulse/react
 *
 * Requires React 18+ (`useSyncExternalStore`). React is an optional peer
 * dependency, imported statically so the hooks work from both the ESM and
 * CommonJS builds.
 */

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Signal, Computed, Stream, PulsePlugin } from '../../types';

interface Subscribable<T> {
  get(): T;
  subscribe(listener: (value: T) => void): () => void;
}

function useSubscribable<T>(source: Subscribable<T>): T {
  const subscribe = useCallback(
    (onStoreChange: () => void) => source.subscribe(() => onStoreChange()),
    [source]
  );
  const getSnapshot = useCallback(() => source.get(), [source]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Reads a signal and re-renders when it changes.
 *
 * @example
 * ```tsx
 * const count = signal(0);
 * function Counter() {
 *   const value = useSignal(count);
 *   return <button onClick={() => count.update(n => n + 1)}>{value}</button>;
 * }
 * ```
 */
export function useSignal<T>(sig: Signal<T>): T {
  return useSubscribable(sig);
}

/**
 * Reads a computed value and re-renders when it changes.
 */
export function useComputed<T>(comp: Computed<T>): T {
  return useSubscribable(comp);
}

/**
 * Returns the latest value emitted by a stream (`initialValue` until the first emission).
 */
export function useStream<T>(str: Stream<T>, initialValue: T): T {
  const [value, setValue] = useState<T>(initialValue);

  useEffect(() => {
    return str.subscribe((newValue: T) => {
      setValue(newValue);
    });
  }, [str]);

  return value;
}

/**
 * Creates a signal owned by the component and disposes it shortly after unmount
 * (deferred so StrictMode's simulated remount keeps the same signal).
 */
export function useLocalSignal<T>(factory: () => Signal<T>): Signal<T> {
  const ref = useRef<Signal<T> | null>(null);
  const pendingDispose = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (ref.current === null || ref.current.disposed) {
    ref.current = factory();
  }

  useEffect(() => {
    // StrictMode runs cleanup and setup back to back: cancel the deferred
    // disposal so the same signal keeps working.
    if (pendingDispose.current !== null) {
      clearTimeout(pendingDispose.current);
      pendingDispose.current = null;
    }
    const owned = ref.current;
    return () => {
      pendingDispose.current = setTimeout(() => {
        pendingDispose.current = null;
        owned?.dispose();
      }, 0);
    };
  }, []);

  return ref.current;
}

export const ReactPlugin: PulsePlugin = {
  name: 'react',
  version: '1.0.0',
  dependencies: ['signal'],

  install(): void {
    // React hooks work independently
  },
};
