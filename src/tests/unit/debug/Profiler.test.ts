import { describe, it, expect, beforeEach } from 'vitest';
import { Profiler } from '../../../engine/debug/Profiler.js';

describe('Profiler', () => {
  let profiler: Profiler;

  beforeEach(() => {
    profiler = new Profiler({ historySize: 60 });
  });

  it('初始状态', () => {
    expect(profiler.currentFPS).toBe(0);
    expect(profiler.averageFPS).toBe(0);
    expect(profiler.currentFrameTime).toBe(0);
    expect(profiler.averageFrameTime).toBe(0);
  });

  it('recordFrame — 记录帧时间', () => {
    profiler.recordFrame(16.67);
    expect(profiler.currentFrameTime).toBe(16.67);
    expect(profiler.currentFPS).toBeGreaterThan(0);
  });

  it('currentFPS — 从帧时间计算', () => {
    profiler.recordFrame(16.67); // ~60 FPS
    expect(profiler.currentFPS).toBeCloseTo(60, 0);
  });

  it('averageFPS — 多帧平均', () => {
    for (let i = 0; i < 10; i++) {
      profiler.recordFrame(16.67);
    }
    expect(profiler.averageFPS).toBeCloseTo(60, 0);
  });

  it('averageFrameTime — 平均帧时间', () => {
    for (let i = 0; i < 10; i++) {
      profiler.recordFrame(16);
    }
    expect(profiler.averageFrameTime).toBe(16);
  });

  it('历史记录 — 滚动窗口', () => {
    const p = new Profiler({ historySize: 5 });
    for (let i = 0; i < 10; i++) {
      p.recordFrame(16);
    }
    expect(p.frameHistory.length).toBe(5);
  });

  it('getStats — 性能统计', () => {
    for (let i = 0; i < 30; i++) {
      profiler.recordFrame(16.67);
    }
    const stats = profiler.getStats();
    expect(stats.fps).toBeCloseTo(60, 0);
    expect(stats.avgFrameTime).toBeCloseTo(16.67, 0);
    expect(stats.minFrameTime).toBe(16.67);
    expect(stats.maxFrameTime).toBe(16.67);
    expect(stats.frameCount).toBe(30);
  });

  it('reset — 重置', () => {
    for (let i = 0; i < 10; i++) {
      profiler.recordFrame(16);
    }
    profiler.reset();
    expect(profiler.currentFPS).toBe(0);
    expect(profiler.frameHistory.length).toBe(0);
  });

  it('memoryUsage — 返回估计值', () => {
    const mem = profiler.memoryUsage;
    expect(mem).toBeGreaterThanOrEqual(0);
  });

  it('beginSection / endSection — 分段计时', () => {
    profiler.beginSection('physics');
    profiler.endSection('physics');
    const time = profiler.getSectionTime('physics');
    expect(time).toBeGreaterThanOrEqual(0);
  });

  it('getSectionTime — 不存在的 section', () => {
    expect(profiler.getSectionTime('nonexistent')).toBe(0);
  });

  it('多 section 计时', () => {
    profiler.beginSection('physics');
    profiler.endSection('physics');
    profiler.beginSection('render');
    profiler.endSection('render');
    expect(profiler.getSectionTime('physics')).toBeGreaterThanOrEqual(0);
    expect(profiler.getSectionTime('render')).toBeGreaterThanOrEqual(0);
  });
});

export {};
