import { describe, it, expect } from 'vitest';
import { Tween, TweenManager } from '../../../engine/animation/Tween.js';

describe('Tween', () => {
  it('基本补间', () => {
    const obj = { x: 0 };
    const tween = new Tween(obj, { x: 100 }, 1.0);
    tween.update(0.5);
    expect(obj.x).toBe(50);
  });

  it('完成 — finished 标记', () => {
    const obj = { x: 0 };
    const tween = new Tween(obj, { x: 100 }, 1.0);
    tween.update(1.0);
    expect(obj.x).toBe(100);
    expect(tween.finished).toBe(true);
  });

  it('多属性补间', () => {
    const obj = { x: 0, y: 0 };
    const tween = new Tween(obj, { x: 10, y: 20 }, 1.0);
    tween.update(1.0);
    expect(obj.x).toBe(10);
    expect(obj.y).toBe(20);
  });

  it('onComplete 回调', () => {
    const obj = { x: 0 };
    let called = false;
    const tween = new Tween(obj, { x: 100 }, 1.0, undefined, () => { called = true; });
    tween.update(1.0);
    expect(called).toBe(true);
  });

  it('ease — 缓动函数', () => {
    const obj = { x: 0 };
    const easeQuadIn = (t: number) => t * t;
    const tween = new Tween(obj, { x: 100 }, 1.0, easeQuadIn);
    tween.update(0.5);
    expect(obj.x).toBe(25); // 0.5^2 * 100 = 25
  });

  it('delay — 延迟开始', () => {
    const obj = { x: 0 };
    const tween = new Tween(obj, { x: 100 }, 1.0, undefined, undefined, 0.5);
    tween.update(0.3); // 还在延迟
    expect(obj.x).toBe(0);
    tween.update(0.3); // 延迟结束，0.1s 实际补间
    expect(obj.x).toBeGreaterThan(0);
  });

  it('不超出目标值', () => {
    const obj = { x: 0 };
    const tween = new Tween(obj, { x: 100 }, 1.0);
    tween.update(2.0); // 超过时长
    expect(obj.x).toBe(100);
  });
});

describe('TweenManager', () => {
  it('add + update', () => {
    const mgr = new TweenManager();
    const obj = { x: 0 };
    mgr.add(new Tween(obj, { x: 50 }, 1.0));
    mgr.update(1.0);
    expect(obj.x).toBe(50);
  });

  it('完成的 tween 自动移除', () => {
    const mgr = new TweenManager();
    mgr.add(new Tween({ x: 0 }, { x: 100 }, 1.0));
    mgr.update(1.0);
    mgr.update(0); // 第二帧不应崩溃
  });

  it('多个 tween 同时运行', () => {
    const mgr = new TweenManager();
    const obj1 = { x: 0 };
    const obj2 = { y: 0 };
    mgr.add(new Tween(obj1, { x: 10 }, 1.0));
    mgr.add(new Tween(obj2, { y: 20 }, 1.0));
    mgr.update(1.0);
    expect(obj1.x).toBe(10);
    expect(obj2.y).toBe(20);
  });

  it('clear — 清空所有', () => {
    const mgr = new TweenManager();
    mgr.add(new Tween({ x: 0 }, { x: 100 }, 10));
    mgr.clear();
    mgr.update(1.0); // 不崩溃
  });
});