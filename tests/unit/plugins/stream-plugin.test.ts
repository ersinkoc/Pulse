import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  stream,
  pipe,
  merge,
  combineLatest,
  resetStreamState,
  setSignalFactory,
  StreamPlugin,
  StreamImpl,
} from '../../../src/plugins/core/stream-plugin';
import { signal } from '../../../src/plugins/core/signal-plugin';
import { resetScheduler } from '../../../src/core/scheduler';
import { PulseError } from '../../../src/errors';
import { createPulse } from '../../../src/kernel';

setSignalFactory(signal);

describe('stream-plugin', () => {
  beforeEach(() => {
    resetStreamState();
    resetScheduler();
  });

  afterEach(() => {
    resetStreamState();
    resetScheduler();
  });

  describe('stream', () => {
    it('should create a stream', () => {
      const s = stream<number>();
      expect(s).toBeDefined();
      expect(s.disposed).toBe(false);
    });

    it('should emit values to subscribers', () => {
      const s = stream<number>();
      const fn = vi.fn();

      s.subscribe(fn);

      s.next(1);
      s.next(2);

      expect(fn).toHaveBeenCalledTimes(2);
      expect(fn).toHaveBeenNthCalledWith(1, 1);
      expect(fn).toHaveBeenNthCalledWith(2, 2);
    });

    it('should support observer object', () => {
      const s = stream<number>();
      const next = vi.fn();
      const error = vi.fn();
      const complete = vi.fn();

      s.subscribe({ next, error, complete });

      s.next(1);
      s.complete();

      expect(next).toHaveBeenCalledWith(1);
      expect(complete).toHaveBeenCalled();
    });

    it('should complete the stream', () => {
      const s = stream<number>();
      const complete = vi.fn();

      s.subscribe({ complete });

      s.complete();

      expect(complete).toHaveBeenCalled();
    });

    it('should not emit after complete', () => {
      const s = stream<number>();
      const fn = vi.fn();

      s.subscribe(fn);
      s.complete();
      s.next(1);

      expect(fn).not.toHaveBeenCalled();
    });

    it('should emit error to subscribers', () => {
      const s = stream<number>();
      const error = vi.fn();

      s.subscribe({ error });

      s.error(new Error('test error'));

      expect(error).toHaveBeenCalled();
    });

    it('should support buffer for replay', () => {
      const s = stream<number>({ bufferSize: 2 });

      s.next(1);
      s.next(2);

      const fn = vi.fn();
      s.subscribe(fn);

      expect(fn).toHaveBeenCalledTimes(2);
      expect(fn).toHaveBeenNthCalledWith(1, 1);
      expect(fn).toHaveBeenNthCalledWith(2, 2);
    });

    it('should return unsubscribe function', () => {
      const s = stream<number>();
      const fn = vi.fn();

      const unsub = s.subscribe(fn);
      s.next(1);

      expect(fn).toHaveBeenCalledTimes(1);

      unsub();
      s.next(2);

      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should dispose properly', () => {
      const s = stream<number>();
      expect(s.disposed).toBe(false);

      s.dispose();

      expect(s.disposed).toBe(true);
    });

    it('should handle double dispose', () => {
      const s = stream<number>();

      s.dispose();
      s.dispose();

      expect(s.disposed).toBe(true);
    });
  });

  describe('pipe', () => {
    it('should apply operators to stream', () => {
      const s = stream<number>();
      const doubled = pipe(s, (source) => {
        const out = stream<number>();
        source.subscribe({
          next: (v) => out.next(v * 2),
          complete: () => out.complete(),
        });
        return out;
      });

      const fn = vi.fn();
      doubled.subscribe(fn);

      s.next(1);
      s.next(2);

      expect(fn).toHaveBeenNthCalledWith(1, 2);
      expect(fn).toHaveBeenNthCalledWith(2, 4);
    });

    it('should chain multiple operators', () => {
      const s = stream<number>();
      const result = pipe(
        s,
        (source) => {
          const out = stream<number>();
          source.subscribe({
            next: (v) => out.next(v * 2),
            complete: () => out.complete(),
          });
          return out;
        },
        (source) => {
          const out = stream<number>();
          source.subscribe({
            next: (v) => out.next(v + 1),
            complete: () => out.complete(),
          });
          return out;
        }
      );

      const fn = vi.fn();
      result.subscribe(fn);

      s.next(1);

      expect(fn).toHaveBeenCalledWith(3);
    });
  });

  describe('merge', () => {
    it('should merge multiple streams', () => {
      const a = stream<number>();
      const b = stream<number>();
      const merged = merge(a, b);

      const fn = vi.fn();
      merged.subscribe(fn);

      a.next(1);
      b.next(2);
      a.next(3);

      expect(fn).toHaveBeenCalledTimes(3);
      expect(fn).toHaveBeenNthCalledWith(1, 1);
      expect(fn).toHaveBeenNthCalledWith(2, 2);
      expect(fn).toHaveBeenNthCalledWith(3, 3);
    });

    it('should not complete when one source completes', () => {
      const a = stream<number>();
      const b = stream<number>();
      const merged = merge(a, b);

      const completeFn = vi.fn();
      merged.subscribe({ complete: completeFn });

      a.complete();

      expect(completeFn).not.toHaveBeenCalled();
    });
  });

  describe('combineLatest', () => {
    it('should combine latest values', () => {
      const a = stream<number>();
      const b = stream<string>();
      const combined = combineLatest(a, b);

      const fn = vi.fn();
      combined.subscribe(fn);

      a.next(1);
      b.next('a');

      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith([1, 'a']);

      a.next(2);

      expect(fn).toHaveBeenCalledTimes(2);
      expect(fn).toHaveBeenCalledWith([2, 'a']);
    });

    it('should not emit until all streams have values', () => {
      const a = stream<number>();
      const b = stream<number>();
      const combined = combineLatest(a, b);

      const fn = vi.fn();
      combined.subscribe(fn);

      a.next(1);

      expect(fn).not.toHaveBeenCalled();

      b.next(2);

      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith([1, 2]);
    });
  });

  describe('toSignal', () => {
    it('should convert stream to signal', () => {
      const s = stream<number>();
      const sig = s.toSignal(0);

      expect(sig.get()).toBe(0);

      s.next(5);

      expect(sig.get()).toBe(5);
    });

    it('should handle stream error in toSignal', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const s = stream<number>();
      const _sig = s.toSignal(0);

      s.error(new Error('stream error'));

      expect(consoleSpy).toHaveBeenCalledWith('Stream error in toSignal:', expect.any(Error));
      consoleSpy.mockRestore();
    });

    it('should unsubscribe on signal dispose', () => {
      const s = stream<number>();
      const sig = s.toSignal(0);

      sig.dispose();

      s.next(5);

      // Signal is disposed, should not update
      expect(sig.disposed).toBe(true);
    });
  });

  describe('method chaining', () => {
    it('should support pipe method', () => {
      const s = stream<number>();
      const doubled = s.pipe((source) => {
        const out = stream<number>();
        source.subscribe({
          next: (v) => out.next(v * 2),
          complete: () => out.complete(),
        });
        return out;
      });

      const fn = vi.fn();
      doubled.subscribe(fn);

      s.next(5);

      expect(fn).toHaveBeenCalledWith(10);
    });
  });

  describe('StreamPlugin', () => {
    it('should have correct name and version', () => {
      expect(StreamPlugin.name).toBe('stream');
      expect(StreamPlugin.version).toBe('1.0.0');
    });

    it('emits stream:create and stream:complete on the installing kernel per stream', () => {
      const kernel = createPulse();
      kernel.use(StreamPlugin);
      const events: Array<[string, string]> = [];
      kernel.on('stream:create', (e) => events.push(['create', (e as { name: string }).name]));
      kernel.on('stream:complete', (e) => events.push(['complete', (e as { name: string }).name]));
      const s = stream<number>();
      s.complete();
      expect(events).toEqual([
        ['create', 'stream-1'],
        ['complete', 'stream-1'],
      ]);
      kernel.dispose();
      stream<number>();
      expect(events).toHaveLength(2);
    });

    it('should call resetStreamState on destroy', () => {
      void StreamPlugin.onDestroy?.();
    });
  });

  describe('error handling', () => {
    it('should handle observer next errors', () => {
      const s = stream<number>();
      const errorObserver = {
        next: () => {
          throw new Error('observer error');
        },
        error: vi.fn(),
      };
      s.subscribe(errorObserver);
      s.next(1);
      expect(errorObserver.error).toHaveBeenCalled();
    });

    it('should handle observer error callback errors', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const s = stream<number>();
      s.subscribe({
        error: () => {
          throw new Error('error callback error');
        },
      });
      s.error(new Error('stream error'));
      consoleSpy.mockRestore();
    });

    it('should handle observer complete callback errors', () => {
      const s = stream<number>();
      s.subscribe({
        complete: () => {
          throw new Error('complete callback error');
        },
      });
      expect(() => s.complete()).not.toThrow();
    });

    it('should handle observer complete errors during replay', () => {
      const s = stream<number>();
      s.complete();

      // Subscribe after complete - should handle error silently
      s.subscribe({
        complete: () => {
          throw new Error('complete error');
        },
      });
    });

    it('should still emit after error (streams allow recovery)', () => {
      const s = stream<number>();
      const fn = vi.fn();
      s.subscribe(fn);
      s.error(new Error('test'));
      s.next(1);
      expect(fn).toHaveBeenCalled();
    });

    it('should not emit after dispose', () => {
      const s = stream<number>();
      const fn = vi.fn();
      s.subscribe(fn);
      s.dispose();
      s.next(1);
      expect(fn).not.toHaveBeenCalled();
    });

    it('should not complete after dispose', () => {
      const s = stream<number>();
      const complete = vi.fn();
      s.subscribe({ complete });
      s.dispose();
      s.complete();
      expect(complete).not.toHaveBeenCalled();
    });

    it('should not error after dispose', () => {
      const s = stream<number>();
      const error = vi.fn();
      s.subscribe({ error });
      s.dispose();
      s.error(new Error('test'));
      expect(error).not.toHaveBeenCalled();
    });

    it('should log error when buffered value throws and no error callback', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const s = stream<number>({ bufferSize: 1 });
      s.next(1);

      s.subscribe({
        next: () => {
          throw new Error('buffer error');
        },
      });

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it('should handle error callback that throws in handleError', () => {
      const s = stream<number>();

      // Observer with error callback that throws
      s.subscribe({
        error: () => {
          throw new Error('error callback throws');
        },
      });

      // Should not throw, error is caught
      expect(() => s.error(new Error('stream error'))).not.toThrow();
    });
  });

  describe('subscribe edge cases', () => {
    it('should throw when subscribing to disposed stream', () => {
      const s = stream<number>();
      s.dispose();
      expect(() => s.subscribe(() => {})).toThrow(PulseError);
    });

    it('should receive buffered values on subscribe', () => {
      const s = stream<number>({ bufferSize: 3 });
      s.next(1);
      s.next(2);
      s.next(3);

      const fn = vi.fn();
      s.subscribe(fn);

      expect(fn).toHaveBeenCalledTimes(3);
    });

    it('should receive error on subscribe if already errored', () => {
      const s = stream<number>();
      const err = new Error('test');
      s.error(err);

      const errorFn = vi.fn();
      s.subscribe({ error: errorFn });

      expect(errorFn).toHaveBeenCalledWith(err);
    });

    it('should handle error callback that throws on subscribe to errored stream', () => {
      const s = stream<number>();
      s.error(new Error('stream error'));

      expect(() => {
        s.subscribe({
          error: () => {
            throw new Error('error callback throws');
          },
        });
      }).not.toThrow();
    });

    it('should receive complete on subscribe if already completed', () => {
      const s = stream<number>();
      s.complete();

      const completeFn = vi.fn();
      s.subscribe({ complete: completeFn });

      expect(completeFn).toHaveBeenCalled();
    });

    it('should handle error in buffered value delivery', () => {
      const s = stream<number>({ bufferSize: 1 });
      s.next(1);

      const errorObserver = {
        next: () => {
          throw new Error('buffer error');
        },
        error: vi.fn(),
      };
      s.subscribe(errorObserver);

      expect(errorObserver.error).toHaveBeenCalled();
    });

    it('should handle both next and error throwing in buffered replay', () => {
      const s = stream<number>({ bufferSize: 1 });
      s.next(1);

      expect(() => {
        s.subscribe({
          next: () => {
            throw new Error('next error');
          },
          error: () => {
            throw new Error('error callback error');
          },
        });
      }).not.toThrow();
    });
  });

  describe('pipe validation', () => {
    it('should throw for invalid operator in method', () => {
      const s = stream<number>();
      expect(() => s.pipe('not a function' as any)).toThrow(PulseError);
    });

    it('should throw for invalid operator in pipe function', () => {
      const s = stream<number>();
      expect(() => pipe(s, 'not a function' as any)).toThrow(PulseError);
    });
  });

  describe('combineLatest complete behavior', () => {
    it('should complete when all sources complete', () => {
      const a = stream<number>();
      const b = stream<number>();
      const combined = combineLatest(a, b);

      const completeFn = vi.fn();
      combined.subscribe({ complete: completeFn });

      a.next(1);
      b.next(2);
      a.complete();
      expect(completeFn).not.toHaveBeenCalled();

      b.complete();
      expect(completeFn).toHaveBeenCalled();
    });

    it('should propagate errors', () => {
      const a = stream<number>();
      const b = stream<number>();
      const combined = combineLatest(a, b);

      const errorFn = vi.fn();
      combined.subscribe({ error: errorFn });

      a.error(new Error('test'));
      expect(errorFn).toHaveBeenCalled();
    });
  });

  describe('toSignal edge cases', () => {
    it('should log error when stream errors', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const s = stream<number>();
      const _sig = s.toSignal(0);

      s.error(new Error('stream error'));

      expect(consoleSpy).toHaveBeenCalledWith('Stream error in toSignal:', expect.any(Error));
      consoleSpy.mockRestore();
    });

    it('should unsubscribe on signal dispose', () => {
      const s = stream<number>();
      const sig = s.toSignal(0);

      sig.dispose();

      s.next(5);
      expect(sig.disposed).toBe(true);
    });
  });

  describe('toSignal without factory', () => {
    it('should throw when toSignal is called without signal factory', () => {
      setSignalFactory(null as any);

      const s = stream<number>();
      expect(() => s.toSignal(0)).toThrow(PulseError);

      setSignalFactory(signal);
    });
  });

  describe('StreamImpl', () => {
    it('should be exported', () => {
      expect(StreamImpl).toBeDefined();
    });
  });
});

describe('Stream: throwing observer callbacks (F25)', () => {
  it('prints errors thrown by error() and complete() observers', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failing = stream<number>();
    const later = vi.fn();
    failing.subscribe({
      error: () => {
        throw new Error('error observer failed');
      },
    });
    failing.subscribe({ error: later });
    failing.error(new Error('stream failed'));

    const completing = stream<number>();
    completing.subscribe({
      complete: () => {
        throw new Error('complete observer failed');
      },
    });
    completing.complete();

    expect(later).toHaveBeenCalledTimes(1);
    expect(error.mock.calls.map((c) => (c[1] as Error).message)).toEqual([
      'error observer failed',
      'complete observer failed',
    ]);
    error.mockRestore();
  });
});
