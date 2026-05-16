export type UpdateCallback = (dt: number) => void;

export class GameLoop {
  private lastTime = 0;
  private _running = false;
  private _paused = false;
  private _fps = 0;
  private frameCount = 0;
  private fpsAccumulator = 0;
  private fixedAccumulator = 0;
  private readonly fixedTimestep = 1 / 60;

  private fixedUpdateCallbacks: UpdateCallback[] = [];
  private updateCallbacks: UpdateCallback[] = [];
  private renderCallbacks: UpdateCallback[] = [];

  get running() { return this._running; }
  get paused() { return this._paused; }
  get fps() { return this._fps; }

  onFixedUpdate(cb: UpdateCallback): this {
    this.fixedUpdateCallbacks.push(cb);
    return this;
  }

  onUpdate(cb: UpdateCallback): this {
    this.updateCallbacks.push(cb);
    return this;
  }

  onRender(cb: UpdateCallback): this {
    this.renderCallbacks.push(cb);
    return this;
  }

  start(): void {
    if (this._running) return;
    this._running = true;
    this.lastTime = performance.now();
  }

  stop(): void {
    this._running = false;
  }

  pause(): void {
    this._paused = true;
  }

  resume(): void {
    this._paused = false;
    this.lastTime = performance.now();
  }

  /** 手动驱动一帧（测试用） */
  _tick(now: number): void {
    if (!this._running) return;

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.1);

    // FPS
    this.frameCount++;
    this.fpsAccumulator += dt;
    if (this.fpsAccumulator >= 1) {
      this._fps = this.frameCount;
      this.frameCount = 0;
      this.fpsAccumulator = 0;
    }

    if (this._paused) return;

    // 固定步长更新
    this.fixedAccumulator += dt;
    while (this.fixedAccumulator >= this.fixedTimestep) {
      for (const cb of this.fixedUpdateCallbacks) cb(this.fixedTimestep);
      this.fixedAccumulator -= this.fixedTimestep;
    }

    // 可变步长更新
    for (const cb of this.updateCallbacks) cb(dt);

    // 渲染
    for (const cb of this.renderCallbacks) cb(dt);
  }
}