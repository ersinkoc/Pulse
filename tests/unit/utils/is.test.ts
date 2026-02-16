import { describe, it, expect } from 'vitest';
import {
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
  getType,
  isBrowser,
  isNode,
  isWebWorker,
} from '../../../src/utils/is';

describe('is', () => {
  describe('isFunction', () => {
    it('should return true for functions', () => {
      expect(isFunction(() => {})).toBe(true);
      expect(isFunction(function () {})).toBe(true);
      expect(isFunction(async () => {})).toBe(true);
    });

    it('should return false for non-functions', () => {
      expect(isFunction('string')).toBe(false);
      expect(isFunction(123)).toBe(false);
      expect(isFunction(null)).toBe(false);
    });
  });

  describe('isObject', () => {
    it('should return true for objects', () => {
      expect(isObject({})).toBe(true);
      expect(isObject([])).toBe(true);
    });

    it('should return false for null and primitives', () => {
      expect(isObject(null)).toBe(false);
      expect(isObject(123)).toBe(false);
      expect(isObject('string')).toBe(false);
      expect(isObject(() => {})).toBe(false);
    });
  });

  describe('isPlainObject', () => {
    it('should return true for plain objects', () => {
      expect(isPlainObject({})).toBe(true);
      expect(isPlainObject({ a: 1 })).toBe(true);
      expect(isPlainObject(Object.create(null))).toBe(true);
    });

    it('should return false for non-plain objects', () => {
      expect(isPlainObject([])).toBe(false);
      expect(isPlainObject(new Date())).toBe(false);
      expect(isPlainObject(() => {})).toBe(false);
    });
  });

  describe('isArray', () => {
    it('should return true for arrays', () => {
      expect(isArray([])).toBe(true);
      expect(isArray([1, 2, 3])).toBe(true);
    });

    it('should return false for non-arrays', () => {
      expect(isArray({})).toBe(false);
      expect(isArray('string')).toBe(false);
    });
  });

  describe('isPromise', () => {
    it('should return true for promises', () => {
      expect(isPromise(Promise.resolve())).toBe(true);
      expect(isPromise({ then: () => {} })).toBe(true);
    });

    it('should return false for non-promises', () => {
      expect(isPromise({})).toBe(false);
      expect(isPromise(() => {})).toBe(false);
    });
  });

  describe('isString', () => {
    it('should return true for strings', () => {
      expect(isString('hello')).toBe(true);
      expect(isString('')).toBe(true);
    });

    it('should return false for non-strings', () => {
      expect(isString(123)).toBe(false);
      expect(isString(null)).toBe(false);
    });
  });

  describe('isNumber', () => {
    it('should return true for numbers', () => {
      expect(isNumber(123)).toBe(true);
      expect(isNumber(0)).toBe(true);
      expect(isNumber(-5)).toBe(true);
    });

    it('should return false for NaN', () => {
      expect(isNumber(NaN)).toBe(false);
    });

    it('should return false for non-numbers', () => {
      expect(isNumber('123')).toBe(false);
      expect(isNumber(null)).toBe(false);
    });
  });

  describe('isBoolean', () => {
    it('should return true for booleans', () => {
      expect(isBoolean(true)).toBe(true);
      expect(isBoolean(false)).toBe(true);
    });

    it('should return false for non-booleans', () => {
      expect(isBoolean(1)).toBe(false);
      expect(isBoolean('true')).toBe(false);
    });
  });

  describe('isNull', () => {
    it('should return true for null', () => {
      expect(isNull(null)).toBe(true);
    });

    it('should return false for undefined', () => {
      expect(isNull(undefined)).toBe(false);
    });
  });

  describe('isUndefined', () => {
    it('should return true for undefined', () => {
      expect(isUndefined(undefined)).toBe(true);
      expect(isUndefined(void 0)).toBe(true);
    });

    it('should return false for null', () => {
      expect(isUndefined(null)).toBe(false);
    });
  });

  describe('isNullOrUndefined', () => {
    it('should return true for null and undefined', () => {
      expect(isNullOrUndefined(null)).toBe(true);
      expect(isNullOrUndefined(undefined)).toBe(true);
    });

    it('should return false for other values', () => {
      expect(isNullOrUndefined(0)).toBe(false);
      expect(isNullOrUndefined('')).toBe(false);
    });
  });

  describe('isSymbol', () => {
    it('should return true for symbols', () => {
      expect(isSymbol(Symbol())).toBe(true);
      expect(isSymbol(Symbol('test'))).toBe(true);
    });

    it('should return false for non-symbols', () => {
      expect(isSymbol('symbol')).toBe(false);
    });
  });

  describe('isError', () => {
    it('should return true for errors', () => {
      expect(isError(new Error())).toBe(true);
      expect(isError(new TypeError())).toBe(true);
    });

    it('should return false for non-errors', () => {
      expect(isError('error')).toBe(false);
      expect(isError({ message: 'error' })).toBe(false);
    });
  });

  describe('isIterable', () => {
    it('should return true for iterables', () => {
      expect(isIterable([])).toBe(true);
      expect(isIterable('string')).toBe(true);
      expect(isIterable(new Map())).toBe(true);
      expect(isIterable(new Set())).toBe(true);
    });

    it('should return false for non-iterables', () => {
      expect(isIterable(123)).toBe(false);
      expect(isIterable(null)).toBe(false);
    });
  });

  describe('getType', () => {
    it('should return correct type names', () => {
      expect(getType(null)).toBe('null');
      expect(getType(undefined)).toBe('undefined');
      expect(getType([])).toBe('array');
      expect(getType(Promise.resolve())).toBe('promise');
      expect(getType(() => {})).toBe('function');
      expect(getType(123)).toBe('number');
      expect(getType('string')).toBe('string');
      expect(getType({})).toBe('object');
    });
  });

  describe('isBrowser', () => {
    it('should return false in Node.js', () => {
      expect(isBrowser()).toBe(false);
    });
  });

  describe('isNode', () => {
    it('should return true in Node.js', () => {
      expect(isNode()).toBe(true);
    });
  });

  describe('isWebWorker', () => {
    it('should return false in Node.js', () => {
      expect(isWebWorker()).toBe(false);
    });

    it('should return true when self.importScripts is a function', () => {
      const originalSelf = global.self;
      (global as any).self = {
        importScripts: () => {},
      };
      expect(isWebWorker()).toBe(true);
      (global as any).self = originalSelf;
    });
  });

  describe('isAsyncIterable', () => {
    it('should return true for async iterables', () => {
      const asyncIterable = {
        [Symbol.asyncIterator]: async function* () {
          yield 1;
        },
      };
      expect(isAsyncIterable(asyncIterable)).toBe(true);
    });

    it('should return false for non-async iterables', () => {
      expect(isAsyncIterable({})).toBe(false);
      expect(isAsyncIterable(null)).toBe(false);
      expect(isAsyncIterable(undefined)).toBe(false);
    });
  });
});
