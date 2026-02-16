import { describe, it, expect } from 'vitest';
import {
  PulseError,
  signalDisposedError,
  circularDependencyError,
  streamCompletedError,
  streamError,
  pluginNotFoundError,
  pluginDependencyMissingError,
  pluginDependencyCycleError,
  batchNestedError,
  invalidOperatorError,
  subscriptionError,
  effectError,
  computedError,
} from '../../src/errors';

describe('errors', () => {
  describe('PulseError', () => {
    it('should create error with code', () => {
      const error = new PulseError('SIGNAL_DISPOSED');
      expect(error.code).toBe('SIGNAL_DISPOSED');
      expect(error.message).toBe('Signal has been disposed and cannot be used');
      expect(error.name).toBe('PulseError');
    });

    it('should create error with custom message', () => {
      const error = new PulseError('SIGNAL_DISPOSED', 'Custom message');
      expect(error.message).toBe('Custom message');
    });

    it('should create error with details', () => {
      const error = new PulseError('SIGNAL_DISPOSED', undefined, { signalName: 'test' });
      expect(error.details).toEqual({ signalName: 'test' });
    });
  });

  describe('error factories', () => {
    it('should create signalDisposedError', () => {
      const error = signalDisposedError('mySignal');
      expect(error.code).toBe('SIGNAL_DISPOSED');
      expect(error.details).toEqual({ signalName: 'mySignal' });
    });

    it('should create circularDependencyError', () => {
      const error = circularDependencyError(['a', 'b', 'c']);
      expect(error.code).toBe('CIRCULAR_DEPENDENCY');
      expect(error.details).toEqual({ path: ['a', 'b', 'c'] });
    });

    it('should create streamCompletedError', () => {
      const error = streamCompletedError('myStream');
      expect(error.code).toBe('STREAM_COMPLETED');
      expect(error.details).toEqual({ streamName: 'myStream' });
    });

    it('should create streamError', () => {
      const originalError = new Error('original');
      const error = streamError(originalError);
      expect(error.code).toBe('STREAM_ERROR');
      expect(error.details).toEqual({ originalError });
    });

    it('should create pluginNotFoundError', () => {
      const error = pluginNotFoundError('myPlugin');
      expect(error.code).toBe('PLUGIN_NOT_FOUND');
      expect(error.details).toEqual({ pluginName: 'myPlugin' });
    });

    it('should create pluginDependencyMissingError', () => {
      const error = pluginDependencyMissingError('myPlugin', 'missingPlugin');
      expect(error.code).toBe('PLUGIN_DEPENDENCY_MISSING');
      expect(error.details).toEqual({ pluginName: 'myPlugin', missingDependency: 'missingPlugin' });
    });

    it('should create pluginDependencyCycleError', () => {
      const error = pluginDependencyCycleError(['a', 'b', 'a']);
      expect(error.code).toBe('PLUGIN_DEPENDENCY_CYCLE');
      expect(error.details).toEqual({ cyclePath: ['a', 'b', 'a'] });
    });

    it('should create batchNestedError', () => {
      const error = batchNestedError();
      expect(error.code).toBe('BATCH_NESTED');
    });

    it('should create invalidOperatorError', () => {
      const error = invalidOperatorError('not a function');
      expect(error.code).toBe('INVALID_OPERATOR');
    });

    it('should create subscriptionError', () => {
      const originalError = new Error('subscription failed');
      const error = subscriptionError(originalError);
      expect(error.code).toBe('SUBSCRIPTION_ERROR');
      expect(error.details).toEqual({ originalError });
    });

    it('should create effectError', () => {
      const originalError = new Error('effect failed');
      const error = effectError(originalError);
      expect(error.code).toBe('EFFECT_ERROR');
      expect(error.details).toEqual({ originalError });
    });

    it('should create computedError', () => {
      const originalError = new Error('computed failed');
      const error = computedError(originalError);
      expect(error.code).toBe('COMPUTED_ERROR');
      expect(error.details).toEqual({ originalError });
    });
  });
});
