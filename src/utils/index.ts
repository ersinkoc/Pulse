/**
 * @fileoverview Internal utilities barrel export
 * @module @oxog/pulse/utils
 */

export {
  strictEqual,
  shallowEqual,
  deepEqual,
  referenceEqual,
  keyEqual,
} from './equality';

export { Queue, PriorityQueue, BoundedQueue } from './queue';

export {
  isFunction,
  isObject,
  isPlainObject,
  isArray,
  isPromise,
  isString,
  isNumber,
  isBoolean,
  isNull,
  isUndefined,
  isNullOrUndefined,
  isSymbol,
  isError,
  isIterable,
  isAsyncIterable,
  isBrowser,
  isNode,
  isWebWorker,
  getType,
} from './is';
