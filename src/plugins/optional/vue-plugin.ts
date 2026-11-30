/**
 * @fileoverview Vue plugin - composables for Vue 3 integration
 * @module @oxog/pulse/vue
 *
 * Vue is an optional peer dependency, imported statically so the composables
 * work from both the ESM and CommonJS builds.
 */

import { getCurrentInstance, onUnmounted, readonly, shallowRef } from 'vue';
import type { Ref } from 'vue';
import type { Signal, Computed, PulsePlugin } from '../../types';

/**
 * Keeps a Vue ref in sync with a Pulse source. The subscription is removed when
 * the calling component unmounts; outside a component call the returned `stop`.
 */
function bindToRef<T>(
  source: { get(): T; subscribe(listener: (value: T) => void): () => void }
): { ref: Ref<T>; stop: () => void } {
  const vueRef = shallowRef(source.get()) as Ref<T>;
  const stop = source.subscribe((value) => {
    vueRef.value = value;
  });
  if (getCurrentInstance()) {
    onUnmounted(stop);
  }
  return { ref: vueRef, stop };
}

/**
 * Exposes a signal as a writable Vue ref: templates re-render when the signal
 * changes, and assigning `.value` sets the signal.
 *
 * @example
 * ```ts
 * const count = signal(0);
 * // in setup()
 * const countRef = toVueRef(count);
 * countRef.value++; // updates the signal
 * ```
 */
export function toVueRef<T>(sig: Signal<T>): Ref<T> {
  const { ref } = bindToRef(sig);
  return new Proxy(ref, {
    set(target, prop, value, receiver) {
      if (prop === 'value') {
        sig.set(value as T);
        return true;
      }
      return Reflect.set(target, prop, value, receiver);
    },
  });
}

/**
 * Composable returning a reactive view of a signal plus its setters.
 */
export function useSignal<T>(
  sig: Signal<T>
): {
  value: T;
  set: (value: T) => void;
  update: (fn: (current: T) => T) => void;
  subscribe: (listener: (value: T) => void) => () => void;
} {
  const { ref } = bindToRef(sig);

  return {
    get value(): T {
      return ref.value;
    },
    set value(v: T) {
      sig.set(v);
    },
    set: (value: T) => sig.set(value),
    update: (fn: (current: T) => T) => sig.update(fn),
    subscribe: (listener: (value: T) => void) => sig.subscribe(listener),
  };
}

/**
 * Exposes a Pulse computed as a read-only Vue ref that updates with it.
 */
export function toVueComputed<T>(comp: Computed<T>): Readonly<Ref<T>> {
  return readonly(bindToRef(comp).ref) as Readonly<Ref<T>>;
}

export const VuePlugin: PulsePlugin = {
  name: 'vue',
  version: '1.0.0',
  dependencies: ['signal'],

  install(): void {
    // Vue composables work independently
  },
};
