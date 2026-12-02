import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  signal,
  computed,
  effect,
  setStreamImpl,
  resetSignalState,
} from '../../src/plugins/core/signal-plugin';
import { batch } from '../../src/plugins/core/batch-plugin';
import {
  stream,
  pipe,
  merge,
  combineLatest,
  StreamImpl,
  setSignalFactory,
  resetStreamState,
} from '../../src/plugins/core/stream-plugin';
import { map, filter, debounce } from '../../src/plugins/optional/operators-plugin';
import { resetDependencyGraph } from '../../src/core/dependency-graph';
import { resetScheduler } from '../../src/core/scheduler';

setStreamImpl(StreamImpl);
setSignalFactory(signal);

describe('integration', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetSignalState();
    resetDependencyGraph();
    resetScheduler();
    resetStreamState();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('signal-stream bridge', () => {
    it('should convert signal to stream', () => {
      const count = signal(0);
      const count$ = count.toStream();

      const fn = vi.fn();
      count$.subscribe(fn);

      count.set(5);
      count.set(10);

      expect(fn).toHaveBeenCalled();
    });

    it('should convert stream to signal', () => {
      const s = stream<number>();
      const sig = s.toSignal(0);

      expect(sig.get()).toBe(0);

      s.next(5);

      expect(sig.get()).toBe(5);
    });

    it('should support bidirectional sync', () => {
      const count = signal(0);
      const count$ = count.toStream();
      const backToSignal = count$.toSignal(0);

      count.set(5);

      expect(backToSignal.get()).toBe(5);
    });
  });

  describe('batch with effects', () => {
    it('should batch multiple signal changes', () => {
      const a = signal(1);
      const b = signal(2);
      const fn = vi.fn(() => {
        a.get();
        b.get();
      });

      effect(fn);

      const initialCalls = fn.mock.calls.length;

      batch(() => {
        a.set(10);
        b.set(20);
      });

      vi.runAllTimers();

      const newCalls = fn.mock.calls.length - initialCalls;
      expect(newCalls).toBe(1);
    });

    it('should batch with computed values', () => {
      const a = signal(1);
      const b = signal(2);
      const sum = computed(() => a.get() + b.get());

      const fn = vi.fn(() => {
        sum.get();
      });
      effect(fn);

      const _initialCalls = fn.mock.calls.length;

      batch(() => {
        a.set(10);
        b.set(20);
      });

      vi.runAllTimers();

      expect(sum.get()).toBe(30);
    });
  });

  describe('reactive counter pattern', () => {
    it('should implement a reactive counter', () => {
      const count = signal(0);
      const doubled = computed(() => count.get() * 2);
      const history: number[] = [];

      effect(() => {
        history.push(doubled.get());
      });

      count.set(1);
      count.set(2);
      count.set(3);

      vi.runAllTimers();

      expect(history[history.length - 1]).toBe(6);
    });
  });

  describe('stream composition', () => {
    it('should compose streams with operators', () => {
      const clicks = stream<{ x: number; y: number }>();
      const result = pipe(
        clicks,
        map((e) => e.x),
        filter((x) => x > 100)
      );

      const fn = vi.fn();
      result.subscribe(fn);

      clicks.next({ x: 50, y: 50 });
      clicks.next({ x: 150, y: 150 });
      clicks.next({ x: 75, y: 75 });
      clicks.next({ x: 200, y: 200 });

      expect(fn).toHaveBeenCalledTimes(2);
      expect(fn).toHaveBeenNthCalledWith(1, 150);
      expect(fn).toHaveBeenNthCalledWith(2, 200);
    });

    it('should merge multiple streams', () => {
      const a = stream<number>();
      const b = stream<number>();
      const merged = merge(a, b);

      const fn = vi.fn();
      merged.subscribe(fn);

      a.next(1);
      b.next(2);
      a.next(3);

      expect(fn).toHaveBeenCalledTimes(3);
    });

    it('should combine latest values', () => {
      const a = stream<number>();
      const b = stream<string>();
      const combined = combineLatest(a, b);

      const fn = vi.fn();
      combined.subscribe(fn);

      a.next(1);
      b.next('a');

      expect(fn).toHaveBeenCalledWith([1, 'a']);
    });
  });

  describe('search autocomplete pattern', () => {
    it('should implement search with debounce', () => {
      const search = stream<string>();
      const results = pipe(
        search,
        filter((q) => q.length > 2),
        debounce(300)
      );

      const fn = vi.fn();
      results.subscribe(fn);

      search.next('a');
      search.next('ab');
      search.next('abc');
      search.next('abcd');

      expect(fn).not.toHaveBeenCalled();

      vi.advanceTimersByTime(300);

      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith('abcd');
    });
  });

  describe('disposal chain', () => {
    it('should dispose all related resources', () => {
      const count = signal(0);
      const doubled = computed(() => count.get() * 2);

      const effectDispose = effect(() => {
        doubled.get();
      });

      expect(count.disposed).toBe(false);
      expect(doubled.disposed).toBe(false);

      count.dispose();

      expect(count.disposed).toBe(true);

      doubled.dispose();
      effectDispose.dispose();

      expect(doubled.disposed).toBe(true);
      expect(effectDispose.disposed).toBe(true);
    });
  });
});
