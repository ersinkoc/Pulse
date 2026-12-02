import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  signal,
  computed,
  effect,
  untracked,
  resetSignalState,
} from '../../../src/plugins/core/signal-plugin';
import { resetDependencyGraph } from '../../../src/core/dependency-graph';
import { resetScheduler } from '../../../src/core/scheduler';

// Regressions for change propagation fixed after 1.2.0.
describe('signal-plugin propagation', () => {
  beforeEach(() => {
    resetSignalState();
    resetDependencyGraph();
    resetScheduler();
  });

  afterEach(() => {
    resetSignalState();
    resetDependencyGraph();
    resetScheduler();
  });

  describe('effect dependencies', () => {
    it('are re-tracked on every run, not only the first', () => {
      const flag = signal(false);
      const a = signal(1);
      const b = signal(10);
      const seen: number[] = [];
      const e = effect(() => {
        seen.push(flag.get() ? a.get() : b.get());
      });

      flag.set(true);
      a.set(2);
      expect(seen).toEqual([10, 1, 2]);
      // b is no longer read, so it no longer triggers the effect
      b.set(20);
      expect(seen).toEqual([10, 1, 2]);
      e.dispose();
    });

    it('keep tracking when the re-run is triggered inside untracked()', () => {
      const s = signal(1);
      const seen: number[] = [];
      const e = effect(() => {
        seen.push(s.get());
      });

      untracked(() => s.set(2));
      s.set(3);
      expect(seen).toEqual([1, 2, 3]);
      e.dispose();
    });
  });

  describe('computed whose first value is undefined', () => {
    it('notifies effects and subscribers when it changes', () => {
      const user = signal<{ name: string } | null>(null);
      const name = computed(() => user.get()?.name);
      const viaEffect: unknown[] = [];
      const viaSubscribe: unknown[] = [];
      const e = effect(() => {
        viaEffect.push(name.get());
      });
      const unsubscribe = name.subscribe((value) => viaSubscribe.push(value));

      user.set({ name: 'Ada' });
      expect(viaEffect).toEqual([undefined, 'Ada']);
      expect(viaSubscribe).toEqual([undefined, 'Ada']);
      e.dispose();
      unsubscribe();
    });
  });

  describe('chains of computeds', () => {
    it('propagate a change to effects and subscribers at the end of the chain', () => {
      const count = signal(1);
      const doubled = computed(() => count.get() * 2);
      const quadrupled = computed(() => doubled.get() * 2);
      const viaEffect: number[] = [];
      const viaSubscribe: number[] = [];
      const e = effect(() => {
        viaEffect.push(quadrupled.get());
      });
      const unsubscribe = quadrupled.subscribe((value) => viaSubscribe.push(value));

      count.set(2);
      count.set(3);
      expect(viaEffect).toEqual([4, 8, 12]);
      expect(viaSubscribe).toEqual([4, 8, 12]);
      e.dispose();
      unsubscribe();
    });

    it('run an effect on a diamond once per change', () => {
      const d = signal(1);
      const left = computed(() => d.get() + 1);
      const right = computed(() => d.get() * 10);
      const top = computed(() => left.get() + right.get());
      const seen: number[] = [];
      const e = effect(() => {
        seen.push(top.get());
      });

      d.set(2);
      expect(seen).toEqual([12, 23]);
      e.dispose();
    });

    it('do not re-run an effect when an intermediate value is unchanged', () => {
      const n = signal(2);
      const parity = computed(() => n.get() % 2);
      const label = computed(() => (parity.get() === 0 ? 'even' : 'odd'));
      const seen: string[] = [];
      const e = effect(() => {
        seen.push(label.get());
      });

      n.set(4);
      expect(seen).toEqual(['even']);
      n.set(5);
      expect(seen).toEqual(['even', 'odd']);
      e.dispose();
    });
  });
});
