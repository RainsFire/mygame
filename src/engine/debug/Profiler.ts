export interface ProfilerConfig {
  historySize?: number;
}

interface FrameRecord {
  frameTime: number;
  timestamp: number;
}

interface SectionRecord {
  startTime: number;
  totalTime: number;
  callCount: number;
}

export class Profiler {
  private historySize: number;
  private _frameHistory: FrameRecord[] = [];
  private sections = new Map<string, SectionRecord>();
  private _currentFrameTime = 0;

  get currentFrameTime() { return this._currentFrameTime; }
  get currentFPS() {
    return this._currentFrameTime > 0 ? 1000 / this._currentFrameTime : 0;
  }
  get averageFPS() {
    if (this._frameHistory.length === 0) return 0;
    const avgFrameTime = this.averageFrameTime;
    return avgFrameTime > 0 ? 1000 / avgFrameTime : 0;
  }
  get averageFrameTime() {
    if (this._frameHistory.length === 0) return 0;
    let sum = 0;
    for (const f of this._frameHistory) sum += f.frameTime;
    return sum / this._frameHistory.length;
  }
  get frameHistory() { return this._frameHistory; }
  get memoryUsage() {
    // Estimate memory: use performance.memory if available (Chrome only)
    if (typeof performance !== 'undefined' && (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory) {
      return (performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize;
    }
    return 0;
  }

  constructor(config?: ProfilerConfig) {
    this.historySize = config?.historySize ?? 60;
  }

  recordFrame(frameTimeMs: number): void {
    this._currentFrameTime = frameTimeMs;
    this._frameHistory.push({
      frameTime: frameTimeMs,
      timestamp: performance.now(),
    });
    while (this._frameHistory.length > this.historySize) {
      this._frameHistory.shift();
    }
  }

  beginSection(name: string): void {
    const existing = this.sections.get(name);
    if (existing) {
      existing.startTime = performance.now();
    } else {
      this.sections.set(name, {
        startTime: performance.now(),
        totalTime: 0,
        callCount: 0,
      });
    }
  }

  endSection(name: string): void {
    const section = this.sections.get(name);
    if (!section || section.startTime === 0) return;
    const elapsed = performance.now() - section.startTime;
    section.totalTime += elapsed;
    section.callCount++;
    section.startTime = 0;
  }

  getSectionTime(name: string): number {
    const section = this.sections.get(name);
    return section?.totalTime ?? 0;
  }

  getStats(): {
    fps: number;
    avgFrameTime: number;
    minFrameTime: number;
    maxFrameTime: number;
    frameCount: number;
  } {
    if (this._frameHistory.length === 0) {
      return { fps: 0, avgFrameTime: 0, minFrameTime: 0, maxFrameTime: 0, frameCount: 0 };
    }
    let min = Infinity, max = 0, sum = 0;
    for (const f of this._frameHistory) {
      min = Math.min(min, f.frameTime);
      max = Math.max(max, f.frameTime);
      sum += f.frameTime;
    }
    return {
      fps: this.averageFPS,
      avgFrameTime: sum / this._frameHistory.length,
      minFrameTime: min,
      maxFrameTime: max,
      frameCount: this._frameHistory.length,
    };
  }

  reset(): void {
    this._frameHistory = [];
    this._currentFrameTime = 0;
    this.sections.clear();
  }
}