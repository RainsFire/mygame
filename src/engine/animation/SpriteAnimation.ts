import { AnimationLoopMode } from './types.js';
import type { AnimationFrame } from './types.js';

export class SpriteAnimation {
  readonly name: string;
  readonly frames: AnimationFrame[];
  readonly loop: AnimationLoopMode;
  private currentFrame = 0;
  private elapsed = 0;
  private _finished = false;

  get currentFrameIndex() { return this.currentFrame; }
  get finished() { return this._finished; }
  get frame() { return this.frames[this.currentFrame]; }

  constructor(name: string, frames: AnimationFrame[], loop: AnimationLoopMode = AnimationLoopMode.LOOP) {
    this.name = name;
    this.frames = frames;
    this.loop = loop;
  }

  update(dtMs: number): void {
    if (this._finished) return;
    this.elapsed += dtMs;
    while (this.elapsed >= this.frame.duration) {
      this.elapsed -= this.frame.duration;
      this.currentFrame++;
      if (this.currentFrame >= this.frames.length) {
        if (this.loop === AnimationLoopMode.LOOP) {
          this.currentFrame = 0;
        } else {
          this.currentFrame = this.frames.length - 1;
          this._finished = true;
          return;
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

export class AnimationController {
  private animations = new Map<string, SpriteAnimation>();
  private current: SpriteAnimation | null = null;

  get currentName() { return this.current?.name ?? null; }
  get currentFrameIndex() { return this.current?.currentFrameIndex ?? 0; }
  get currentFrame() { return this.current?.frame ?? null; }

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

  update(dtMs: number): void {
    this.current?.update(dtMs);
  }
}