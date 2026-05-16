import { ResourceLoadState } from './types.js';
import type { ResourceState } from './types.js';

export class ResourceManager {
  private resources = new Map<string, ResourceState>();
  private maxMemoryBytes: number;
  private _memoryUsageBytes = 0;
  private accessOrder: string[] = [];

  get memoryUsageBytes() { return this._memoryUsageBytes; }
  get loadedCount() {
    let count = 0;
    for (const r of this.resources.values()) {
      if (r.state === ResourceLoadState.LOADED) count++;
    }
    return count;
  }

  constructor(maxMemoryMB: number = 100) {
    this.maxMemoryBytes = maxMemoryMB * 1024 * 1024;
  }

  register(name: string, url: string, type: 'texture' | 'audio' | 'json' | 'atlas'): void {
    this.resources.set(name, {
      name,
      url,
      state: ResourceLoadState.UNLOADED,
      type,
      refCount: 0,
      memoryBytes: 0,
      lastAccessTime: 0,
      error: null,
    });
  }

  _simulateLoad(name: string, success: boolean, error?: string, memoryBytes?: number): void {
    const res = this.resources.get(name);
    if (!res) return;

    if (success) {
      const mem = memoryBytes ?? 0;
      res.state = ResourceLoadState.LOADED;
      res.refCount = 1;
      res.memoryBytes = mem;
      res.lastAccessTime = Date.now();
      this._memoryUsageBytes += mem;
      this.accessOrder.push(name);

      // LRU eviction
      while (this._memoryUsageBytes > this.maxMemoryBytes && this.accessOrder.length > 0) {
        const oldest = this.accessOrder.shift()!;
        const oldRes = this.resources.get(oldest);
        if (oldRes && oldRes.state === ResourceLoadState.LOADED) {
          this._memoryUsageBytes -= oldRes.memoryBytes;
          oldRes.state = ResourceLoadState.UNLOADED;
          oldRes.refCount = 0;
          oldRes.memoryBytes = 0;
        }
      }
    } else {
      res.state = ResourceLoadState.ERROR;
      res.error = error ?? 'Unknown error';
    }
  }

  unload(name: string): void {
    const res = this.resources.get(name);
    if (!res) return;
    res.refCount = Math.max(0, res.refCount - 1);
    if (res.refCount === 0 && res.state === ResourceLoadState.LOADED) {
      this._memoryUsageBytes -= res.memoryBytes;
      res.state = ResourceLoadState.UNLOADED;
      res.memoryBytes = 0;
      this.accessOrder = this.accessOrder.filter(n => n !== name);
    }
  }

  isLoaded(name: string): boolean {
    return this.resources.get(name)?.state === ResourceLoadState.LOADED;
  }

  getState(name: string): ResourceState | null {
    return this.resources.get(name) ?? null;
  }

  getByType(type: 'texture' | 'audio' | 'json' | 'atlas'): ResourceState[] {
    const result: ResourceState[] = [];
    for (const r of this.resources.values()) {
      if (r.type === type) result.push(r);
    }
    return result;
  }

  clear(): void {
    this.resources.clear();
    this._memoryUsageBytes = 0;
    this.accessOrder.length = 0;
  }
}