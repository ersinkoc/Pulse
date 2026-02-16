/**
 * @fileoverview Type checking utilities
 * @module @oxog/pulse/utils/is
 */

/**
 * Check if value is a function.
 *
 * @param value - Value to check
 * @returns True if value is a function
 */
export function isFunction(value: unknown): value is (...args: unknown[]) => unknown {
  return typeof value === 'function';
}

/**
 * Check if value is an object (not null).
 *
 * @param value - Value to check
 * @returns True if value is a non-null object
 */
export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Check if value is a plain object (created by {} or new Object()).
 *
 * @param value - Value to check
 * @returns True if value is a plain object
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!isObject(value)) {
    return false;
  }

  const proto = Object.getPrototypeOf(value);
  return proto === null || proto === Object.prototype;
}

/**
 * Check if value is an array.
 *
 * @param value - Value to check
 * @returns True if value is an array
 */
export const isArray: (value: unknown) => value is unknown[] = Array.isArray;

/**
 * Check if value is a promise-like object.
 *
 * @param value - Value to check
 * @returns True if value is thenable
 */
export function isPromise(value: unknown): value is Promise<unknown> {
  return isObject(value) && isFunction((value as Record<string, unknown>).then);
}

/**
 * Check if value is a string.
 *
 * @param value - Value to check
 * @returns True if value is a string
 */
export function isString(value: unknown): value is string {
  return typeof value === 'string';
}

/**
 * Check if value is a number.
 *
 * @param value - Value to check
 * @returns True if value is a number
 */
export function isNumber(value: unknown): value is number {
  return typeof value === 'number' && !Number.isNaN(value);
}

/**
 * Check if value is a boolean.
 *
 * @param value - Value to check
 * @returns True if value is a boolean
 */
export function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean';
}

/**
 * Check if value is null.
 *
 * @param value - Value to check
 * @returns True if value is null
 */
export function isNull(value: unknown): value is null {
  return value === null;
}

/**
 * Check if value is undefined.
 *
 * @param value - Value to check
 * @returns True if value is undefined
 */
export function isUndefined(value: unknown): value is undefined {
  return value === undefined;
}

/**
 * Check if value is null or undefined.
 *
 * @param value - Value to check
 * @returns True if value is null or undefined
 */
export function isNullOrUndefined(value: unknown): value is null | undefined {
  return value === null || value === undefined;
}

/**
 * Check if value is a symbol.
 *
 * @param value - Value to check
 * @returns True if value is a symbol
 */
export function isSymbol(value: unknown): value is symbol {
  return typeof value === 'symbol';
}

/**
 * Check if value is an Error object.
 *
 * @param value - Value to check
 * @returns True if value is an Error
 */
export function isError(value: unknown): value is Error {
  return value instanceof Error;
}

/**
 * Check if value is iterable.
 *
 * @param value - Value to check
 * @returns True if value is iterable
 */
export function isIterable(value: unknown): value is Iterable<unknown> {
  if (value === null || value === undefined) return false;
  const iterator = (value as { [Symbol.iterator]?: unknown })[Symbol.iterator];
  return isFunction(iterator);
}

export function isAsyncIterable(value: unknown): value is AsyncIterable<unknown> {
  if (value === null || value === undefined) return false;
  const iterator = (value as { [Symbol.asyncIterator]?: unknown })[Symbol.asyncIterator];
  return isFunction(iterator);
}

export function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.document !== 'undefined';
}

/**
 * Check if running in a Node.js environment.
 *
 * @returns True if in Node.js
 */
export function isNode(): boolean {
  return (
    typeof process !== 'undefined' &&
    process.versions != null &&
    process.versions.node != null
  );
}

/**
 * Check if running in a Web Worker.
 *
 * @returns True if in a Web Worker
 */
export function isWebWorker(): boolean {
  if (typeof self !== 'object') {
    return false;
  }
  return typeof (self as unknown as Record<string, unknown>).importScripts === 'function';
}

/**
 * Get the type name of a value.
 *
 * @param value - Value to get type of
 * @returns Type name string
 */
export function getType(value: unknown): string {
  if (value === null) {
    return 'null';
  }
  if (value === undefined) {
    return 'undefined';
  }
  if (isArray(value)) {
    return 'array';
  }
  if (isPromise(value)) {
    return 'promise';
  }
  if (isFunction(value)) {
    return 'function';
  }
  return typeof value;
}
