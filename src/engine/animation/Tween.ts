type EaseFn = (t: number) => number;

export class Tween {
  private elapsed = 0;
  private _finished = false;
  private startValues: Record<string, number> = {};

  constructor(
    private target: Record<string, number>,
    private properties: Record<string, number>,
    private duration: number,
    private ease: EaseFn = (t) => t,
    private onComplete?: () => void,
    private delay: number = 0,
  ) {
    for (const key of Object.keys(properties)) {
      this.startValues[key] = target[key];
    }
  }

  get finished() { return this._finished; }

  update(dt: number): void {
    if (this._finished) return;
    this.elapsed += dt;
    if (this.elapsed < this.delay) return;

    const activeTime = this.elapsed - this.delay;
    const t = Math.min(activeTime / this.duration, 1);
    const eased = this.ease(t);

    for (const [key, endVal] of Object.entries(this.properties)) {
      this.target[key] = this.startValues[key] + (endVal - this.startValues[key]) * eased;
    }

    if (t >= 1) {
      // 确保精确到达目标值
      for (const [key, endVal] of Object.entries(this.properties)) {
        this.target[key] = endVal;
      }
      this._finished = true;
      this.onComplete?.();
    }
  }
}

export class TweenManager {
  private tweens: Tween[] = [];

  add(tween: Tween): Tween {
    this.tweens.push(tween);
    return tween;
  }

  update(dt: number): void {
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      this.tweens[i].update(dt);
      if (this.tweens[i].finished) {
        this.tweens.splice(i, 1);
      }
    }
  }

  clear(): void {
    this.tweens.length = 0;
  }
}