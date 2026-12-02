import { describe, it, expect, beforeEach } from 'vitest';
import { signal, effect, resetSignalState } from '../../../src/plugins/core/signal-plugin';
import { resetDependencyGraph } from '../../../src/core/dependency-graph';
import { resetScheduler } from '../../../src/core/scheduler';
import type { Effect } from '../../../src/types';

// Regression: README's `const dispose = effect(...); dispose()` threw
// "dispose is not a function" before the effect handle became callable.
describe('effect handle', () => {
  beforeEach(() => {
    resetSignalState();
    resetDependencyGraph();
    resetScheduler();
  });

  it('is callable and disposes the effect like dispose()', () => {
    const count = signal(0);
    const log: string[] = [];
    const dispose: Effect = effect(() => {
      log.push(`run ${count.get()}`);
      return () => log.push('cleanup');
    });

    count.set(1);
    dispose();
    count.set(2);
    expect(log).toEqual(['run 0', 'cleanup', 'run 1', 'cleanup']);
    expect(dispose.disposed).toBe(true);
    // disposing again is a no-op
    dispose();
    dispose.dispose();
    expect(log).toHaveLength(4);
  });

  it('keeps dispose(), disposed and the node members', () => {
    const s = signal(1);
    const runs: number[] = [];
    const handle = effect(() => {
      runs.push(s.get());
    });
    const node = handle as unknown as { id: symbol; fn: () => void; cleanup: (() => void) | null };

    expect(typeof handle).toBe('function');
    expect(typeof node.id).toBe('symbol');
    expect(typeof node.fn).toBe('function');
    expect(node.cleanup).toBeNull();
    node.cleanup = () => runs.push(-1);
    expect(typeof node.cleanup).toBe('function');
    const originalFn = node.fn;
    node.fn = () => {
      runs.push(100);
      originalFn();
    };
    expect(handle.disposed).toBe(false);
    s.set(2);
    expect(runs).toEqual([1, -1, 100, 2]);
    handle.dispose();
    expect(handle.disposed).toBe(true);
    s.set(3);
    expect(runs).toEqual([1, -1, 100, 2]);
  });
});
