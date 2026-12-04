import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  createPulse,
  getDefaultPulse,
  resetDefaultKernel,
  use,
  unregister,
  listPlugins,
  getPlugin,
} from '../../src/kernel';
import type { PulsePlugin, PulseKernel } from '../../src/types';

describe('kernel', () => {
  beforeEach(() => {
    resetDefaultKernel();
  });

  afterEach(() => {
    resetDefaultKernel();
  });

  describe('createPulse', () => {
    it('should create a new kernel instance', () => {
      const kernel = createPulse();
      expect(kernel).toBeDefined();
      expect(kernel.plugins).toBeInstanceOf(Map);
    });

    it('should accept custom context', () => {
      const context = { appName: 'test' };
      const kernel = createPulse(context);
      expect(kernel.context).toBe(context);
    });
  });

  describe('getDefaultPulse', () => {
    it('should return singleton instance', () => {
      const kernel1 = getDefaultPulse();
      const kernel2 = getDefaultPulse();
      expect(kernel1).toBe(kernel2);
    });
  });

  describe('plugin management', () => {
    let kernel: PulseKernel;

    beforeEach(() => {
      kernel = createPulse();
    });

    const createPlugin = (name: string, version = '1.0.0'): PulsePlugin => ({
      name,
      version,
      install: vi.fn(),
    });

    it('should register a plugin', () => {
      const plugin = createPlugin('test-plugin');
      kernel.use(plugin);

      expect(kernel.plugins.has('test-plugin')).toBe(true);
      expect(kernel.listPlugins()).toContain('test-plugin');
    });

    it('should call install when registering', () => {
      const install = vi.fn();
      const plugin: PulsePlugin = {
        name: 'test',
        version: '1.0.0',
        install,
      };

      kernel.use(plugin);
      expect(install).toHaveBeenCalledWith(kernel);
    });

    it('should handle install error with onError', () => {
      const onError = vi.fn();
      const plugin: PulsePlugin = {
        name: 'test',
        version: '1.0.0',
        install: () => {
          throw new Error('install error');
        },
        onError,
      };

      expect(() => kernel.use(plugin)).toThrow('install error');
      expect(onError).toHaveBeenCalled();
    });

    it('should emit plugin:error on install error', () => {
      const errorHandler = vi.fn();
      const plugin: PulsePlugin = {
        name: 'test',
        version: '1.0.0',
        install: () => {
          throw new Error('install error');
        },
      };

      kernel.on('plugin:error', errorHandler);
      expect(() => kernel.use(plugin)).toThrow('install error');
      expect(errorHandler).toHaveBeenCalled();
    });

    it('should not register same plugin twice', () => {
      const plugin = createPlugin('test');
      kernel.use(plugin);
      kernel.use(plugin);

      expect(kernel.plugins.size).toBe(1);
    });

    it('should unregister a plugin', () => {
      const plugin = createPlugin('test');
      kernel.use(plugin);

      const result = kernel.unregister('test');

      expect(result).toBe(true);
      expect(kernel.plugins.has('test')).toBe(false);
    });

    it('should return false when unregistering non-existent plugin', () => {
      const result = kernel.unregister('non-existent');
      expect(result).toBe(false);
    });

    it('should call onDestroy when unregistering', () => {
      const onDestroy = vi.fn();
      const plugin: PulsePlugin = {
        name: 'test',
        version: '1.0.0',
        install: () => {},
        onDestroy,
      };

      kernel.use(plugin);
      kernel.unregister('test');

      expect(onDestroy).toHaveBeenCalled();
    });

    it('should handle onDestroy error with onError callback', () => {
      const onError = vi.fn();
      const plugin: PulsePlugin = {
        name: 'test',
        version: '1.0.0',
        install: () => {},
        onDestroy: () => {
          throw new Error('destroy error');
        },
        onError,
      };

      kernel.use(plugin);
      kernel.unregister('test');

      expect(onError).toHaveBeenCalled();
    });

    it('should emit plugin:error when onDestroy throws', () => {
      const errorHandler = vi.fn();
      const plugin: PulsePlugin = {
        name: 'test',
        version: '1.0.0',
        install: () => {},
        onDestroy: () => {
          throw new Error('destroy error');
        },
      };

      kernel.on('plugin:error', errorHandler);
      kernel.use(plugin);
      kernel.unregister('test');

      expect(errorHandler).toHaveBeenCalled();
    });

    it('should not unregister plugin that another depends on', () => {
      kernel.use({ name: 'base', version: '1.0.0', install: () => {} });
      kernel.use({
        name: 'dependent',
        version: '1.0.0',
        dependencies: ['base'],
        install: () => {},
      });

      expect(() => kernel.unregister('base')).toThrow('depends on it');
    });

    it('should get plugin by name', () => {
      const plugin = createPlugin('test');
      kernel.use(plugin);

      const retrieved = kernel.getPlugin('test');
      expect(retrieved).toBe(plugin);
    });

    it('should return undefined for non-existent plugin', () => {
      const retrieved = kernel.getPlugin('non-existent');
      expect(retrieved).toBeUndefined();
    });

    it('should list all plugins', () => {
      kernel.use(createPlugin('plugin-a'));
      kernel.use(createPlugin('plugin-b'));

      const plugins = kernel.listPlugins();
      expect(plugins).toContain('plugin-a');
      expect(plugins).toContain('plugin-b');
    });
  });

  describe('plugin dependencies', () => {
    let kernel: PulseKernel;

    beforeEach(() => {
      kernel = createPulse();
    });

    it('should throw when dependency is missing', () => {
      const plugin: PulsePlugin = {
        name: 'dependent',
        version: '1.0.0',
        dependencies: ['missing'],
        install: () => {},
      };

      expect(() => kernel.use(plugin)).toThrow('requires');
    });

    it('should allow plugin with satisfied dependencies', () => {
      kernel.use({ name: 'base', version: '1.0.0', install: () => {} });

      const dependent: PulsePlugin = {
        name: 'dependent',
        version: '1.0.0',
        dependencies: ['base'],
        install: () => {},
      };

      expect(() => kernel.use(dependent)).not.toThrow();
    });
  });

  describe('events', () => {
    let kernel: PulseKernel;

    beforeEach(() => {
      kernel = createPulse();
    });

    it('should emit and receive events', () => {
      const handler = vi.fn();
      kernel.on('plugin:installed', handler);

      kernel.emit('plugin:installed', { name: 'test' });

      expect(handler).toHaveBeenCalledWith({ name: 'test' });
    });

    it('should return unsubscribe function', () => {
      const handler = vi.fn();
      const unsubscribe = kernel.on('plugin:installed', handler);

      unsubscribe();
      kernel.emit('plugin:installed', { name: 'test' });

      expect(handler).not.toHaveBeenCalled();
    });

    it('should handle multiple handlers for same event', () => {
      const handler1 = vi.fn();
      const handler2 = vi.fn();

      kernel.on('plugin:installed', handler1);
      kernel.on('plugin:installed', handler2);

      kernel.emit('plugin:installed', { name: 'test' });

      expect(handler1).toHaveBeenCalled();
      expect(handler2).toHaveBeenCalled();
    });
  });

  describe('dispose', () => {
    it('should dispose all plugins', () => {
      const kernel = createPulse();
      const onDestroy = vi.fn();

      kernel.use({
        name: 'test',
        version: '1.0.0',
        install: () => {},
        onDestroy,
      });

      kernel.dispose();

      expect(onDestroy).toHaveBeenCalled();
      expect(kernel.plugins.size).toBe(0);
    });

    it('should handle errors during dispose', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const kernel = createPulse();

      kernel.use({
        name: 'test',
        version: '1.0.0',
        install: () => {},
        onDestroy: () => {
          throw new Error('dispose error');
        },
      });

      kernel.dispose();

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe('convenience functions', () => {
    it('use should register on default kernel', () => {
      const plugin: PulsePlugin = {
        name: 'test',
        version: '1.0.0',
        install: () => {},
      };

      use(plugin);

      expect(listPlugins()).toContain('test');
    });

    it('unregister should work on default kernel', () => {
      const plugin: PulsePlugin = {
        name: 'test',
        version: '1.0.0',
        install: () => {},
      };

      use(plugin);
      const result = unregister('test');

      expect(result).toBe(true);
      expect(listPlugins()).not.toContain('test');
    });

    it('getPlugin should work on default kernel', () => {
      const plugin: PulsePlugin = {
        name: 'test',
        version: '1.0.0',
        install: () => {},
      };

      use(plugin);
      const retrieved = getPlugin('test');

      expect(retrieved).toBe(plugin);
    });
  });
});

describe('async onDestroy failures', () => {
  it('routes a rejecting async onDestroy to onError, plugin:error and console.error', async () => {
    const unhandled: unknown[] = [];
    const probe = (reason: unknown): void => {
      unhandled.push(reason);
    };
    process.on('unhandledRejection', probe);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const failure = new Error('destroy failed');
      const onError = vi.fn();
      const events: unknown[] = [];
      const kernel = createPulse();
      kernel.on('plugin:error', (payload) => events.push(payload));
      kernel.use({
        name: 'async-destroy',
        version: '1.0.0',
        install: () => {},
        onDestroy: () => Promise.reject(failure),
        onError,
      });
      kernel.unregister('async-destroy');

      const disposed = createPulse();
      disposed.use({
        name: 'async-dispose',
        version: '1.0.0',
        install: () => {},
        onDestroy: () => Promise.reject(failure),
      });
      disposed.dispose();

      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(onError).toHaveBeenCalledWith(failure);
      expect(events).toEqual([{ name: 'async-destroy', error: failure }]);
      expect(consoleError).toHaveBeenCalledWith("Error disposing plugin 'async-dispose':", failure);
      expect(unhandled).toEqual([]);
    } finally {
      consoleError.mockRestore();
      process.off('unhandledRejection', probe);
    }
  });
});

describe('Kernel: a throwing plugin onError (F24)', () => {
  it('does not stop unregister() and is printed', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const kernel = createPulse();
    const events: string[] = [];
    kernel.on('plugin:error', () => events.push('plugin:error'));
    kernel.use({
      name: 'p',
      version: '1.0.0',
      install() {},
      onDestroy() {
        throw new Error('destroy failed');
      },
      onError() {
        throw new Error('onError failed');
      },
    });

    expect(kernel.unregister('p')).toBe(true);

    expect(kernel.listPlugins()).toEqual([]);
    expect(events).toEqual(['plugin:error']);
    expect((error.mock.calls[0]?.[1] as Error).message).toBe('onError failed');
    error.mockRestore();
  });

  it('does not escape as an unhandled rejection for an async onDestroy', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    const kernel = createPulse();
    kernel.use({
      name: 'p',
      version: '1.0.0',
      install() {},
      onDestroy: () => Promise.reject(new Error('destroy failed')),
      onError() {
        throw new Error('onError failed');
      },
    });

    kernel.unregister('p');
    await new Promise((resolve) => setTimeout(resolve, 0));
    process.off('unhandledRejection', unhandled);

    expect(unhandled).not.toHaveBeenCalled();
    expect((error.mock.calls[0]?.[1] as Error).message).toBe('onError failed');
    error.mockRestore();
  });

  it('keeps the install error when onError throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const kernel = createPulse();
    expect(() =>
      kernel.use({
        name: 'p',
        version: '1.0.0',
        install() {
          throw new Error('install failed');
        },
        onError() {
          throw new Error('onError failed');
        },
      })
    ).toThrow('install failed');
    error.mockRestore();
  });
});
