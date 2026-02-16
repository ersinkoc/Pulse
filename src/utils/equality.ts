/**
 * @fileoverview Equality comparison utilities
 * @module @oxog/pulse/utils/equality
 */

/**
 * Strict equality comparison using Object.is.
 * Correctly handles NaN and -0/+0.
 *
 * @param a - First value
 * @param b - Second value
 * @returns True if values are strictly equal
 *
 * @example
 * ```typescript
 * strictEqual(1, 1);        // true
 * strictEqual(NaN, NaN);    // true
 * strictEqual(-0, +0);      // false
 * ```
 */
export function strictEqual<T>(a: T, b: T): boolean {
  return Object.is(a, b);
}

/**
 * Shallow equality comparison for objects and arrays.
 * Compares own enumerable properties.
 *
 * @param a - First value
 * @param b - Second value
 * @returns True if values are shallowly equal
 *
 * @example
 * ```typescript
 * shallowEqual({ a: 1 }, { a: 1 });        // true
 * shallowEqual({ a: 1 }, { a: 1, b: 2 });  // false
 * shallowEqual([1, 2], [1, 2]);            // true
 * ```
 */
export function shallowEqual<T>(a: T, b: T): boolean {
  if (strictEqual(a, b)) {
    return true;
  }

  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) {
    return false;
  }

  const keysA = Object.keys(a as object);
  const keysB = Object.keys(b as object);

  if (keysA.length !== keysB.length) {
    return false;
  }

  for (const key of keysA) {
    const aObj = a as Record<string, unknown>;
    const bObj = b as Record<string, unknown>;
    if (!Object.prototype.hasOwnProperty.call(bObj, key) || !strictEqual(aObj[key], bObj[key])) {
      return false;
    }
  }

  return true;
}

/**
 * Deep equality comparison.
 * Recursively compares nested objects and arrays.
 *
 * @param a - First value
 * @param b - Second value
 * @returns True if values are deeply equal
 *
 * @example
 * ```typescript
 * deepEqual({ a: { b: 1 } }, { a: { b: 1 } });  // true
 * deepEqual([1, [2, 3]], [1, [2, 3]]);          // true
 * ```
 */
export function deepEqual<T>(a: T, b: T): boolean {
  if (strictEqual(a, b)) {
    return true;
  }

  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) {
    return false;
  }

  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return false;
    }
    return a.every((item, index) => deepEqual(item, b[index]));
  }

  if (Array.isArray(a) !== Array.isArray(b)) {
    return false;
  }

  const keysA = Object.keys(a as object);
  const keysB = Object.keys(b as object);

  if (keysA.length !== keysB.length) {
    return false;
  }

  for (const key of keysA) {
    const aObj = a as Record<string, unknown>;
    const bObj = b as Record<string, unknown>;
    if (!Object.prototype.hasOwnProperty.call(bObj, key) || !deepEqual(aObj[key], bObj[key])) {
      return false;
    }
  }

  return true;
}

/**
 * Reference equality check.
 * Simply checks if two values reference the same object.
 *
 * @param a - First value
 * @param b - Second value
 * @returns True if values are the same reference
 */
export function referenceEqual<T>(a: T, b: T): boolean {
  return a === b;
}

/**
 * Creates an equality function that compares only specific keys.
 *
 * @param keys - Keys to compare
 * @returns Equality function
 *
 * @example
 * ```typescript
 * const compareById = keyEqual('id');
 * compareById({ id: 1, name: 'A' }, { id: 1, name: 'B' });  // true
 * ```
 */
export function keyEqual<T extends Record<string, unknown>>(
  ...keys: (keyof T)[]
): (a: T, b: T) => boolean {
  return (a: T, b: T) => {
    for (const key of keys) {
      if (!strictEqual(a[key], b[key])) {
        return false;
      }
    }
    return true;
  };
}
