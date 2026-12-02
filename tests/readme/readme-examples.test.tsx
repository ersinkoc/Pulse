// @vitest-environment jsdom
/**
 * README examples, verbatim. Every ```typescript block of README.md is either
 * reproduced below (between `README` markers, imports omitted because they are
 * hoisted to the top of this file) and run, or is an API listing whose names
 * are checked. The drift guard at the bottom fails when the README changes
 * without this file.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import {
  signal,
  computed,
  effect,
  batch,
  stream,
  pipe,
  getDefaultPulse,
  resetDefaultKernel,
} from '../../src/index';
import * as operators from '../../src/plugins/optional/operators-plugin';
import { debounce, filter, map, switchMap } from '../../src/plugins/optional/operators-plugin';
import { useSignal, useComputed } from '../../src/plugins/optional/react-plugin';
import type { PulsePlugin } from '../../src/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// vitest runs from the package root
const readmePath = resolve(process.cwd(), 'README.md');
const thisFile = resolve(process.cwd(), 'tests/readme/readme-examples.test.tsx');

function captureLogs(): string[] {
  const logs: string[] = [];
  vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    logs.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
  });
  return logs;
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('README examples', () => {
  it('Quick Start: Signals', () => {
    const logs = captureLogs();
    // README:begin
    // Create a reactive signal
    const count = signal(0);

    // Create a computed value (auto-updates when dependencies change)
    const doubled = computed(() => count.get() * 2);

    // Create an effect (auto-runs when dependencies change)
    const dispose = effect(() => {
      console.log(`Count: ${count.get()}, Doubled: ${doubled.get()}`);
    });
    // Logs: "Count: 0, Doubled: 0"

    // Update the signal
    count.set(5);
    // Logs: "Count: 5, Doubled: 10"

    // Cleanup when done
    dispose();
    // README:end
    expect(logs).toEqual(['Count: 0, Doubled: 0', 'Count: 5, Doubled: 10']);
    count.set(6);
    expect(logs).toHaveLength(2);
  });

  it('Quick Start: Streams', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn((url: string) => Promise.resolve(`response for ${url}`));
    vi.stubGlobal('fetch', fetch);
    const logs = captureLogs();
    // README:begin
    // Create a stream
    const search$ = stream<string>();

    // Apply operators
    const results$ = pipe(
      search$,
      filter(q => q.length > 2),
      debounce(300),
      map(q => fetch(`/api/search?q=${q}`))
    );

    // Subscribe to results
    results$.subscribe(result => console.log(result));

    // Emit values
    search$.next('hel');
    search$.next('hello'); // Only this one passes through
    // README:end
    await vi.advanceTimersByTimeAsync(300);
    expect(fetch.mock.calls).toEqual([['/api/search?q=hello']]);
    expect(logs).toEqual(['{}']); // the fetch promise is logged
  });

  it('Reactive Counter', () => {
    document.body.innerHTML =
      '<span id="count"></span><span id="doubled"></span><span id="quadrupled"></span><button id="increment"></button>';
    // README:begin
    const count = signal(0);
    const doubled = computed(() => count.get() * 2);
    const quadrupled = computed(() => doubled.get() * 2);

    effect(() => {
      document.getElementById('count')!.textContent = String(count.get());
      document.getElementById('doubled')!.textContent = String(doubled.get());
      document.getElementById('quadrupled')!.textContent = String(quadrupled.get());
    });

    document.getElementById('increment')!.addEventListener('click', () => {
      count.update(n => n + 1);
    });
    // README:end
    document.getElementById('increment')!.click();
    document.getElementById('increment')!.click();
    expect(document.getElementById('count')!.textContent).toBe('2');
    expect(document.getElementById('doubled')!.textContent).toBe('4');
    expect(document.getElementById('quadrupled')!.textContent).toBe('8');
  });

  it('Batch Updates', () => {
    const logs = captureLogs();
    // README:begin
    const firstName = signal('John');
    const lastName = signal('Doe');
    const fullName = computed(() => `${firstName.get()} ${lastName.get()}`);

    effect(() => console.log(fullName.get()));
    // Logs: "John Doe"

    // Without batch: effect runs twice
    firstName.set('Jane');
    lastName.set('Smith');
    // Logs: "Jane Doe", then "Jane Smith"

    // With batch: effect runs once
    batch(() => {
      firstName.set('Bob');
      lastName.set('Johnson');
    });
    // Logs: "Bob Johnson" (only once!)
    // README:end
    expect(logs).toEqual(['John Doe', 'Jane Doe', 'Jane Smith', 'Bob Johnson']);
  });

  it('Search with Debounce', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => Promise.resolve({ json: () => Promise.resolve({ url }) }))
    );
    const rendered: unknown[] = [];
    const renderSearchResults = (results: unknown) => rendered.push(results);
    const input = document.createElement('input');
    // README:begin
    const search$ = stream<string>();

    const results$ = pipe(
      search$,
      filter(q => q.length >= 2),
      debounce(300),
      switchMap(async (q) => {
        const res = await fetch(`/api/search?q=${q}`);
        return res.json();
      })
    );

    results$.subscribe(results => {
      renderSearchResults(results);
    });

    // In your input handler
    input.addEventListener('input', (e) => {
      search$.next((e.target as HTMLInputElement).value);
    });
    // README:end
    input.value = 'p';
    input.dispatchEvent(new Event('input'));
    input.value = 'pulse';
    input.dispatchEvent(new Event('input'));
    await vi.advanceTimersByTimeAsync(300);
    expect(rendered).toEqual([{ url: '/api/search?q=pulse' }]);
  });

  it('React Integration', () => {
    // README:begin
    const count = signal(0);
    const doubled = computed(() => count.get() * 2);

    function Counter() {
      const value = useSignal(count);
      const dbl = useComputed(doubled);

      return (
        <div>
          <p>Count: {value}</p>
          <p>Doubled: {dbl}</p>
          <button onClick={() => count.update(n => n + 1)}>
            Increment
          </button>
        </div>
      );
    }
    // README:end
    const container = document.createElement('div');
    const root = createRoot(container);
    act(() => root.render(<Counter />));
    expect(container.textContent).toBe('Count: 0Doubled: 0Increment');
    act(() => container.querySelector('button')!.click());
    expect(container.textContent).toBe('Count: 1Doubled: 2Increment');
    act(() => root.unmount());
  });

  it('Plugin Architecture', () => {
    const logs = captureLogs();
    const myCustomPlugin: PulsePlugin = {
      name: 'readme-custom',
      version: '1.0.0',
      install() {},
    };
    // README:begin
    const pulse = getDefaultPulse();

    // Install plugins
    pulse.use(myCustomPlugin);

    // Listen to events
    pulse.on('signal:create', (data) => {
      console.log('Signal created:', data);
    });
    // README:end
    expect(pulse.listPlugins()).toContain('readme-custom');
    const answer = signal(42, { name: 'answer' });
    effect(() => undefined);
    expect(logs).toEqual([
      expect.stringMatching(/^Signal created: \{"type":"signal","name":"answer","timestamp":\d+\}$/),
      expect.stringMatching(/^Signal created: \{"type":"effect","name":"pulse-\d+","timestamp":\d+\}$/),
    ]);
    expect(answer.get()).toBe(42);
    pulse.unregister('readme-custom');
    resetDefaultKernel(); // drop the README's listener
  });

});

describe('README API listings', () => {
  it('lists signal and stream methods that exist', () => {
    const readme = readFileSync(readmePath, 'utf8');
    const listing = (marker: string) => {
      const start = readme.indexOf(marker);
      return readme.slice(start, readme.indexOf('```\n', start + marker.length));
    };
    const methods = (text: string, variable: string) =>
      [...text.matchAll(new RegExp(`^${variable.replace('$', '\\$')}\\.(\\w+)`, 'gm'))].map((m) => m[1] as string);

    const count = signal(0);
    for (const name of methods(listing('### Signal Methods'), 'count')) {
      expect(name in count, `count.${name}`).toBe(true);
    }
    const s = stream<number>();
    for (const name of methods(listing('### Stream Methods'), 's')) {
      expect(name in s, `s.${name}`).toBe(true);
    }
  });

  it('every name in the operators import exists in @oxog/pulse/operators', () => {
    const readme = readFileSync(readmePath, 'utf8');
    const block = /import \{([^}]*)\} from '@oxog\/pulse\/operators';\n```\n\nCombination/.exec(readme);
    expect(block).not.toBeNull();
    const names = (block?.[1] ?? '')
      .split('\n')
      .filter((line) => !line.trim().startsWith('//'))
      .join(',')
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean);
    expect(names.length).toBeGreaterThan(30);
    for (const name of names) {
      expect(typeof (operators as Record<string, unknown>)[name], name).toBe('function');
    }
  });
});

describe('README drift guard', () => {
  it('every runnable README example is reproduced verbatim in this file', () => {
    const readme = readFileSync(readmePath, 'utf8');
    const source = readFileSync(thisFile, 'utf8');
    const normalize = (text: string) => text.replace(/\s+/g, ' ').trim();
    const reproduced = [...source.matchAll(/\/\/ README:begin\n([\s\S]*?)\/\/ README:end/g)].map((m) =>
      normalize(m[1] as string)
    );
    const blocks = [...readme.matchAll(/```typescript\n([\s\S]*?)```/g)].map((m) => m[1] as string);
    let checked = 0;
    for (const block of blocks) {
      if (block.includes('count.peek();') || block.includes('s.toSignal(0);') || /^import \{\n/.test(block)) {
        continue; // API listings, checked above
      }
      const code = normalize(
        block
          .split('\n')
          .filter((line) => !line.startsWith('import '))
          .join('\n')
      );
      expect(reproduced, code.slice(0, 60)).toContain(code);
      checked++;
    }
    expect(checked).toBe(7);
  });
});
