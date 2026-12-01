import { describe, it, expect } from 'vitest';
import { Queue, PriorityQueue, BoundedQueue } from '../../../src/utils/queue';

describe('Queue', () => {
  it('should start empty', () => {
    const queue = new Queue<number>();
    expect(queue.isEmpty).toBe(true);
    expect(queue.size).toBe(0);
  });

  it('should enqueue and dequeue items', () => {
    const queue = new Queue<number>();
    queue.enqueue(1);
    queue.enqueue(2);
    queue.enqueue(3);

    expect(queue.size).toBe(3);
    expect(queue.dequeue()).toBe(1);
    expect(queue.dequeue()).toBe(2);
    expect(queue.dequeue()).toBe(3);
    expect(queue.isEmpty).toBe(true);
  });

  it('should peek at the front item', () => {
    const queue = new Queue<string>();
    queue.enqueue('first');
    queue.enqueue('second');

    expect(queue.peek()).toBe('first');
    expect(queue.size).toBe(2);
  });

  it('should return undefined when peeking or dequeuing empty queue', () => {
    const queue = new Queue<number>();
    expect(queue.peek()).toBeUndefined();
    expect(queue.dequeue()).toBeUndefined();
  });

  it('should clear the queue', () => {
    const queue = new Queue<number>();
    queue.enqueue(1);
    queue.enqueue(2);
    queue.clear();

    expect(queue.isEmpty).toBe(true);
    expect(queue.size).toBe(0);
  });

  it('should convert to array', () => {
    const queue = new Queue<number>();
    queue.enqueue(1);
    queue.enqueue(2);
    queue.enqueue(3);

    expect(queue.toArray()).toEqual([1, 2, 3]);
  });
});

describe('PriorityQueue', () => {
  it('should dequeue items by priority', () => {
    const pq = new PriorityQueue<string>();
    pq.enqueue('low', 10);
    pq.enqueue('high', 1);
    pq.enqueue('medium', 5);

    expect(pq.dequeue()).toBe('high');
    expect(pq.dequeue()).toBe('medium');
    expect(pq.dequeue()).toBe('low');
  });

  it('should handle equal priorities', () => {
    const pq = new PriorityQueue<number>();
    pq.enqueue(1, 1);
    pq.enqueue(2, 1);
    pq.enqueue(3, 1);

    expect(pq.size).toBe(3);
  });

  it('should peek at highest priority item', () => {
    const pq = new PriorityQueue<string>();
    pq.enqueue('low', 10);
    pq.enqueue('high', 1);

    expect(pq.peek()).toBe('high');
    expect(pq.size).toBe(2);
  });

  it('should return undefined when peeking or dequeuing empty queue', () => {
    const pq = new PriorityQueue<number>();
    expect(pq.peek()).toBeUndefined();
    expect(pq.dequeue()).toBeUndefined();
  });

  it('should clear the queue', () => {
    const pq = new PriorityQueue<number>();
    pq.enqueue(1, 1);
    pq.enqueue(2, 2);
    pq.clear();

    expect(pq.isEmpty).toBe(true);
  });

  it('should handle complex priority ordering', () => {
    const pq = new PriorityQueue<string>();
    pq.enqueue('a', 5);
    pq.enqueue('b', 3);
    pq.enqueue('c', 1);
    pq.enqueue('d', 4);
    pq.enqueue('e', 2);

    expect(pq.dequeue()).toBe('c');
    expect(pq.dequeue()).toBe('e');
    expect(pq.dequeue()).toBe('b');
    expect(pq.dequeue()).toBe('d');
    expect(pq.dequeue()).toBe('a');
  });

  it('should handle right child being smaller', () => {
    const pq = new PriorityQueue<number>();
    pq.enqueue(1, 10);
    pq.enqueue(2, 5);
    pq.enqueue(3, 3);
    pq.enqueue(4, 1);
    pq.enqueue(5, 2);
    
    expect(pq.dequeue()).toBe(4);
    expect(pq.dequeue()).toBe(5);
    expect(pq.dequeue()).toBe(3);
  });

  it('should trigger compact after many dequeues', () => {
    const q = new Queue<number>();
    for (let i = 0; i < 250; i++) {
      q.enqueue(i);
    }
    for (let i = 0; i < 150; i++) {
      q.dequeue();
    }
    expect(q.size).toBe(100);
  });
});

describe('BoundedQueue', () => {
  it('should drop oldest items when full', () => {
    const bq = new BoundedQueue<number>(3);
    bq.push(1);
    bq.push(2);
    bq.push(3);
    bq.push(4);

    expect(bq.toArray()).toEqual([2, 3, 4]);
  });

  it('should report size correctly', () => {
    const bq = new BoundedQueue<number>(3);
    expect(bq.size).toBe(0);

    bq.push(1);
    expect(bq.size).toBe(1);

    bq.push(2);
    bq.push(3);
    expect(bq.size).toBe(3);

    bq.push(4);
    expect(bq.size).toBe(3);
  });

  it('should report isFull correctly', () => {
    const bq = new BoundedQueue<number>(2);
    expect(bq.isFull).toBe(false);

    bq.push(1);
    expect(bq.isFull).toBe(false);

    bq.push(2);
    expect(bq.isFull).toBe(true);
  });

  it('should clear the queue', () => {
    const bq = new BoundedQueue<number>(3);
    bq.push(1);
    bq.push(2);
    bq.clear();

    expect(bq.isEmpty).toBe(true);
    expect(bq.toArray()).toEqual([]);
  });

  it('should list items in order before the buffer is full', () => {
    const bq = new BoundedQueue<number>(3);
    bq.push(1);
    bq.push(2);

    expect(bq.isFull).toBe(false);
    expect(bq.toArray()).toEqual([1, 2]);
  });

  it('should handle single item queue', () => {
    const bq = new BoundedQueue<number>(1);
    bq.push(1);
    bq.push(2);

    expect(bq.toArray()).toEqual([2]);
  });

  it('should return correct order when buffer has wrapped', () => {
    const bq = new BoundedQueue<number>(3);
    bq.push(1);
    bq.push(2);
    bq.push(3);
    bq.push(4);
    bq.push(5);

    expect(bq.toArray()).toEqual([3, 4, 5]);
  });
});
