import { describe, it, expect, beforeEach } from 'vitest';
import { ResourceManager } from '../../../engine/resources/ResourceManager.js';

describe('ResourceManager', () => {
  let rm: ResourceManager;

  beforeEach(() => {
    rm = new ResourceManager(50); // 50MB 上限
  });

  it('register — 注册资源', () => {
    rm.register('hero', 'hero.png', 'texture');
    const state = rm.getState('hero');
    expect(state).toBeDefined();
    expect(state!.name).toBe('hero');
    expect(state!.type).toBe('texture');
  });

  it('register — 初始状态 UNLOADED', () => {
    rm.register('bg', 'bg.png', 'texture');
    expect(rm.getState('bg')!.state).toBe('unloaded');
  });

  it('load — 模拟加载成功', async () => {
    rm.register('hero', 'hero.png', 'texture');
    rm._simulateLoad('hero', true);
    expect(rm.getState('hero')!.state).toBe('loaded');
    expect(rm.getState('hero')!.refCount).toBe(1);
  });

  it('load — 模拟加载失败', () => {
    rm.register('bad', 'missing.png', 'texture');
    rm._simulateLoad('bad', false, 'File not found');
    expect(rm.getState('bad')!.state).toBe('error');
    expect(rm.getState('bad')!.error).toBe('File not found');
  });

  it('unload — 卸载资源', () => {
    rm.register('hero', 'hero.png', 'texture');
    rm._simulateLoad('hero', true);
    rm.unload('hero');
    expect(rm.getState('hero')!.refCount).toBe(0);
  });

  it('isLoaded — 检查加载状态', () => {
    rm.register('hero', 'hero.png', 'texture');
    expect(rm.isLoaded('hero')).toBe(false);
    rm._simulateLoad('hero', true);
    expect(rm.isLoaded('hero')).toBe(true);
  });

  it('memoryUsage — 内存统计', () => {
    rm.register('hero', 'hero.png', 'texture');
    rm._simulateLoad('hero', true, undefined, 1024 * 1024); // 1MB
    expect(rm.memoryUsageBytes).toBe(1024 * 1024);
  });

  it('LRU — 超过容量淘汰最旧', () => {
    for (let i = 0; i < 55; i++) {
      rm.register(`tex${i}`, `tex${i}.png`, 'texture');
      rm._simulateLoad(`tex${i}`, true, undefined, 1024 * 1024); // 1MB each
    }
    // 50MB 上限，55 个 1MB 资源，应淘汰 5 个
    expect(rm.loadedCount).toBeLessThanOrEqual(50);
  });

  it('getState — 不存在返回 null', () => {
    expect(rm.getState('nonexistent')).toBeNull();
  });

  it('clear — 清空所有资源', () => {
    rm.register('a', 'a.png', 'texture');
    rm.register('b', 'b.wav', 'audio');
    rm.clear();
    expect(rm.loadedCount).toBe(0);
    expect(rm.memoryUsageBytes).toBe(0);
  });

  it('getByType — 按类型查询', () => {
    rm.register('a', 'a.png', 'texture');
    rm.register('b', 'b.wav', 'audio');
    rm.register('c', 'c.png', 'texture');
    const textures = rm.getByType('texture');
    expect(textures).toHaveLength(2);
  });
});