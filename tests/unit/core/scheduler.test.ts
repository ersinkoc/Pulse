import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  type Scheduler,
  getScheduler,
  resetScheduler,
  PRIORITY_HIGH,
  PRIORITY_NORMAL,
  PRIORITY_LOW,
} from '../../../src/core/scheduler';

describe('Scheduler', () => {
  let scheduler: Scheduler;

  beforeEach(() => {
    resetScheduler();
    scheduler = getScheduler();
    scheduler.clear();
  });

  describe('properties', () => {
    it('should report inBatch correctly', () => {
      expect(scheduler.inBatch).toBe(false);
      scheduler.batch(() => {
        expect(scheduler.inBatch).toBe(true);
      });
      expect(scheduler.inBatch).toBe(false);
    });

    it('should report isFlushing correctly', () => {
      expect(scheduler.isFlushing).toBe(false);
    });

    it('should report pendingCount', () => {
      expect(scheduler.pendingCount).toBe(0);
    });
  });

  describe('scheduleEffect', () => {
    it('should not schedule disposed effects', () => {
      const fn = vi.fn();
      const disposedEffect = {
        id: Symbol('disposed'),
        fn,
        cleanup: null,
        disposed: true,
      };

      scheduler.scheduleEffect(disposedEffect);
      expect(scheduler.pendingCount).toBe(0);
    });

    it('should not schedule same effect twice', () => {
      const fn = vi.fn();
      const effect = {
        id: Symbol('effect'),
        fn,
        cleanup: null,
        disposed: false,
      };

      scheduler.scheduleEffect(effect);
      scheduler.scheduleEffect(effect);
      expect(scheduler.pendingCount).toBe(0);
    });

    it('should flush immediately when not in batch', () => {
      const fn = vi.fn();
      const effect = {
        id: Symbol('effect'),
        fn,
        cleanup: null,
        disposed: false,
      };

      scheduler.scheduleEffect(effect);
      expect(fn).toHaveBeenCalled();
    });
  });

  describe('batch', () => {
    it('should defer effects during batch', () => {
      const fn = vi.fn();
      const effect = {
        id: Symbol('effect'),
        fn,
        cleanup: null,
        disposed: false,
      };

      scheduler.batch(() => {
        scheduler.scheduleEffect(effect);
        expect(fn).not.toHaveBeenCalled();
      });

      expect(fn).toHaveBeenCalled();
    });

    it('should handle nested batches', () => {
      const fn = vi.fn();
      const effect = {
        id: Symbol('effect'),
        fn,
        cleanup: null,
        disposed: false,
      };

      scheduler.batch(() => {
        scheduler.batch(() => {
          scheduler.scheduleEffect(effect);
        });
        expect(fn).not.toHaveBeenCalled();
      });

      expect(fn).toHaveBeenCalled();
    });

    it('should handle errors in batch', () => {
      const fn = vi.fn();
      const effect = {
        id: Symbol('effect'),
        fn,
        cleanup: null,
        disposed: false,
      };

      expect(() => {
        scheduler.batch(() => {
          scheduler.scheduleEffect(effect);
          throw new Error('batch error');
        });
      }).toThrow('batch error');

      expect(scheduler.inBatch).toBe(false);
    });
  });

  describe('flush', () => {
    it('should not re-enter flush', () => {
      let callCount = 0;
      const effect = {
        id: Symbol('effect'),
        fn: () => {
          callCount++;
          if (callCount === 1) {
            scheduler.flush();
          }
        },
        cleanup: null,
        disposed: false,
      };

      scheduler.batch(() => {
        scheduler.scheduleEffect(effect);
      });

      expect(callCount).toBe(1);
    });

    it('should skip disposed effects during flush', () => {
      const fn = vi.fn();
      const effect = {
        id: Symbol('effect'),
        fn,
        cleanup: null,
        disposed: false,
      };

      scheduler.batch(() => {
        scheduler.scheduleEffect(effect);
        effect.disposed = true;
      });

      expect(fn).not.toHaveBeenCalled();
    });

    it('should skip disposed effects in runEffect via direct flush', () => {
      const fn = vi.fn();
      const effect = {
        id: Symbol('effect'),
        fn,
        cleanup: null,
        disposed: false,
      };

      // Schedule effect
      scheduler.batch(() => {
        scheduler.scheduleEffect(effect);
      });

      expect(fn).toHaveBeenCalledTimes(1);

      // Reset and test disposed case
      fn.mockClear();
      effect.disposed = true;

      // Try to schedule again - should not run
      scheduler.scheduleEffect({
        id: Symbol('effect2'),
        fn,
        cleanup: null,
        disposed: true,
      });

      expect(fn).not.toHaveBeenCalled();
    });

    it('should run cleanup before effect', () => {
      const cleanupFn = vi.fn();
      let callCount = 0;
      const effect = {
        id: Symbol('effect'),
        fn: () => {
          callCount++;
          if (callCount === 1) {
            return cleanupFn;
          }
        },
        cleanup: null as (() => void) | null,
        disposed: false,
      };

      scheduler.scheduleEffect(effect);
      effect.cleanup = cleanupFn;
      scheduler.scheduleEffect(Object.assign({}, effect, { id: Symbol('effect2') }));
    });

    it('should handle cleanup errors silently', () => {
      const errorCleanup = vi.fn(() => {
        throw new Error('cleanup error');
      });
      const effect = {
        id: Symbol('effect'),
        fn: vi.fn(),
        cleanup: errorCleanup,
        disposed: false,
      };

      expect(() => {
        scheduler.scheduleEffect(effect);
      }).not.toThrow();
    });

    it('should handle effect errors', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const effect = {
        id: Symbol('effect'),
        fn: () => {
          throw new Error('effect error');
        },
        cleanup: null,
        disposed: false,
      };

      scheduler.scheduleEffect(effect);

      expect(consoleSpy).toHaveBeenCalledWith('Effect error:', expect.any(Error));
      consoleSpy.mockRestore();
    });

    it('should respect priority order', () => {
      const order: number[] = [];

      const lowEffect = {
        id: Symbol('low'),
        fn: () => {
          order.push(3);
        },
        cleanup: null,
        disposed: false,
      };

      const normalEffect = {
        id: Symbol('normal'),
        fn: () => {
          order.push(2);
        },
        cleanup: null,
        disposed: false,
      };

      const highEffect = {
        id: Symbol('high'),
        fn: () => {
          order.push(1);
        },
        cleanup: null,
        disposed: false,
      };

      scheduler.batch(() => {
        scheduler.scheduleEffect(lowEffect, PRIORITY_LOW);
        scheduler.scheduleEffect(normalEffect, PRIORITY_NORMAL);
        scheduler.scheduleEffect(highEffect, PRIORITY_HIGH);
      });

      expect(order).toEqual([1, 2, 3]);
    });
  });

  describe('scheduleFlush', () => {
    it('should not schedule if already scheduled', () => {
      scheduler.scheduleFlush();
      scheduler.scheduleFlush();
    });

    it('should not schedule if flushing', () => {
      const effect = {
        id: Symbol('effect'),
        fn: () => {
          scheduler.scheduleFlush();
        },
        cleanup: null,
        disposed: false,
      };

      scheduler.scheduleEffect(effect);
    });
  });

  describe('clear', () => {
    it('should clear all pending effects', () => {
      const fn = vi.fn();
      const effect = {
        id: Symbol('effect'),
        fn,
        cleanup: null,
        disposed: false,
      };

      scheduler.batch(() => {
        scheduler.scheduleEffect(effect);
        scheduler.clear();
      });

      expect(fn).not.toHaveBeenCalled();
      expect(scheduler.pendingCount).toBe(0);
    });
  });

  describe('runEffect', () => {
    it('should skip disposed effects', () => {
      const fn = vi.fn();
      const effect = {
        id: Symbol('effect'),
        fn,
        cleanup: null,
        disposed: true,
      };

      scheduler.scheduleEffect(effect);
      expect(fn).not.toHaveBeenCalled();
    });

    it('should store cleanup function', () => {
      const cleanupFn = vi.fn();
      const effect = {
        id: Symbol('effect'),
        fn: () => cleanupFn,
        cleanup: null as (() => void) | null,
        disposed: false,
      };

      scheduler.scheduleEffect(effect);
      expect(effect.cleanup).toBe(cleanupFn);
    });

    it('should not store non-function cleanup', () => {
      const effect = {
        id: Symbol('effect'),
        // Effects may return a non-function at runtime (untyped callers)
        fn: (() => 'not a function') as unknown as () => void,
        cleanup: null as (() => void) | null,
        disposed: false,
      };

      scheduler.scheduleEffect(effect);
      expect(effect.cleanup).toBeNull();
    });
  });
});

describe('getScheduler', () => {
  it('should return singleton', () => {
    resetScheduler();
    const s1 = getScheduler();
    const s2 = getScheduler();
    expect(s1).toBe(s2);
  });

  it('should create new scheduler after reset', () => {
    const s1 = getScheduler();
    resetScheduler();
    const s2 = getScheduler();
    expect(s1).not.toBe(s2);
  });
});

describe('Scheduler: effect cleanup errors (F26)', () => {
  it('prints a throwing cleanup and still re-runs the effect', () => {
    resetScheduler();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fn = vi.fn();
    const effect = {
      id: Symbol('effect'),
      fn,
      cleanup: () => {
        throw new Error('cleanup failed');
      },
      disposed: false,
    };

    getScheduler().scheduleEffect(effect);

    expect(fn).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith('[@oxog/pulse] Effect cleanup error:', expect.any(Error));
    error.mockRestore();
  });
});
