import { describe, it, expect, beforeEach } from 'vitest';
import { signal, resetSignalState } from '../../../src/plugins/core/signal-plugin';
import { resetDependencyGraph } from '../../../src/core/dependency-graph';
import { resetScheduler } from '../../../src/core/scheduler';
import {
  withHistory,
  signalWithHistory,
  HistoryPlugin,
} from '../../../src/plugins/optional/history-plugin';

describe('history plugin', () => {
  beforeEach(() => {
    resetSignalState();
    resetDependencyGraph();
    resetScheduler();
  });

  it('undoes and redoes changes', () => {
    const s = signal('a');
    const h = withHistory(s);
    expect(h.canUndo()).toBe(false);
    s.set('b');
    s.set('c');
    expect(h.entries()).toEqual(['a', 'b', 'c']);
    expect(h.getIndex()).toBe(2);

    h.undo();
    expect(s.get()).toBe('b');
    h.undo();
    expect(s.get()).toBe('a');
    h.undo(); // nothing left
    expect(s.get()).toBe('a');
    expect(h.canUndo()).toBe(false);
    expect(h.canRedo()).toBe(true);

    h.redo();
    h.redo();
    h.redo(); // nothing left
    expect(s.get()).toBe('c');
    expect(h.canRedo()).toBe(false);
  });

  it('drops the redo branch on a new change', () => {
    const s = signal(1);
    const h = withHistory(s);
    s.set(2);
    s.set(3);
    h.undo();
    h.undo();
    s.set(10);
    expect(h.entries()).toEqual([1, 10]);
    expect(h.canRedo()).toBe(false);
  });

  it('does not record a value equal to the current entry', () => {
    const s = signal({ id: 1 }, { equals: () => false });
    const h = withHistory(s, {
      equals: (a, b) => (a as { id: number }).id === (b as { id: number }).id,
    });
    s.set({ id: 1 });
    expect(h.entries()).toHaveLength(1);
    s.set({ id: 2 });
    expect(h.entries()).toHaveLength(2);
  });

  it('keeps at most maxSize entries', () => {
    const s = signal(0);
    const h = withHistory(s, { maxSize: 3 });
    for (let i = 1; i <= 5; i++) s.set(i);
    expect(h.entries()).toEqual([3, 4, 5]);
    expect(h.getIndex()).toBe(2);
    h.undo();
    expect(s.get()).toBe(4);
  });

  it('clear() keeps only the current value', () => {
    const s = signal(1);
    const h = withHistory(s);
    s.set(2);
    h.clear();
    expect(h.entries()).toEqual([2]);
    expect(h.canUndo()).toBe(false);
  });

  // Regression: after dispose(), undo() set the signal to undefined.
  it('dispose() stops recording and leaves nothing to undo', () => {
    const s = signal('a');
    const h = withHistory(s);
    s.set('b');
    s.set('c');
    h.dispose();
    expect(h.canUndo()).toBe(false);
    expect(h.canRedo()).toBe(false);
    h.undo();
    h.redo();
    expect(s.get()).toBe('c');
    s.set('d');
    expect(h.entries()).toEqual([]);
  });

  it('signalWithHistory attaches the controller and disposes it with the signal', () => {
    const s = signalWithHistory(0);
    s.set(1);
    s.history.undo();
    expect(s.get()).toBe(0);
    s.dispose();
    expect(s.disposed).toBe(true);
    expect(s.history.entries()).toEqual([]);
  });

  it('exposes a plugin descriptor', () => {
    expect(HistoryPlugin.name).toBe('history');
    expect(HistoryPlugin.dependencies).toEqual(['signal']);
    expect(() => HistoryPlugin.install({} as never)).not.toThrow();
    expect(() => HistoryPlugin.onDestroy?.()).not.toThrow();
  });
});
