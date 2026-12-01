import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { batch, BatchPlugin, resetBatchState } from '../../../src/plugins/core/batch-plugin';
import { signal } from '../../../src/plugins/core/signal-plugin';
import { resetScheduler } from '../../../src/core/scheduler';
import { PulseError } from '../../../src/errors';

describe('batch-plugin', () => {
  beforeEach(() => {
    resetScheduler();
    resetBatchState();
  });

  afterEach(() => {
    resetScheduler();
    resetBatchState();
  });

  describe('batch', () => {
    it('should batch multiple updates', () => {
      const a = signal(1);
      const b = signal(2);
      const _fn = vi.fn(() => {
        a.get();
        b.get();
      });

      batch(() => {
        a.set(10);
        b.set(20);
      });

      expect(a.get()).toBe(10);
      expect(b.get()).toBe(20);
    });

    it('should return the function result', () => {
      const result = batch(() => {
        return 'test result';
      });
      expect(result).toBe('test result');
    });

    it('should throw on nested batch', () => {
      expect(() => {
        batch(() => {
          batch(() => {});
        });
      }).toThrow(PulseError);
    });

    it('should propagate errors', () => {
      expect(() => {
        batch(() => {
          throw new Error('batch error');
        });
      }).toThrow('batch error');
    });
  });

  describe('BatchPlugin', () => {
    it('should have correct name and version', () => {
      expect(BatchPlugin.name).toBe('batch');
      expect(BatchPlugin.version).toBe('1.0.0');
    });

    it('should have install method', () => {
      expect(typeof BatchPlugin.install).toBe('function');
      BatchPlugin.install({} as Parameters<typeof BatchPlugin.install>[0]);
    });

    it('should have onDestroy method', () => {
      expect(typeof BatchPlugin.onDestroy).toBe('function');
      void BatchPlugin.onDestroy?.();
    });
  });

  describe('resetBatchState', () => {
    it('should be callable without error', () => {
      expect(() => resetBatchState()).not.toThrow();
    });
  });
});
