// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { signal, resetSignalState } from '../../../src/plugins/core/signal-plugin';
import { resetDependencyGraph } from '../../../src/core/dependency-graph';
import { resetScheduler } from '../../../src/core/scheduler';
import {
  persist,
  persistedSignal,
  clearPersisted,
  getPersisted,
  PersistPlugin,
} from '../../../src/plugins/optional/persist-plugin';

// Node 25+ ships its own Web Storage globals. They shadow jsdom's (and read as
// undefined without --localstorage-file), so give the tests jsdom's storages.
const dom = (globalThis as { jsdom?: { window: Record<string, unknown> } }).jsdom?.window;
for (const name of ['localStorage', 'sessionStorage'] as const) {
  if (dom && globalThis[name] !== dom[name]) {
    Object.defineProperty(globalThis, name, {
      value: dom[name],
      configurable: true,
      writable: true,
    });
  }
}

describe('persist plugin', () => {
  beforeEach(() => {
    resetSignalState();
    resetDependencyGraph();
    resetScheduler();
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('restores a stored value and writes every change', () => {
    localStorage.setItem('count', '41');
    const count = persistedSignal(0, { key: 'count' });
    expect(count.get()).toBe(41);
    count.set(42);
    expect(localStorage.getItem('count')).toBe('42');
    expect(getPersisted<number>('count')).toBe(42);
  });

  it('keeps the initial value when nothing is stored', () => {
    const name = persistedSignal('anon', { key: 'name' });
    expect(name.get()).toBe('anon');
    expect(getPersisted('name')).toBeUndefined();
  });

  it('uses sessionStorage and custom serializers', () => {
    const s = signal(new Date(0));
    const stop = persist(s, {
      key: 'when',
      storage: 'session',
      serialize: (v) => String((v as Date).getTime()),
      deserialize: (v) => new Date(Number(v)),
    });
    s.set(new Date(5));
    expect(sessionStorage.getItem('when')).toBe('5');
    expect(localStorage.getItem('when')).toBeNull();
    expect(getPersisted<Date>('when', 'session', (v) => new Date(Number(v)))?.getTime()).toBe(5);

    // stop() ends persistence
    stop();
    s.set(new Date(9));
    expect(sessionStorage.getItem('when')).toBe('5');

    clearPersisted('when', 'session');
    expect(sessionStorage.getItem('when')).toBeNull();
  });

  it('ignores a stored value that cannot be deserialized', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    localStorage.setItem('broken', '{not json');
    const s = persistedSignal(7, { key: 'broken' });
    expect(s.get()).toBe(7);
    expect(warn).toHaveBeenCalledWith('Failed to deserialize stored value for key: broken');
    expect(getPersisted('broken')).toBeUndefined();
  });

  it('logs and survives a failing write', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const s = persistedSignal(1, { key: 'full' });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    s.set(2);
    expect(s.get()).toBe(2);
    expect(error).toHaveBeenCalled();
  });

  it('clearPersisted removes from localStorage by default', () => {
    localStorage.setItem('x', '1');
    clearPersisted('x');
    expect(localStorage.getItem('x')).toBeNull();
  });

  // Regression: accessing localStorage throws a SecurityError when storage is
  // blocked; persist() used to throw instead of keeping the value in memory.
  it('keeps working in memory when storage access is denied', () => {
    const descriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('The operation is insecure.', 'SecurityError');
      },
    });
    try {
      const s = persistedSignal(5, { key: 'blocked' });
      s.set(6);
      expect(s.get()).toBe(6);
      expect(getPersisted('blocked')).toBeUndefined();
      expect(() => clearPersisted('blocked')).not.toThrow();
    } finally {
      Object.defineProperty(window, 'localStorage', descriptor as PropertyDescriptor);
    }
  });

  it('is a no-op outside the browser', () => {
    vi.stubGlobal('window', undefined);
    try {
      const s = persistedSignal(1, { key: 'node' });
      s.set(2);
      expect(s.get()).toBe(2);
      expect(getPersisted('node')).toBeUndefined();
      expect(() => clearPersisted('node')).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
    expect(localStorage.getItem('node')).toBeNull();
  });

  it('exposes a plugin descriptor', () => {
    expect(PersistPlugin.name).toBe('persist');
    expect(PersistPlugin.dependencies).toEqual(['signal']);
    expect(() => PersistPlugin.install({} as never)).not.toThrow();
    expect(() => PersistPlugin.onDestroy?.()).not.toThrow();
  });
});
