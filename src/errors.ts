/**
 * @fileoverview Error classes for @oxog/pulse
 * @module @oxog/pulse/errors
 */

/**
 * Error codes used throughout the Pulse library.
 */
export type PulseErrorCode =
  | 'SIGNAL_DISPOSED'
  | 'CIRCULAR_DEPENDENCY'
  | 'STREAM_COMPLETED'
  | 'STREAM_ERROR'
  | 'PLUGIN_NOT_FOUND'
  | 'PLUGIN_DEPENDENCY_MISSING'
  | 'PLUGIN_DEPENDENCY_CYCLE'
  | 'BATCH_NESTED'
  | 'INVALID_OPERATOR'
  | 'SUBSCRIPTION_ERROR'
  | 'EFFECT_ERROR'
  | 'COMPUTED_ERROR'
  | 'STREAM_NOT_INITIALIZED'
  | 'SIGNAL_NOT_INITIALIZED';

/**
 * Error messages for each error code.
 */
const ERROR_MESSAGES: Record<PulseErrorCode, string> = {
  SIGNAL_DISPOSED: 'Signal has been disposed and cannot be used',
  CIRCULAR_DEPENDENCY: 'Circular dependency detected in computed values',
  STREAM_COMPLETED: 'Stream has completed and cannot emit more values',
  STREAM_ERROR: 'Stream has encountered an error',
  PLUGIN_NOT_FOUND: 'Requested plugin is not registered',
  PLUGIN_DEPENDENCY_MISSING: 'Plugin dependency is not satisfied',
  PLUGIN_DEPENDENCY_CYCLE: 'Circular dependency detected in plugin dependencies',
  BATCH_NESTED: 'Nested batch calls are not supported - use a single batch',
  INVALID_OPERATOR: 'Invalid operator provided to pipe',
  SUBSCRIPTION_ERROR: 'Error occurred in subscription callback',
  EFFECT_ERROR: 'Error occurred in effect callback',
  COMPUTED_ERROR: 'Error occurred in computed callback',
  STREAM_NOT_INITIALIZED: 'Stream implementation not initialized',
  SIGNAL_NOT_INITIALIZED: 'Signal implementation not initialized',
};

/**
 * Base error class for all Pulse errors.
 *
 * @example
 * ```typescript
 * if (signal.disposed) {
 *   throw new PulseError('SIGNAL_DISPOSED', 'Cannot read disposed signal');
 * }
 * ```
 */
export class PulseError extends Error {
  /**
   * Error code identifying the type of error.
   */
  readonly code: PulseErrorCode;

  /**
   * Additional details about the error.
   */
  readonly details?: Record<string, unknown>;

  /**
   * Creates a new PulseError.
   *
   * @param code - Error code
   * @param message - Custom message (optional, defaults to standard message)
   * @param details - Additional error details
   */
  constructor(
    code: PulseErrorCode,
    message?: string,
    details?: Record<string, unknown>
  ) {
    super(message ?? ERROR_MESSAGES[code]);
    this.name = 'PulseError';
    this.code = code;
    this.details = details;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, PulseError);
    }
  }
}

/**
 * Creates a SignalDisposedError.
 *
 * @param signalName - Name of the disposed signal
 * @returns PulseError with SIGNAL_DISPOSED code
 */
export function signalDisposedError(signalName?: string): PulseError {
  return new PulseError('SIGNAL_DISPOSED', undefined, { signalName });
}

/**
 * Creates a CircularDependencyError.
 *
 * @param path - Dependency path that caused the cycle
 * @returns PulseError with CIRCULAR_DEPENDENCY code
 */
export function circularDependencyError(path: string[]): PulseError {
  return new PulseError('CIRCULAR_DEPENDENCY', undefined, { path });
}

/**
 * Creates a StreamCompletedError.
 *
 * @param streamName - Name of the completed stream
 * @returns PulseError with STREAM_COMPLETED code
 */
export function streamCompletedError(streamName?: string): PulseError {
  return new PulseError('STREAM_COMPLETED', undefined, { streamName });
}

/**
 * Creates a StreamError.
 *
 * @param originalError - The original error that occurred
 * @returns PulseError with STREAM_ERROR code
 */
export function streamError(originalError: Error): PulseError {
  return new PulseError('STREAM_ERROR', originalError.message, {
    originalError,
  });
}

/**
 * Creates a PluginNotFoundError.
 *
 * @param pluginName - Name of the missing plugin
 * @returns PulseError with PLUGIN_NOT_FOUND code
 */
export function pluginNotFoundError(pluginName: string): PulseError {
  return new PulseError('PLUGIN_NOT_FOUND', `Plugin '${pluginName}' is not registered`, {
    pluginName,
  });
}

/**
 * Creates a PluginDependencyMissingError.
 *
 * @param pluginName - Plugin that has the dependency
 * @param missingDependency - Missing dependency name
 * @returns PulseError with PLUGIN_DEPENDENCY_MISSING code
 */
export function pluginDependencyMissingError(
  pluginName: string,
  missingDependency: string
): PulseError {
  return new PulseError(
    'PLUGIN_DEPENDENCY_MISSING',
    `Plugin '${pluginName}' requires '${missingDependency}' to be registered first`,
    { pluginName, missingDependency }
  );
}

/**
 * Creates a PluginDependencyCycleError.
 *
 * @param cyclePath - Path showing the circular dependency
 * @returns PulseError with PLUGIN_DEPENDENCY_CYCLE code
 */
export function pluginDependencyCycleError(cyclePath: string[]): PulseError {
  return new PulseError(
    'PLUGIN_DEPENDENCY_CYCLE',
    `Circular plugin dependency detected: ${cyclePath.join(' -> ')}`,
    { cyclePath }
  );
}

/**
 * Creates a BatchNestedError.
 *
 * @returns PulseError with BATCH_NESTED code
 */
export function batchNestedError(): PulseError {
  return new PulseError('BATCH_NESTED');
}

/**
 * Creates an InvalidOperatorError.
 *
 * @param reason - Reason the operator is invalid
 * @returns PulseError with INVALID_OPERATOR code
 */
export function invalidOperatorError(reason?: string): PulseError {
  return new PulseError('INVALID_OPERATOR', reason);
}

/**
 * Creates a SubscriptionError.
 *
 * @param originalError - The original error from the callback
 * @returns PulseError with SUBSCRIPTION_ERROR code
 */
export function subscriptionError(originalError: Error): PulseError {
  return new PulseError('SUBSCRIPTION_ERROR', originalError.message, {
    originalError,
  });
}

/**
 * Creates an EffectError.
 *
 * @param originalError - The original error from the effect
 * @returns PulseError with EFFECT_ERROR code
 */
export function effectError(originalError: Error): PulseError {
  return new PulseError('EFFECT_ERROR', originalError.message, {
    originalError,
  });
}

/**
 * Creates a ComputedError.
 *
 * @param originalError - The original error from the computed
 * @returns PulseError with COMPUTED_ERROR code
 */
export function computedError(originalError: Error): PulseError {
  return new PulseError('COMPUTED_ERROR', originalError.message, {
    originalError,
  });
}
