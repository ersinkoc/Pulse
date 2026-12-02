import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createPulse } from '../../../src/kernel';
import { signal, computed, effect, SignalPlugin } from '../../../src/plugins/core/signal-plugin';
import { stream, StreamPlugin } from '../../../src/plugins/core/stream-plugin';
import {
  DevToolsPlugin,
  enableDevTools,
  onSignalChange,
  resetDevToolsState,
} from '../../../src/plugins/core/devtools-plugin';
import {
  addEventSink,
  hasEventListeners,
  emitEvent,
  resetEventSinks,
} from '../../../src/core/events';
import type {
  NodeLifecycleEvent,
  PulseKernel,
  SignalChangeInfo,
  StreamLifecycleEvent,
} from '../../../src/types';

describe('lifecycle events', () => {
  let kernel: PulseKernel;

  beforeEach(() => {
    resetEventSinks();
    kernel = createPulse();
    kernel.use(SignalPlugin);
    kernel.use(StreamPlugin);
  });

  afterEach(() => {
    kernel.dispose();
    resetEventSinks();
    resetDevToolsState();
    vi.restoreAllMocks();
  });

  it('reports creation and disposal of signals, computeds and effects', () => {
    const created: NodeLifecycleEvent[] = [];
    const disposed: NodeLifecycleEvent[] = [];
    kernel.on('signal:create', (e) => created.push(e as NodeLifecycleEvent));
    kernel.on('signal:dispose', (e) => disposed.push(e as NodeLifecycleEvent));

    const s = signal(1, { name: 'count' });
    const c = computed(() => s.get() * 2, { name: 'double' });
    const e = effect(() => {
      c.get();
    });
    e();
    c.dispose();
    s.dispose();
    s.dispose(); // already disposed: no second event

    expect(created.map((x) => [x.type, x.name])).toEqual([
      ['signal', 'count'],
      ['computed', 'double'],
      ['effect', expect.stringMatching(/^pulse-\d+$/)],
    ]);
    expect(disposed.map((x) => x.type)).toEqual(['effect', 'computed', 'signal']);
    expect(typeof created[0]?.id).toBe('symbol');
    expect(typeof created[0]?.timestamp).toBe('number');
  });

  it('reports signal changes and stream lifecycle', () => {
    const changes: SignalChangeInfo[] = [];
    const streams: Array<[string, StreamLifecycleEvent]> = [];
    kernel.on('signal:change', (e) => changes.push(e as SignalChangeInfo));
    kernel.on('stream:create', (e) => streams.push(['create', e as StreamLifecycleEvent]));
    kernel.on('stream:complete', (e) => streams.push(['complete', e as StreamLifecycleEvent]));

    const s = signal('a');
    s.set('a'); // unchanged
    s.set('b');
    const st = stream<number>();
    st.complete();
    st.complete();

    expect(changes.map((c) => [c.oldValue, c.newValue])).toEqual([['a', 'b']]);
    expect(
      streams.map(([kind, e]) => [kind, e.id === (st as unknown as { id: symbol }).id])
    ).toEqual([
      ['create', true],
      ['complete', true],
    ]);
  });

  it('reaches wildcard listeners', () => {
    const all: string[] = [];
    const signals: string[] = [];
    kernel.on('*' as never, (event: unknown) => all.push(String(event)));
    kernel.on('signal:*' as never, (event: unknown) => signals.push(String(event)));
    signal(1);
    stream<number>();
    expect(all).toEqual(['signal:create', 'stream:create']);
    expect(signals).toEqual(['signal:create']);
  });

  it('stops after the plugin is unregistered or the kernel disposed', () => {
    const events: string[] = [];
    kernel.on('signal:create', () => events.push('signal'));
    kernel.on('stream:create', () => events.push('stream'));
    kernel.unregister('signal');
    signal(1);
    stream<number>();
    expect(events).toEqual(['stream']);
    kernel.dispose();
    stream<number>();
    expect(events).toEqual(['stream']);
  });

  it('delivers events to every kernel that installed the plugin', () => {
    const other = createPulse();
    other.use(SignalPlugin);
    const seen: string[] = [];
    kernel.on('signal:create', () => seen.push('first'));
    other.on('signal:create', () => seen.push('second'));
    signal(1);
    expect(seen).toEqual(['first', 'second']);
    other.dispose();
  });

  it('builds payloads only for listeners and survives listener errors', () => {
    expect(hasEventListeners(SignalPlugin, 'signal:create')).toBe(false);
    const payload = vi.fn(() => ({}));
    emitEvent(SignalPlugin, 'signal:create', payload);
    expect(payload).not.toHaveBeenCalled();

    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    kernel.on('signal:create', () => {
      throw new Error('listener failed');
    });
    expect(hasEventListeners(SignalPlugin, 'signal:create')).toBe(true);
    expect(() => signal(1)).not.toThrow();
    expect(error).toHaveBeenCalled();
  });

  it('ignores sinks that are not usable kernels and duplicate registrations', () => {
    addEventSink({ emit: vi.fn() } as unknown as PulseKernel, SignalPlugin);
    addEventSink(kernel, SignalPlugin);
    const events: string[] = [];
    kernel.on('signal:create', () => events.push('create'));
    signal(1);
    expect(events).toEqual(['create']);
  });

  it('treats a kernel without hasListeners as listening', () => {
    const emit = vi.fn();
    const custom = {
      emit,
      getPlugin: (name: string) => (name === 'signal' ? SignalPlugin : undefined),
    } as unknown as PulseKernel;
    addEventSink(custom, SignalPlugin);
    signal(1);
    expect(emit).toHaveBeenCalledWith('signal:create', expect.objectContaining({ type: 'signal' }));
  });

  it('notifies DevTools once per change when it also listens to the kernel', () => {
    kernel.use(DevToolsPlugin);
    enableDevTools({ trace: true });
    const seen: SignalChangeInfo[] = [];
    onSignalChange((info) => seen.push(info));
    signal(1).set(2);
    expect(seen).toHaveLength(1);
    kernel.emit('signal:change', { name: 'manual', oldValue: 0, newValue: 1, timestamp: 0 });
    kernel.emit('signal:change', undefined);
    expect(seen.map((i) => i?.name)).toEqual([
      expect.stringMatching(/^pulse-\d+$/),
      'manual',
      undefined,
    ]);
  });
});
