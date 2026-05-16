export class ObjectPool<T> {
  private pool: T[] = [];
  private factory: () => T;
  private reset: (obj: T) => void;
  readonly maxSize: number;

  get available() { return this.pool.length; }

  constructor(factory: () => T, reset: (obj: T) => void, initialSize: number = 0) {
    this.factory = factory;
    this.reset = reset;
    this.maxSize = Math.max(initialSize, 1);
    for (let i = 0; i < initialSize; i++) {
      this.pool.push(this.factory());
    }
  }

  get(): T {
    if (this.pool.length > 0) {
      return this.pool.pop()!;
    }
    return this.factory();
  }

  release(obj: T): void {
    if (this.pool.length >= this.maxSize) return;
    this.reset(obj);
    this.pool.push(obj);
  }

  expand(count: number): void {
    for (let i = 0; i < count; i++) {
      if (this.pool.length >= this.maxSize + count) break;
      this.pool.push(this.factory());
    }
  }

  clear(): void {
    this.pool.length = 0;
  }
}