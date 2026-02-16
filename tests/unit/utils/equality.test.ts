import { describe, it, expect, beforeEach } from 'vitest';
import {
  strictEqual,
  shallowEqual,
  deepEqual,
  referenceEqual,
  keyEqual,
} from '../../../src/utils/equality';

describe('equality', () => {
  describe('strictEqual', () => {
    it('should return true for equal primitives', () => {
      expect(strictEqual(1, 1)).toBe(true);
      expect(strictEqual('a', 'a')).toBe(true);
      expect(strictEqual(true, true)).toBe(true);
    });

    it('should return false for different primitives', () => {
      expect(strictEqual(1, 2)).toBe(false);
      expect(strictEqual('a', 'b')).toBe(false);
      expect(strictEqual(true, false)).toBe(false);
    });

    it('should handle NaN correctly', () => {
      expect(strictEqual(NaN, NaN)).toBe(true);
    });

    it('should handle -0 and +0 correctly', () => {
      expect(strictEqual(-0, +0)).toBe(false);
      expect(strictEqual(0, 0)).toBe(true);
    });

    it('should return false for different object references', () => {
      const a = { x: 1 };
      const b = { x: 1 };
      expect(strictEqual(a, b)).toBe(false);
      expect(strictEqual(a, a)).toBe(true);
    });
  });

  describe('shallowEqual', () => {
    it('should return true for identical primitives', () => {
      expect(shallowEqual(1, 1)).toBe(true);
      expect(shallowEqual('a', 'a')).toBe(true);
    });

    it('should return true for shallowly equal objects', () => {
      expect(shallowEqual({ a: 1 }, { a: 1 })).toBe(true);
      expect(shallowEqual({ a: 1, b: 2 }, { a: 1, b: 2 })).toBe(true);
    });

    it('should return false for objects with different keys', () => {
      expect(shallowEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    });

    it('should return false for objects with different values', () => {
      expect(shallowEqual({ a: 1 }, { a: 2 })).toBe(false);
    });

    it('should return true for shallowly equal arrays', () => {
      expect(shallowEqual([1, 2], [1, 2])).toBe(true);
    });

    it('should return false for arrays with different values', () => {
      expect(shallowEqual([1, 2], [1, 3])).toBe(false);
    });

    it('should not do deep comparison', () => {
      expect(shallowEqual({ a: { b: 1 } }, { a: { b: 1 } })).toBe(false);
    });

    it('should handle null and undefined', () => {
      expect(shallowEqual(null, null)).toBe(true);
      expect(shallowEqual(undefined, undefined)).toBe(true);
      expect(shallowEqual(null, undefined)).toBe(false);
    });
  });

  describe('deepEqual', () => {
    it('should return true for deeply equal objects', () => {
      expect(deepEqual({ a: { b: 1 } }, { a: { b: 1 } })).toBe(true);
      expect(deepEqual({ a: [1, 2] }, { a: [1, 2] })).toBe(true);
    });

    it('should return false for deeply different objects', () => {
      expect(deepEqual({ a: { b: 1 } }, { a: { b: 2 } })).toBe(false);
    });

    it('should handle nested arrays', () => {
      expect(deepEqual([1, [2, 3]], [1, [2, 3]])).toBe(true);
      expect(deepEqual([1, [2, 3]], [1, [2, 4]])).toBe(false);
    });

    it('should return false for arrays with different lengths', () => {
      expect(deepEqual([1, 2], [1])).toBe(false);
      expect(deepEqual([1], [1, 2])).toBe(false);
    });

    it('should handle null values in objects', () => {
      expect(deepEqual({ a: null }, { a: null })).toBe(true);
    });

    it('should return false for array vs non-array', () => {
      expect(deepEqual([1, 2], { 0: 1, 1: 2 })).toBe(false);
      expect(deepEqual({ 0: 1, 1: 2 }, [1, 2])).toBe(false);
    });

    it('should return false for objects with different number of keys', () => {
      expect(deepEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
      expect(deepEqual({ a: 1, b: 2 }, { a: 1 })).toBe(false);
    });
  });

  describe('referenceEqual', () => {
    it('should return true for same reference', () => {
      const obj = { x: 1 };
      expect(referenceEqual(obj, obj)).toBe(true);
    });

    it('should return false for different references', () => {
      expect(referenceEqual({ x: 1 }, { x: 1 })).toBe(false);
    });
  });

  describe('keyEqual', () => {
    it('should compare only specified keys', () => {
      const compareById = keyEqual<{ id: number; name: string }>('id');
      expect(compareById({ id: 1, name: 'A' }, { id: 1, name: 'B' })).toBe(true);
      expect(compareById({ id: 1, name: 'A' }, { id: 2, name: 'A' })).toBe(false);
    });

    it('should compare multiple keys', () => {
      const compareByIdAndName = keyEqual<{ id: number; name: string; age: number }>(
        'id',
        'name'
      );
      expect(
        compareByIdAndName({ id: 1, name: 'A', age: 20 }, { id: 1, name: 'A', age: 30 })
      ).toBe(true);
      expect(
        compareByIdAndName({ id: 1, name: 'A', age: 20 }, { id: 1, name: 'B', age: 20 })
      ).toBe(false);
    });
  });
});
