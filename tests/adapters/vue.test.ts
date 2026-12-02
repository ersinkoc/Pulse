// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { createApp, defineComponent, h, nextTick, watch } from 'vue';
import { signal, computed } from '../../src/index';
import {
  toVueRef,
  toVueComputed,
  useSignal,
  VuePlugin,
} from '../../src/plugins/optional/vue-plugin';

describe('Vue adapter', () => {
  it('keeps a writable ref in sync with a signal', async () => {
    const count = signal(1);
    const ref = toVueRef(count);
    const seen: number[] = [];
    watch(ref, (value) => seen.push(value));

    count.set(2);
    await nextTick();
    expect(ref.value).toBe(2);
    expect(seen).toEqual([2]);

    ref.value = 3;
    expect(count.get()).toBe(3);
  });

  it('updates computed refs', async () => {
    const count = signal(2);
    const double = toVueComputed(computed(() => count.get() * 2));
    expect(double.value).toBe(4);
    count.set(4);
    await nextTick();
    expect(double.value).toBe(8);
  });

  it('re-renders components and unsubscribes on unmount', async () => {
    const count = signal(1);
    let subscribers = 0;
    const tracked = {
      ...count,
      get: () => count.get(),
      set: (v: number) => count.set(v),
      update: (fn: (n: number) => number) => count.update(fn),
      subscribe: (listener: (value: number) => void) => {
        subscribers++;
        const stop = count.subscribe(listener);
        return () => {
          subscribers--;
          stop();
        };
      },
    } as typeof count;

    const App = defineComponent({
      setup() {
        const state = useSignal(tracked);
        return () => h('span', String(state.value));
      },
    });
    const el = document.createElement('div');
    const app = createApp(App);
    app.mount(el);
    expect(el.textContent).toBe('1');
    expect(subscribers).toBe(1);

    count.set(5);
    await nextTick();
    expect(el.textContent).toBe('5');

    app.unmount();
    expect(subscribers).toBe(0);
  });

  it('exposes setters on useSignal outside components', () => {
    const count = signal(1);
    const state = useSignal(count);
    state.value = 2;
    state.set(3);
    state.update((n) => n + 1);
    const seen: number[] = [];
    const stop = state.subscribe((v) => seen.push(v));
    count.set(5);
    stop();
    expect(count.get()).toBe(5);
    expect(seen).toEqual([5]);
    expect(() => VuePlugin.install({} as never)).not.toThrow();
  });

  it('passes through non-value properties on refs', () => {
    const ref = toVueRef(signal(1)) as unknown as Record<string, unknown>;
    ref.extra = 'x';
    expect(ref.extra).toBe('x');
  });
});
