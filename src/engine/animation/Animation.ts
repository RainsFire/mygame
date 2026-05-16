/**
 * 精灵动画 + 补间动画
 */

/** 精灵动画帧 */
export interface AnimationFrame {
  srcX: number;
  srcY: number;
  width: number;
  height: number;
  duration: number; // 毫秒
}

/** 精灵动画定义 */
export class SpriteAnimation {
  readonly name: string;
  readonly frames: AnimationFrame[];
  readonly loop: boolean;
  private currentFrame = 0;
  private elapsed = 0;
  private _finished = false;

  constructor(name: string, frames: AnimationFrame[], loop = true) {
    this.name = name;
    this.frames = frames;
    this.loop = loop;
  }

  get frame(): AnimationFrame {
    return this.frames[this.currentFrame];
  }

  get finished(): boolean { return this._finished; }

  update(dtMs: number): void {
    if (this._finished) return;
    this.elapsed += dtMs;
    const f = this.frame;
    if (this.elapsed >= f.duration) {
      this.elapsed -= f.duration;
      this.currentFrame++;
      if (this.currentFrame >= this.frames.length) {
        if (this.loop) {
          this.currentFrame = 0;
        } else {
          this.currentFrame = this.frames.length - 1;
          this._finished = true;
        }
      }
    }
  }

  reset(): void {
    this.currentFrame = 0;
    this.elapsed = 0;
    this._finished = false;
  }
}

/** 动画控制器 */
export class AnimationController {
  private animations = new Map<string, SpriteAnimation>();
  private current: SpriteAnimation | null = null;

  add(anim: SpriteAnimation): void {
    this.animations.set(anim.name, anim);
    if (!this.current) this.current = anim;
  }

  play(name: string): void {
    if (this.current?.name === name) return;
    const anim = this.animations.get(name);
    if (anim) {
      anim.reset();
      this.current = anim;
    }
  }

  get currentAnimation(): SpriteAnimation | null { return this.current; }
  get currentFrame(): AnimationFrame | null { return this.current?.frame ?? null; }

  update(dtMs: number): void {
    this.current?.update(dtMs);
  }
}

/** 补间动画 */
export type EaseFn = (t: number) => number;

export const Ease = {
  linear: (t: number) => t,
  quadIn: (t: number) => t * t,
  quadOut: (t: number) => t * (2 - t),
  quadInOut: (t: number) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
  cubicOut: (t: number) => (--t) * t * t + 1,
  backOut: (t: number) => { const s = 1.70158; return --t * t * ((s + 1) * t + s) + 1; },
  elasticOut: (t: number) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t - 0.075) * (2 * Math.PI) / 0.3) + 1;
  },
} as const;

export class Tween {
  private elapsed = 0;
  private _finished = false;

  constructor(
    private target: Record<string, number>,
    private properties: Record<string, number>,
    private duration: number,
    private ease: EaseFn = Ease.linear,
    private onComplete?: () => void,
  ) {}

  get finished(): boolean { return this._finished; }

  update(dt: number): void {
    if (this._finished) return;
    this.elapsed += dt;
    const t = Math.min(this.elapsed / this.duration, 1);
    const eased = this.ease(t);

    for (const [key, endVal] of Object.entries(this.properties)) {
      const startVal = (this.target as any)['_' + key + '_start'] ?? this.target[key];
      if (t <= 0.001) (this.target as any)['_' + key + '_start'] = this.target[key];
      this.target[key] = startVal + (endVal - startVal) * eased;
    }

    if (t >= 1) {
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