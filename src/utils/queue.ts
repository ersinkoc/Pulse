/**
 * @fileoverview Queue data structures
 * @module @oxog/pulse/utils/queue
 */

/**
 * Simple FIFO queue implementation.
 *
 * @typeParam T - Type of items in the queue
 *
 * @example
 * ```typescript
 * const queue = new Queue<number>();
 * queue.enqueue(1);
 * queue.enqueue(2);
 * queue.dequeue();  // 1
 * queue.peek();     // 2
 * ```
 */
export class Queue<T> {
  private items: T[] = [];
  private head = 0;

  /**
   * Number of items in the queue.
   */
  get size(): number {
    return this.items.length - this.head;
  }

  /**
   * Whether the queue is empty.
   */
  get isEmpty(): boolean {
    return this.size === 0;
  }

  /**
   * Add an item to the end of the queue.
   *
   * @param item - Item to add
   */
  enqueue(item: T): void {
    this.items.push(item);
  }

  /**
   * Remove and return the item at the front of the queue.
   *
   * @returns The front item, or undefined if queue is empty
   */
  dequeue(): T | undefined {
    if (this.isEmpty) {
      return undefined;
    }

    const item = this.items[this.head];
    this.items[this.head] = undefined as T;
    this.head++;

    if (this.head > 100 && this.head > this.items.length / 2) {
      this.compact();
    }

    return item;
  }

  /**
   * Look at the front item without removing it.
   *
   * @returns The front item, or undefined if queue is empty
   */
  peek(): T | undefined {
    if (this.isEmpty) {
      return undefined;
    }
    return this.items[this.head];
  }

  /**
   * Remove all items from the queue.
   */
  clear(): void {
    this.items = [];
    this.head = 0;
  }

  /**
   * Convert queue to an array.
   *
   * @returns Array of queue items in order
   */
  toArray(): T[] {
    return this.items.slice(this.head);
  }

  private compact(): void {
    this.items = this.items.slice(this.head);
    this.head = 0;
  }
}

/**
 * Priority queue implementation using a binary heap.
 * Lower priority values are dequeued first.
 *
 * @typeParam T - Type of items in the queue
 *
 * @example
 * ```typescript
 * const pq = new PriorityQueue<string>();
 * pq.enqueue('low', 10);
 * pq.enqueue('high', 1);
 * pq.dequeue();  // 'high'
 * ```
 */
export class PriorityQueue<T> {
  private heap: Array<{ item: T; priority: number }> = [];

  /**
   * Number of items in the queue.
   */
  get size(): number {
    return this.heap.length;
  }

  /**
   * Whether the queue is empty.
   */
  get isEmpty(): boolean {
    return this.heap.length === 0;
  }

  /**
   * Add an item with a priority.
   * Lower priority values are dequeued first.
   *
   * @param item - Item to add
   * @param priority - Priority value (lower = higher priority)
   */
  enqueue(item: T, priority: number): void {
    this.heap.push({ item, priority });
    this.bubbleUp(this.heap.length - 1);
  }

  /**
   * Remove and return the highest priority item.
   *
   * @returns The highest priority item, or undefined if empty
   */
  dequeue(): T | undefined {
    if (this.isEmpty) {
      return undefined;
    }

    const top = this.heap[0]!;
    const last = this.heap.pop();

    if (this.heap.length > 0 && last !== undefined) {
      this.heap[0] = last;
      this.bubbleDown(0);
    }

    return top.item;
  }

  /**
   * Look at the highest priority item without removing it.
   *
   * @returns The highest priority item, or undefined if empty
   */
  peek(): T | undefined {
    if (this.isEmpty) {
      return undefined;
    }
    return this.heap[0]!.item;
  }

  /**
   * Clear all items from the queue.
   */
  clear(): void {
    this.heap = [];
  }

  private bubbleUp(index: number): void {
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      if (this.heap[parentIndex]!.priority <= this.heap[index]!.priority) {
        break;
      }
      this.swap(parentIndex, index);
      index = parentIndex;
    }
  }

  private bubbleDown(index: number): void {
    while (true) {
      const leftChild = 2 * index + 1;
      const rightChild = 2 * index + 2;
      let smallest = index;

      if (
        leftChild < this.heap.length &&
        this.heap[leftChild]!.priority < this.heap[smallest]!.priority
      ) {
        smallest = leftChild;
      }

      if (
        rightChild < this.heap.length &&
        this.heap[rightChild]!.priority < this.heap[smallest]!.priority
      ) {
        smallest = rightChild;
      }

      if (smallest === index) {
        break;
      }

      this.swap(index, smallest);
      index = smallest;
    }
  }

  private swap(i: number, j: number): void {
    const temp = this.heap[i]!;
    this.heap[i] = this.heap[j]!;
    this.heap[j] = temp;
  }
}

/**
 * Bounded queue that drops oldest items when full.
 *
 * @typeParam T - Type of items in the queue
 *
 * @example
 * ```typescript
 * const bq = new BoundedQueue<number>(3);
 * bq.push(1);
 * bq.push(2);
 * bq.push(3);
 * bq.push(4);  // 1 is dropped
 * bq.toArray();  // [2, 3, 4]
 * ```
 */
export class BoundedQueue<T> {
  private items: T[];
  private writeIndex = 0;
  private count = 0;

  /**
   * Creates a bounded queue.
   *
   * @param maxSize - Maximum number of items
   */
  constructor(private readonly maxSize: number) {
    this.items = new Array<T>(maxSize);
  }

  /**
   * Number of items currently in the queue.
   */
  get size(): number {
    return this.count;
  }

  /**
   * Whether the queue is empty.
   */
  get isEmpty(): boolean {
    return this.count === 0;
  }

  /**
   * Whether the queue is full.
   */
  get isFull(): boolean {
    return this.count === this.maxSize;
  }

  /**
   * Add an item, potentially dropping the oldest if full.
   *
   * @param item - Item to add
   */
  push(item: T): void {
    this.items[this.writeIndex] = item;
    this.writeIndex = (this.writeIndex + 1) % this.maxSize;
    if (this.count < this.maxSize) {
      this.count++;
    }
  }

  /**
   * Get items as an array (oldest first).
   *
   * @returns Array of items in order
   */
  toArray(): T[] {
    if (this.count === 0) {
      return [];
    }

    const result: T[] = [];
    let index = this.count < this.maxSize ? 0 : this.writeIndex;

    for (let i = 0; i < this.count; i++) {
      result.push(this.items[index] as T);
      index = (index + 1) % this.maxSize;
    }

    return result;
  }

  /**
   * Clear all items.
   */
  clear(): void {
    this.items = new Array<T>(this.maxSize);
    this.writeIndex = 0;
    this.count = 0;
  }
}
