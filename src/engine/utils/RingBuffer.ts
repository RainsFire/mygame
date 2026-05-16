const DEFAULT_CAPACITY = 1000;

export class RingBuffer<T> implements Iterable<T> {
  private buffer: (T | undefined)[];
  private head = 0;
  private tail = 0;
  private count = 0;
  private _capacity: number;

  get capacity() { return this._capacity; }
  get size() { return this.count; }

  constructor(capacity: number = DEFAULT_CAPACITY) {
    this._capacity = Math.max(1, Math.floor(capacity));
    this.buffer = new Array(this._capacity);
  }

  push(value: T): void {
    this.buffer[this.tail] = value;
    this.tail = (this.tail + 1) % this._capacity;
    if (this.count < this._capacity) {
      this.count++;
    } else {
      this.head = (this.head + 1) % this._capacity;
    }
  }

  pop(): T | undefined {
    if (this.count === 0) return undefined;
    this.tail = (this.tail - 1 + this._capacity) % this._capacity;
    const val = this.buffer[this.tail];
    this.buffer[this.tail] = undefined;
    this.count--;
    return val;
  }

  peek(): T | undefined {
    if (this.count === 0) return undefined;
    const idx = (this.tail - 1 + this._capacity) % this._capacity;
    return this.buffer[idx];
  }

  at(index: number): T | undefined {
    if (index < 0 || index >= this.count) return undefined;
    return this.buffer[(this.head + index) % this._capacity];
  }

  clear(): void {
    this.buffer = new Array(this._capacity);
    this.head = 0;
    this.tail = 0;
    this.count = 0;
  }

  toArray(): T[] {
    const result: T[] = [];
    for (let i = 0; i < this.count; i++) {
      const val = this.buffer[(this.head + i) % this._capacity];
      if (val !== undefined) result.push(val);
    }
    return result;
  }

  *[Symbol.iterator](): Iterator<T> {
    for (let i = 0; i < this.count; i++) {
      const val = this.buffer[(this.head + i) % this._capacity];
      if (val !== undefined) yield val;
    }
  }
}