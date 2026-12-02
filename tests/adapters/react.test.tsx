// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { StrictMode, createElement, act } from 'react';
import { createRoot } from 'react-dom/client';
import { signal, computed, stream } from '../../src/index';
import {
  useSignal,
  useComputed,
  useStream,
  useLocalSignal,
  ReactPlugin,
} from '../../src/plugins/optional/react-plugin';
import type { Signal } from '../../src/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function render(element: ReturnType<typeof createElement>) {
  const container = document.createElement('div');
  const root = createRoot(container);
  act(() => root.render(element));
  return { container, unmount: () => act(() => root.unmount()) };
}

describe('React adapter', () => {
  it('re-renders when a signal changes', () => {
    const count = signal(1);
    const View = () => createElement('span', null, String(useSignal(count)));
    const { container, unmount } = render(createElement(View));
    expect(container.textContent).toBe('1');

    act(() => count.set(2));
    expect(container.textContent).toBe('2');
    unmount();
  });

  it('re-renders when a computed changes', () => {
    const count = signal(2);
    const double = computed(() => count.get() * 2);
    const View = () => createElement('span', null, String(useComputed(double)));
    const { container, unmount } = render(createElement(View));
    expect(container.textContent).toBe('4');

    act(() => count.set(5));
    expect(container.textContent).toBe('10');
    unmount();
  });

  it('shows the latest stream value', () => {
    const events = stream<string>();
    const View = () => createElement('span', null, useStream(events, 'none'));
    const { container, unmount } = render(createElement(View));
    expect(container.textContent).toBe('none');

    act(() => events.next('hello'));
    expect(container.textContent).toBe('hello');
    unmount();
  });

  it('disposes local signals on unmount and survives StrictMode remounts', async () => {
    let owned: Signal<number> | undefined;
    const View = () => {
      owned = useLocalSignal(() => signal(7));
      return createElement('span', null, String(useSignal(owned)));
    };
    const { container, unmount } = render(createElement(StrictMode, null, createElement(View)));
    expect(container.textContent).toBe('7');
    expect(owned?.disposed).toBe(false);

    const seen = owned!;
    act(() => seen.set(8));
    expect(container.textContent).toBe('8');

    unmount();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(seen.disposed).toBe(true);
  });

  it('exposes a no-op plugin', () => {
    expect(() => ReactPlugin.install({} as never)).not.toThrow();
  });
});
