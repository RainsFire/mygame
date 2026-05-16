export class EventEmitter<Events extends string = string> {
  private listeners = new Map<string, Set<(...args: any[]) => void>>();

  on(event: Events, callback: (...args: any[]) => void): this {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(callback);
    return this;
  }

  once(event: Events, callback: (...args: any[]) => void): this {
    const wrapper = (...args: any[]) => {
      this.off(event, wrapper);
      callback(...args);
    };
    return this.on(event, wrapper);
  }

  off(event: Events, callback: (...args: any[]) => void): this {
    this.listeners.get(event)?.delete(callback);
    return this;
  }

  emit(event: Events, ...args: any[]): this {
    const set = this.listeners.get(event);
    if (!set) return this;
    for (const cb of set) {
      try {
        cb(...args);
      } catch {
        // 监听器错误不传播
      }
    }
    return this;
  }

  listenerCount(event: Events): number {
    return this.listeners.get(event)?.size ?? 0;
  }

  removeAllListeners(event?: Events): this {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
    return this;
  }
}