import { describe, it, expect } from 'vitest';
import { signal } from '../../src/index';
import {
  toSvelteStore,
  toReadableStore,
  fromSvelteStore,
  SveltePlugin,
} from '../../src/plugins/optional/svelte-plugin';

describe('Svelte adapter', () => {
  it('exposes a signal through the store contract', () => {
    const count = signal(1);
    const store = toSvelteStore(count);
    const seen: number[] = [];
    const unsubscribe = store.subscribe((value) => seen.push(value));

    count.set(2);
    store.set?.(3);
    unsubscribe();
    count.set(4);

    expect(seen).toEqual([1, 2, 3]);
    expect(count.get()).toBe(4);
  });

  it('provides read-only stores', () => {
    const readable = toReadableStore(signal('a'));
    expect('set' in readable && typeof (readable as { set?: unknown }).set === 'function').toBe(
      false
    );
  });

  it('turns a Svelte store into a signal', () => {
    let listener: ((value: number) => void) | undefined;
    const store = {
      subscribe(run: (value: number) => void) {
        listener = run;
        run(10);
        return () => {
          listener = undefined;
        };
      },
    };
    const sig = fromSvelteStore(store, 0);
    expect(sig.get()).toBe(10);
    listener?.(11);
    expect(sig.get()).toBe(11);
  });

  it('unsubscribes from the store when the signal is disposed', () => {
    let active = 0;
    const store = {
      subscribe(run: (value: number) => void) {
        active++;
        run(1);
        return () => {
          active--;
        };
      },
    };
    const sig = fromSvelteStore(store, 0);
    expect(active).toBe(1);
    sig.dispose();
    expect(active).toBe(0);
  });

  it('exposes a no-op plugin', () => {
    expect(() => SveltePlugin.install({} as never)).not.toThrow();
    expect(() => SveltePlugin.onDestroy?.()).not.toThrow();
  });
});
