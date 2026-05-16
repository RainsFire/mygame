import type { DebugState } from './types.js';

export class DebugController {
  private _state: DebugState = {
    showColliders: false,
    showFPS: false,
    showProfiler: false,
    inspectedEntity: null,
  };

  private listeners: ((key: string) => void)[] = [];

  get state(): DebugState {
    return this._state;
  }

  setDebugFlags(flags: Partial<DebugState>): void {
    for (const [key, value] of Object.entries(flags)) {
      if (key in this._state) {
        (this._state as unknown as Record<string, unknown>)[key] = value;
        this.notifyListeners(key);
      }
    }
  }

  inspectEntity(id: string): void {
    this._state.inspectedEntity = id;
    this.notifyListeners('inspectedEntity');
  }

  clearInspection(): void {
    this._state.inspectedEntity = null;
    this.notifyListeners('inspectedEntity');
  }

  toggleColliders(): void {
    this._state.showColliders = !this._state.showColliders;
    this.notifyListeners('showColliders');
  }

  toggleFPS(): void {
    this._state.showFPS = !this._state.showFPS;
    this.notifyListeners('showFPS');
  }

  toggleProfiler(): void {
    this._state.showProfiler = !this._state.showProfiler;
    this.notifyListeners('showProfiler');
  }

  getState(): DebugState {
    return { ...this._state };
  }

  reset(): void {
    this._state = {
      showColliders: false,
      showFPS: false,
      showProfiler: false,
      inspectedEntity: null,
    };
  }

  onChange(listener: (key: string) => void): () => void {
    this.listeners.push(listener);
    return () => {
      const idx = this.listeners.indexOf(listener);
      if (idx >= 0) this.listeners.splice(idx, 1);
    };
  }

  private notifyListeners(key: string): void {
    for (const listener of this.listeners) {
      listener(key);
    }
  }
}
