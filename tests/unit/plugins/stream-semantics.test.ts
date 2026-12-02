import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  signal,
  computed,
  resetSignalState,
  setStreamImpl,
} from '../../../src/plugins/core/signal-plugin';
import { stream, pipe, StreamImpl } from '../../../src/plugins/core/stream-plugin';
import { resetDependencyGraph } from '../../../src/core/dependency-graph';
import { resetScheduler } from '../../../src/core/scheduler';
import { map, retry } from '../../../src/plugins/optional/operators-plugin';
import type { Stream } from '../../../src/types';

const observerCount = (s: Stream<unknown>): number =>
  (s as unknown as { observers: Set<unknown> }).observers.size;

describe('signal.toStream()', () => {
  beforeEach(() => {
    setStreamImpl(StreamImpl);
    resetSignalState();
    resetDependencyGraph();
    resetScheduler();
  });

  it('delivers the current value to every new subscriber, then changes', () => {
    const count = signal(1);
    const count$ = count.toStream();
    const first: number[] = [];
    const second: number[] = [];
    count$.subscribe((v) => first.push(v));
    count.set(2);
    count$.subscribe((v) => second.push(v));
    count.set(3);
    expect(first).toEqual([1, 2, 3]);
    expect(second).toEqual([2, 3]);
  });

  it('works for computed values without duplicating the first value', () => {
    const count = signal(1);
    const doubled = computed(() => count.get() * 2);
    const values: number[] = [];
    doubled.toStream().subscribe((v) => values.push(v));
    count.set(2);
    expect(values).toEqual([2, 4]);
  });

  it('subscribes to the signal only while the stream has subscribers', () => {
    const count = signal(1);
    const subscribers = () => (count as unknown as { subscribers: Set<unknown> }).subscribers.size;
    const count$ = count.toStream();
    expect(subscribers()).toBe(0);
    const unsubscribe = count$.subscribe(() => undefined);
    expect(subscribers()).toBe(1);
    unsubscribe();
    expect(subscribers()).toBe(0);
  });

  it('emits nothing for a disposed signal', () => {
    const count = signal(1);
    const count$ = count.toStream();
    count.dispose();
    const values: number[] = [];
    count$.subscribe((v) => values.push(v));
    expect(values).toEqual([]);
  });
});

describe('retry()', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts at most one failure per attempt', () => {
    const source = stream<number>();
    let attempts = 0;
    const subscribe = source.subscribe.bind(source);
    source.subscribe = (observer) => {
      attempts++;
      return subscribe(observer);
    };
    const errors: string[] = [];
    pipe(source, retry(2)).subscribe({ error: (e) => errors.push(e.message) });

    source.error(new Error('e1'));
    source.error(new Error('e2')); // same attempt: ignored
    expect(attempts).toBe(1);
    vi.runOnlyPendingTimers(); // attempt 2 gets the stored error
    expect(errors).toEqual([]);
    vi.runOnlyPendingTimers(); // attempt 3 gets it too: retries used up
    expect(attempts).toBe(3);
    expect(errors).toEqual(['e2']);
    expect(observerCount(source)).toBe(0);
    vi.runAllTimers();
    expect(attempts).toBe(3);
  });

  it('retries a fresh run of an operator chain', () => {
    const source = stream<number>();
    let failures = 1;
    const flaky = pipe<number, number>(
      source,
      map((x: number) => {
        if (failures-- > 0) throw new Error('flaky');
        return x;
      })
    );
    const values: number[] = [];
    const errors: string[] = [];
    pipe<number, number>(flaky, retry(1)).subscribe({
      next: (v) => values.push(v),
      error: (e) => errors.push(e.message),
    });
    source.next(1);
    vi.runOnlyPendingTimers();
    source.next(2);
    expect(values).toEqual([2]);
    expect(errors).toEqual([]);
  });

  it('cancels a pending retry on unsubscribe', () => {
    const source = stream<number>();
    const unsubscribe = pipe(source, retry(3)).subscribe(() => undefined);
    source.error(new Error('e'));
    unsubscribe();
    expect(vi.getTimerCount()).toBe(0);
    expect(observerCount(source)).toBe(0);
  });
});
