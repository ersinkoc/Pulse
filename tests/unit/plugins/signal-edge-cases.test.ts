import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  signal,
  computed,
  untracked,
  resetSignalState,
  setStreamImpl,
} from '../../../src/plugins/core/signal-plugin';
import { StreamImpl } from '../../../src/plugins/core/stream-plugin';
import { resetDependencyGraph } from '../../../src/core/dependency-graph';
import { resetScheduler } from '../../../src/core/scheduler';

describe('signal-plugin edge cases', () => {
  beforeEach(() => {
    setStreamImpl(StreamImpl);
    resetSignalState();
    resetDependencyGraph();
    resetScheduler();
  });

  afterEach(() => {
    setStreamImpl(StreamImpl);
    resetSignalState();
    resetDependencyGraph();
    resetScheduler();
  });

  describe('disposed signal', () => {
    it('rejects peek() and subscribe(), and a second dispose() is a no-op', () => {
      const s = signal(1, { name: 'count' });
      s.dispose();
      expect(() => s.peek()).toThrow();
      expect(() => s.subscribe(() => undefined)).toThrow();
      expect(() => s.dispose()).not.toThrow();
      expect(s.disposed).toBe(true);
    });
  });

  describe('disposed computed', () => {
    it('rejects peek()', () => {
      const c = computed(() => 1);
      c.dispose();
      expect(() => c.peek()).toThrow();
    });
  });

  describe('computed reads', () => {
    it('reads outside of tracking and peeks a clean value without recomputing', () => {
      const fn = vi.fn(() => 2);
      const c = computed(fn);
      expect(untracked(() => c.get())).toBe(2);
      expect(c.peek()).toBe(2);
      expect(fn).toHaveBeenCalledTimes(1);
    });
  });

  describe('toStream', () => {
    it('stops forwarding computed changes once the stream is disposed', () => {
      const s = signal(1);
      const c = computed(() => s.get() * 10);
      const out = c.toStream();
      const next = vi.fn();
      out.subscribe(next);
      out.dispose();
      s.set(2);
      expect(next).not.toHaveBeenCalledWith(20);
    });

    it('requires a stream implementation', () => {
      setStreamImpl(null as unknown as typeof StreamImpl);
      expect(() => signal(1).toStream()).toThrow('Stream implementation not set');
      expect(() => computed(() => 1).toStream()).toThrow('Stream implementation not set');
    });
  });
});
