import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { signal, computed, resetSignalState } from '../../../src/plugins/core/signal-plugin';
import { resetDependencyGraph } from '../../../src/core/dependency-graph';
import { resetScheduler } from '../../../src/core/scheduler';
import {
  enableDevTools,
  disableDevTools,
  isDevToolsEnabled,
  getDependencyGraphSnapshot,
  onSignalChange,
  notifySignalChange,
  getDevToolsOptions,
  DevToolsPlugin,
  resetDevToolsState,
} from '../../../src/plugins/core/devtools-plugin';
import { createPulse } from '../../../src/kernel';
import type { SignalChangeInfo } from '../../../src/types';

describe('devtools plugin', () => {
  beforeEach(() => {
    resetSignalState();
    resetDependencyGraph();
    resetScheduler();
    resetDevToolsState();
  });

  afterEach(() => {
    resetDevToolsState();
    vi.restoreAllMocks();
  });

  it('enables, disables and copies its options', () => {
    expect(isDevToolsEnabled()).toBe(false);
    enableDevTools({ trace: true, performance: true });
    expect(isDevToolsEnabled()).toBe(true);
    const options = getDevToolsOptions();
    expect(options).toEqual({ trace: true, performance: true });
    options.trace = false;
    expect(getDevToolsOptions().trace).toBe(true);
    disableDevTools();
    expect(isDevToolsEnabled()).toBe(false);
    expect(getDevToolsOptions()).toEqual({});
    enableDevTools();
    expect(getDevToolsOptions()).toEqual({});
  });

  // Regression: signal changes never reached onSignalChange callbacks.
  it('reports signal changes while tracing', () => {
    const seen: SignalChangeInfo[] = [];
    const off = onSignalChange((info) => seen.push(info));
    const count = signal(0, { name: 'count' });
    const unnamed = signal('a');

    count.set(1); // devtools disabled
    enableDevTools({ trace: false });
    count.set(2); // not tracing
    enableDevTools({ trace: true });
    count.set(3);
    count.set(3); // unchanged
    unnamed.set('b');
    off();
    count.set(4);

    expect(seen.map((i) => [i.name, i.oldValue, i.newValue])).toEqual([
      ['count', 2, 3],
      [expect.stringMatching(/^pulse-\d+$/), 'a', 'b'],
    ]);
    expect(typeof seen[0]?.timestamp).toBe('number');
  });

  it('isolates failing callbacks', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    enableDevTools({ trace: true });
    const good = vi.fn();
    onSignalChange(() => {
      throw new Error('boom');
    });
    onSignalChange(good);
    notifySignalChange({ name: 'x', oldValue: 1, newValue: 2, timestamp: 0 });
    expect(good).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalled();
  });

  it('forwards kernel signal:change events while enabled', async () => {
    const seen: string[] = [];
    onSignalChange((info) => seen.push(info.name));
    const kernel = createPulse();
    kernel.use(DevToolsPlugin);
    kernel.emit('signal:change', { name: 'off', oldValue: 0, newValue: 1, timestamp: 0 });
    enableDevTools({ trace: true });
    kernel.emit('signal:change', { name: 'on', oldValue: 0, newValue: 1, timestamp: 0 });
    expect(seen).toEqual(['on']);

    kernel.dispose();
    await DevToolsPlugin.onDestroy?.();
    expect(isDevToolsEnabled()).toBe(false);
  });

  it('removes its signal:change listener when unregistered', () => {
    type Listening = { hasListeners(event: string): boolean };
    const kernel = createPulse();
    const other = createPulse();
    other.use(DevToolsPlugin);
    for (let i = 0; i < 3; i++) {
      kernel.use(DevToolsPlugin);
      expect((kernel as unknown as Listening).hasListeners('signal:change')).toBe(true);
      kernel.unregister('devtools');
    }
    expect((kernel as unknown as Listening).hasListeners('signal:change')).toBe(false);
    expect((kernel as unknown as Listening).hasListeners('plugin:unregistered')).toBe(false);
    // Another kernel's installation keeps forwarding.
    expect((other as unknown as Listening).hasListeners('signal:change')).toBe(true);
    other.dispose();
  });

  it('snapshots the dependency graph', () => {
    const a = signal(1, { name: 'a' });
    const b = computed(() => a.get() * 2, { name: 'b' });
    b.get();
    const snapshot = getDependencyGraphSnapshot();
    expect(snapshot.nodes).toEqual(expect.arrayContaining(['a', 'b']));
    expect(snapshot.edges).toContainEqual(['a', 'b']);
  });
});
