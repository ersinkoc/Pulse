/**
 * @fileoverview Vue plugin - composables for Vue 3 integration
 * @module @oxog/pulse/vue
 */

import type { Signal, Computed, PulsePlugin } from '../../types';

type VueRef<T> = { value: T };
type VueComputed<T> = VueRef<T>;
type WatchEffect = (effect: () => void) => () => void;
type OnUnmounted = (fn: () => void) => void;

interface VueAPI {
  ref: <T>(value: T) => VueRef<T>;
  computed: <T>(getter: () => T) => VueComputed<T>;
  watchEffect: WatchEffect;
  onUnmounted: OnUnmounted;
}

let Vue: VueAPI | null = null;

function getVueAPI(): VueAPI {
  if (!Vue) {
    try {
      const vue = require('vue');
      Vue = {
        ref: vue.ref,
        computed: vue.computed,
        watchEffect: vue.watchEffect,
        onUnmounted: vue.onUnmounted,
      };
    } catch {
      throw new Error('Vue is required for @oxog/pulse/vue. Install vue package.');
    }
  }
  return Vue;
}

export function toVueRef<T>(sig: Signal<T>): VueRef<T> {
  const { ref, watchEffect, onUnmounted } = getVueAPI();

  const vueRef = ref(sig.get()) as VueRef<T>;

  const dispose = watchEffect(() => {
    vueRef.value = sig.get();
  });

  onUnmounted(() => {
    dispose();
  });

  return new Proxy(vueRef, {
    get(target, prop) {
      if (prop === 'value') {
        return sig.get();
      }
      return (target as Record<string | symbol, unknown>)[prop];
    },
    set(target, prop, value) {
      if (prop === 'value') {
        sig.set(value);
        return true;
      }
      (target as Record<string | symbol, unknown>)[prop] = value;
      return true;
    },
  });
}

export function useSignal<T>(
  sig: Signal<T>
): {
  value: T;
  set: (value: T) => void;
  update: (fn: (current: T) => T) => void;
  subscribe: (listener: (value: T) => void) => () => void;
} {
  const { watchEffect, onUnmounted } = getVueAPI();

  const dispose = watchEffect(() => {
    sig.get();
  });

  onUnmounted(() => {
    dispose();
  });

  return {
    get value(): T {
      return sig.get();
    },
    set value(v: T) {
      sig.set(v);
    },
    set: (value: T) => sig.set(value),
    update: (fn: (current: T) => T) => sig.update(fn),
    subscribe: (listener: (value: T) => void) => sig.subscribe(listener),
  };
}

export function toVueComputed<T>(comp: Computed<T>): VueComputed<T> {
  const { computed } = getVueAPI();
  return computed(() => comp.get());
}

export const VuePlugin: PulsePlugin = {
  name: 'vue',
  version: '1.0.0',
  dependencies: ['signal'],

  install(): void {
    // Vue composables work independently
  },

  onDestroy(): void {
    Vue = null;
  },
};
