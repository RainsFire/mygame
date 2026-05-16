import { describe, it, expect, beforeEach } from 'vitest';
import { DebugController } from '../../../engine/debug/DebugController.js';

describe('DebugController', () => {
  let debug: DebugController;

  beforeEach(() => {
    debug = new DebugController();
  });

  it('初始状态', () => {
    expect(debug.state.showColliders).toBe(false);
    expect(debug.state.showFPS).toBe(false);
    expect(debug.state.showProfiler).toBe(false);
    expect(debug.state.inspectedEntity).toBeNull();
  });

  it('setDebugFlags — 设置调试标志', () => {
    debug.setDebugFlags({ showColliders: true, showFPS: true });
    expect(debug.state.showColliders).toBe(true);
    expect(debug.state.showFPS).toBe(true);
    expect(debug.state.showProfiler).toBe(false);
  });

  it('setDebugFlags — 部分更新', () => {
    debug.setDebugFlags({ showColliders: true });
    debug.setDebugFlags({ showFPS: true });
    expect(debug.state.showColliders).toBe(true);
    expect(debug.state.showFPS).toBe(true);
  });

  it('inspectEntity — 设置检视实体', () => {
    debug.inspectEntity('player-1');
    expect(debug.state.inspectedEntity).toBe('player-1');
  });

  it('clearInspection — 清除检视', () => {
    debug.inspectEntity('enemy-5');
    debug.clearInspection();
    expect(debug.state.inspectedEntity).toBeNull();
  });

  it('toggleColliders — 切换碰撞体显示', () => {
    debug.toggleColliders();
    expect(debug.state.showColliders).toBe(true);
    debug.toggleColliders();
    expect(debug.state.showColliders).toBe(false);
  });

  it('toggleFPS — 切换 FPS 显示', () => {
    debug.toggleFPS();
    expect(debug.state.showFPS).toBe(true);
  });

  it('toggleProfiler — 切换性能分析器', () => {
    debug.toggleProfiler();
    expect(debug.state.showProfiler).toBe(true);
  });

  it('getState — 返回状态快照', () => {
    debug.setDebugFlags({ showColliders: true });
    const state = debug.getState();
    expect(state.showColliders).toBe(true);
    state.showColliders = false; // 修改副本不影响原状态
    expect(debug.state.showColliders).toBe(true);
  });

  it('reset — 重置所有标志', () => {
    debug.setDebugFlags({ showColliders: true, showFPS: true, showProfiler: true });
    debug.inspectEntity('test');
    debug.reset();
    expect(debug.state.showColliders).toBe(false);
    expect(debug.state.showFPS).toBe(false);
    expect(debug.state.showProfiler).toBe(false);
    expect(debug.state.inspectedEntity).toBeNull();
  });

  it('onChange — 状态变化监听', () => {
    const changes: string[] = [];
    debug.onChange(key => changes.push(key));
    debug.setDebugFlags({ showColliders: true });
    expect(changes).toContain('showColliders');
  });

  it('onChange — 取消监听', () => {
    const changes: string[] = [];
    const unsub = debug.onChange(key => changes.push(key));
    unsub();
    debug.setDebugFlags({ showColliders: true });
    expect(changes.length).toBe(0);
  });
});

export {};
