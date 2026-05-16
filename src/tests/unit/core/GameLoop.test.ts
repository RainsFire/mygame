import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GameLoop } from '../../../engine/core/GameLoop.js';

describe('GameLoop', () => {
  let loop: GameLoop;

  beforeEach(() => {
    loop = new GameLoop();
  });

  it('构造 — 初始状态', () => {
    expect(loop.running).toBe(false);
    expect(loop.fps).toBe(0);
  });

  it('start — 开始运行', () => {
    loop.start();
    expect(loop.running).toBe(true);
    loop.stop();
  });

  it('stop — 停止运行', () => {
    loop.start();
    loop.stop();
    expect(loop.running).toBe(false);
  });

  it('pause/resume — 暂停恢复', () => {
    loop.start();
    loop.pause();
    expect(loop.paused).toBe(true);
    loop.resume();
    expect(loop.paused).toBe(false);
    loop.stop();
  });

  it('fixedUpdate 以固定步长调用', () => {
    const fixedCb = vi.fn();
    loop.onFixedUpdate(fixedCb);
    loop.start();
    const base = performance.now();
    // 累积足够时间触发 fixedUpdate（至少 17ms）
    for (let i = 1; i <= 2; i++) {
      loop['_tick'](base + i * 17);
    }
    loop.stop();
    expect(fixedCb).toHaveBeenCalled();
  });

  it('update 以可变步长调用', () => {
    const updateCb = vi.fn();
    loop.onUpdate(updateCb);
    loop.start();
    loop['_tick'](performance.now() + 16);
    loop.stop();
    expect(updateCb).toHaveBeenCalled();
  });

  it('FPS 计算', () => {
    const base = performance.now();
    loop.start();
    // 70 帧 × 16ms ≈ 1.12 秒，超过 1 秒触发 FPS 计算
    for (let i = 1; i <= 70; i++) {
      loop['_tick'](base + i * 16);
    }
    expect(loop.fps).toBeGreaterThan(0);
    loop.stop();
  });

  it('停止后不再回调', () => {
    const cb = vi.fn();
    loop.onUpdate(cb);
    loop.start();
    loop['_tick'](performance.now() + 16);
    loop.stop();
    const callCount = cb.mock.calls.length;
    loop['_tick'](performance.now() + 32);
    expect(cb.mock.calls.length).toBe(callCount);
  });

  it('dt 上限 100ms', () => {
    const cb = vi.fn();
    loop.onUpdate(cb);
    loop.start();
    loop['_tick'](performance.now() + 500);
    loop.stop();
    const dt = cb.mock.calls[0]?.[0];
    expect(dt).toBeLessThanOrEqual(0.1);
  });

  it('渲染回调', () => {
    const renderCb = vi.fn();
    loop.onRender(renderCb);
    loop.start();
    loop['_tick'](performance.now() + 16);
    loop.stop();
    expect(renderCb).toHaveBeenCalled();
  });
});