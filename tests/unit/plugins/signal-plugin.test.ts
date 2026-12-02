import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createPulse } from '../../../src/kernel';
import {
  signal,
  computed,
  effect,
  untracked,
  resetSignalState,
  getCurrentComputed,
  getIsTracking,
  SignalPlugin,
  getCurrentEffect,
  setStreamImpl,
} from '../../../src/plugins/core/signal-plugin';
import { StreamImpl } from '../../../src/plugins/core/stream-plugin';
import { resetDependencyGraph } from '../../../src/core/dependency-graph';
import { resetScheduler } from '../../../src/core/scheduler';

// Initialize stream implementation for toStream tests
setStreamImpl(StreamImpl);

describe('signal-plugin', () => {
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

  describe('signal', () => {
    it('should create a signal with initial value', () => {
      const count = signal(0);
      expect(count.get()).toBe(0);
    });

    it('should set a new value', () => {
      const count = signal(0);
      count.set(5);
      expect(count.get()).toBe(5);
    });

    it('should update value with function', () => {
      const count = signal(5);
      count.update((n: number) => n + 1);
      expect(count.get()).toBe(6);
    });

    it('should support value property accessor', () => {
      const count = signal(0);
      expect(count.value).toBe(0);

      count.value = 10;
      expect(count.value).toBe(10);
    });

    it('should not notify if value is same', () => {
      const count = signal(0);
      const fn = vi.fn();
      count.subscribe(fn);

      count.set(0);

      expect(fn).not.toHaveBeenCalled();
    });

    it('should use custom equality function', () => {
      const count = signal({ x: 1 }, {
        equals: (a: { x: number }, b: { x: number }) => a.x === b.x,
      });

      const fn = vi.fn();
      count.subscribe(fn);

      count.set({ x: 1 });

      expect(fn).not.toHaveBeenCalled();

      count.set({ x: 2 });

      expect(fn).toHaveBeenCalled();
    });

    it('should subscribe to changes', () => {
      const count = signal(0);
      const fn = vi.fn();

      const unsub = count.subscribe(fn);

      count.set(5);

      expect(fn).toHaveBeenCalledWith(5);

      unsub();
      count.set(10);

      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should peek without tracking', () => {
      const count = signal(0);
      expect(count.peek()).toBe(0);
    });

    it('should track signal name for debugging', () => {
      const count = signal(0, { name: 'counter' });
      expect((count as any).name).toBe('counter');
    });

    it('should dispose properly', () => {
      const count = signal(0);
      expect(count.disposed).toBe(false);

      count.dispose();

      expect(count.disposed).toBe(true);
    });

    it('should throw on get after dispose', () => {
      const count = signal(0);
      count.dispose();

      expect(() => count.get()).toThrow();
    });

    it('should throw on set after dispose', () => {
      const count = signal(0);
      count.dispose();

      expect(() => count.set(5)).toThrow();
    });
  });

  describe('computed', () => {
    it('should create a computed value', () => {
      const count = signal(5);
      const doubled = computed(() => count.get() * 2);

      expect(doubled.get()).toBe(10);
    });

    it('should update when dependency changes', () => {
      const count = signal(5);
      const doubled = computed(() => count.get() * 2);

      count.set(10);
      expect(doubled.get()).toBe(20);
    });

    it('should be lazy', () => {
      const fn = vi.fn(() => 42);
      const comp = computed(fn);

      expect(fn).not.toHaveBeenCalled();

      comp.get();

      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should cache results', () => {
      const fn = vi.fn((n: number) => n * 2);
      const count = signal(5);
      const doubled = computed(() => fn(count.get()));

      doubled.get();
      doubled.get();

      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should throw on disposed computed', () => {
      const count = signal(5);
      const doubled = computed(() => count.get() * 2);
      
      doubled.dispose();
      
      expect(() => doubled.get()).toThrow();
    });

    it('should handle double dispose of computed', () => {
      const count = signal(5);
      const doubled = computed(() => count.get() * 2);
      
      doubled.dispose();
      doubled.dispose();
      
      expect(doubled.disposed).toBe(true);
    });

    it('should throw on computed error', () => {
      const count = signal(5);
      const badComputed = computed(() => {
        if (count.get() > 10) {
          throw new Error('too high');
        }
        return count.get();
      });

      expect(badComputed.get()).toBe(5);

      count.set(15);

      expect(() => badComputed.get()).toThrow('too high');
    });

    it('should handle computed subscriber errors', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const count = signal(1);
      const doubled = computed(() => count.get() * 2);

      doubled.subscribe(() => {
        throw new Error('subscriber error');
      });

      count.set(2);

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it('should update when dependencies change', () => {
      const count = signal(1);
      const doubled = computed(() => count.get() * 2);

      expect(doubled.get()).toBe(2);

      count.set(5);

      expect(doubled.get()).toBe(10);
    });

    it('should support value property accessor', () => {
      const count = signal(2);
      const doubled = computed(() => count.get() * 2);

      expect(doubled.value).toBe(4);
    });

    it('should support peek on computed', () => {
      const count = signal(2);
      const doubled = computed(() => count.get() * 2);

      expect(doubled.peek()).toBe(4);
    });

    it('should support subscribe on computed', () => {
      const count = signal(2);
      const doubled = computed(() => count.get() * 2);
      const fn = vi.fn();

      const unsub = doubled.subscribe(fn);
      expect(fn).toHaveBeenCalledWith(4);

      count.set(3);
      expect(fn).toHaveBeenCalledWith(6);

      unsub();
      count.set(4);
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('should support toStream on signal', () => {
      const count = signal(1);
      const s = count.toStream();
      
      const fn = vi.fn();
      s.subscribe(fn);
      
      // toStream emits on changes after subscription
      count.set(5);
      expect(fn).toHaveBeenCalledWith(5);
    });

    it('should unsubscribe from signal when stream is disposed', () => {
      const count = signal(1);
      const s = count.toStream();
      
      const fn = vi.fn();
      s.subscribe(fn);
      
      count.set(2);
      // the current value on subscribe, then the change
      expect(fn.mock.calls).toEqual([[1], [2]]);
      
      s.dispose();
      
      count.set(5);
      
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('should support toStream on computed - changes propagate', () => {
      const count = signal(1);
      const doubled = computed(() => count.get() * 2);
      const s = doubled.toStream();
      
      const fn = vi.fn();
      s.subscribe(fn);
      
      // Changes to the signal should propagate through computed to stream
      count.set(5);
      expect(fn).toHaveBeenCalledWith(10);
      
      count.set(10);
      expect(fn).toHaveBeenCalledWith(20);
    });

    it('should be lazy - only compute on read', () => {
      const computeFn = vi.fn((n: number) => n * 2);
      const count = signal(1);
      const doubled = computed(() => computeFn(count.get()));

      expect(computeFn).not.toHaveBeenCalled();

      doubled.get();

      expect(computeFn).toHaveBeenCalledTimes(1);

      count.set(2);

      expect(computeFn).toHaveBeenCalledTimes(1);

      doubled.get();

      expect(computeFn).toHaveBeenCalledTimes(2);
    });

    it('should cache computed value', () => {
      const computeFn = vi.fn((n: number) => n * 2);
      const count = signal(1);
      const doubled = computed(() => computeFn(count.get()));

      doubled.get();
      doubled.get();
      doubled.get();

      expect(computeFn).toHaveBeenCalledTimes(1);
    });

    it('should subscribe to changes', () => {
      const count = signal(1);
      const doubled = computed(() => count.get() * 2);
      const fn = vi.fn();

      doubled.subscribe(fn);

      count.set(5);

      expect(fn).toHaveBeenCalledWith(10);
    });

    it('should peek without tracking', () => {
      const count = signal(2);
      const doubled = computed(() => count.get() * 2);

      expect(doubled.peek()).toBe(4);
    });

    it('should dispose properly', () => {
      const count = signal(1);
      const doubled = computed(() => count.get() * 2);

      expect(doubled.disposed).toBe(false);

      doubled.dispose();

      expect(doubled.disposed).toBe(true);
    });

    it('should throw on peek of disposed computed', () => {
      const count = signal(2);
      const doubled = computed(() => count.get() * 2);

      doubled.dispose();

      expect(() => doubled.peek()).toThrow();
    });

    it('should recompute on peek when dirty', () => {
      const computeFn = vi.fn((n: number) => n * 2);
      const count = signal(2);
      const doubled = computed(() => computeFn(count.get()));

      expect(doubled.peek()).toBe(4);
      expect(computeFn).toHaveBeenCalledTimes(1);

      count.set(5);

      expect((doubled as any).dirty).toBe(true);
      expect(doubled.peek()).toBe(10);
      expect(computeFn).toHaveBeenCalledTimes(2);
    });

    it('should chain computed values', () => {
      const a = signal(1);
      const b = computed(() => a.get() * 2);
      const c = computed(() => b.get() + 1);

      expect(c.get()).toBe(3);

      a.set(5);

      expect(c.get()).toBe(11);
    });
  });

  describe('effect', () => {
    it('should run effect immediately', () => {
      const fn = vi.fn();
      effect(fn);

      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should re-run when dependency changes', () => {
      const count = signal(0);
      const fn = vi.fn(() => {
        count.get();
      });

      effect(fn);

      expect(fn).toHaveBeenCalledTimes(1);

      count.set(5);

      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('should track multiple dependencies', () => {
      const a = signal(1);
      const b = signal(2);
      const fn = vi.fn(() => {
        a.get();
        b.get();
      });

      effect(fn);

      expect(fn).toHaveBeenCalledTimes(1);

      a.set(2);

      expect(fn).toHaveBeenCalledTimes(2);

      b.set(3);

      expect(fn).toHaveBeenCalledTimes(3);
    });

    it('should support cleanup function', () => {
      const count = signal(0);
      const cleanup = vi.fn();

      effect(() => {
        count.get();
        return cleanup;
      });

      count.set(1);
      expect(cleanup).toHaveBeenCalledTimes(1);
    });

    it('should handle cleanup errors silently', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const count = signal(0);

      const eff = effect(() => {
        count.get();
        return () => {
          throw new Error('cleanup error');
        };
      });

      eff.dispose();
      
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it('should handle disposed effect', () => {
      const fn = vi.fn();
      const count = signal(0);

      const eff = effect(() => {
        fn();
        count.get();
      });

      eff.dispose();
      
      count.set(5);
      
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should dispose properly', () => {
      const count = signal(0);
      const fn = vi.fn(() => {
        count.get();
      });

      const eff = effect(fn);

      expect(eff.disposed).toBe(false);

      eff.dispose();

      expect(eff.disposed).toBe(true);

      count.set(5);

      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should handle double dispose', () => {
      const _count = signal(0);
      const fn = vi.fn();

      const eff = effect(fn);

      eff.dispose();
      eff.dispose();

      expect(eff.disposed).toBe(true);
    });

    it('should handle disposed effect run', () => {
      const count = signal(0);
      const fn = vi.fn(() => {
        count.get();
      });

      const eff = effect(fn);
      
      eff.dispose();
      count.set(5);
      
      expect(fn).toHaveBeenCalledTimes(1);
    });
  });

  describe('untracked', () => {
    it('should read without tracking', () => {
      const count = signal(0);
      const fn = vi.fn(() => {
        untracked(() => count.get());
      });

      effect(fn);

      expect(fn).toHaveBeenCalledTimes(1);

      count.set(5);

      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should return the function result', () => {
      const result = untracked(() => 42);
      expect(result).toBe(42);
    });
  });

  describe('getCurrentComputed', () => {
    it('should return null outside computed', () => {
      expect(getCurrentComputed()).toBeNull();
    });

    it('should return computed inside computed', () => {
      let captured: ReturnType<typeof getCurrentComputed> = null;
      computed(() => {
        captured = getCurrentComputed();
        return 1;
      }).get();
      expect(captured).not.toBeNull();
    });
  });

  describe('getIsTracking', () => {
    it('should return true when tracking is enabled', () => {
      expect(getIsTracking()).toBe(true);
    });
  });

  describe('SignalPlugin', () => {
    it('should have correct name and version', () => {
      expect(SignalPlugin.name).toBe('signal');
      expect(SignalPlugin.version).toBe('1.0.0');
    });

    it('emits signal:create on the installing kernel for every node', () => {
      const kernel = createPulse();
      kernel.use(SignalPlugin);
      const types: string[] = [];
      const off = kernel.on('signal:create', (e) => types.push((e as { type: string }).type));
      const s = signal(1);
      computed(() => s.get());
      effect(() => undefined).dispose();
      off();
      kernel.dispose();
      expect(types).toEqual(['signal', 'computed', 'effect']);
    });

    it('should call onDestroy', () => {
      void SignalPlugin.onDestroy?.();
    });
  });

  describe('getCurrentEffect', () => {
    it('should return null outside effect', () => {
      expect(getCurrentEffect()).toBeNull();
    });

    it('should return effect inside effect', () => {
      let captured: ReturnType<typeof getCurrentEffect> = null;
      effect(() => {
        captured = getCurrentEffect();
      });
      expect(captured).not.toBeNull();
    });
  });
});

