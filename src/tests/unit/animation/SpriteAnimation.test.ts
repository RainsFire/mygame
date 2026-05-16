import { describe, it, expect, beforeEach } from 'vitest';
import { SpriteAnimation, AnimationController } from '../../../engine/animation/SpriteAnimation.js';
import { AnimationLoopMode } from '../../../engine/animation/types.js';

describe('SpriteAnimation', () => {
  it('创建 — 基本属性', () => {
    const anim = new SpriteAnimation('walk', [
      { srcX: 0, srcY: 0, width: 32, height: 32, duration: 100 },
      { srcX: 32, srcY: 0, width: 32, height: 32, duration: 100 },
    ]);
    expect(anim.name).toBe('walk');
    expect(anim.finished).toBe(false);
  });

  it('update — 帧推进', () => {
    const anim = new SpriteAnimation('idle', [
      { srcX: 0, srcY: 0, width: 32, height: 32, duration: 50 },
      { srcX: 32, srcY: 0, width: 32, height: 32, duration: 50 },
      { srcX: 64, srcY: 0, width: 32, height: 32, duration: 50 },
    ]);
    anim.update(50);
    expect(anim.currentFrameIndex).toBe(1);
  });

  it('update — 循环播放', () => {
    const anim = new SpriteAnimation('walk', [
      { srcX: 0, srcY: 0, width: 32, height: 32, duration: 100 },
      { srcX: 32, srcY: 0, width: 32, height: 32, duration: 100 },
    ], AnimationLoopMode.LOOP);
    anim.update(200);
    expect(anim.currentFrameIndex).toBe(0);
    expect(anim.finished).toBe(false);
  });

  it('update — 单次播放结束', () => {
    const anim = new SpriteAnimation('jump', [
      { srcX: 0, srcY: 0, width: 32, height: 32, duration: 100 },
    ], AnimationLoopMode.ONCE);
    anim.update(100);
    expect(anim.finished).toBe(true);
  });

  it('reset — 重置动画', () => {
    const anim = new SpriteAnimation('walk', [
      { srcX: 0, srcY: 0, width: 32, height: 32, duration: 100 },
    ]);
    anim.update(50);
    anim.reset();
    expect(anim.currentFrameIndex).toBe(0);
    expect(anim.finished).toBe(false);
  });
});

describe('AnimationController', () => {
  let ctrl: AnimationController;

  beforeEach(() => {
    ctrl = new AnimationController();
    ctrl.add(new SpriteAnimation('idle', [
      { srcX: 0, srcY: 0, width: 32, height: 32, duration: 100 },
    ]));
    ctrl.add(new SpriteAnimation('walk', [
      { srcX: 0, srcY: 0, width: 32, height: 32, duration: 80 },
      { srcX: 32, srcY: 0, width: 32, height: 32, duration: 80 },
    ]));
  });

  it('play — 切换动画', () => {
    ctrl.play('walk');
    expect(ctrl.currentName).toBe('walk');
  });

  it('play — 相同动画不重置', () => {
    ctrl.play('walk');
    ctrl.update(40);
    const frameBefore = ctrl.currentFrameIndex;
    ctrl.play('walk');
    expect(ctrl.currentFrameIndex).toBe(frameBefore);
  });

  it('update — 更新当前动画', () => {
    ctrl.play('walk');
    ctrl.update(80);
    expect(ctrl.currentFrameIndex).toBe(1);
  });

  it('currentName — 默认第一个动画', () => {
    expect(ctrl.currentName).toBe('idle');
  });

  it('currentFrame — 返回当前帧', () => {
    expect(ctrl.currentFrame).toBeDefined();
    expect(ctrl.currentFrame!.width).toBe(32);
  });
});