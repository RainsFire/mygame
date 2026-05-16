import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Scene } from '../../../engine/core/Scene.js';

describe('Scene', () => {
  let scene: Scene;

  beforeEach(() => {
    scene = new Scene('test-scene');
  });

  it('构造 — 名称', () => {
    expect(scene.name).toBe('test-scene');
  });

  it('createEntity — 创建实体', () => {
    const entity = scene.createEntity('player');
    expect(entity.name).toBe('player');
    expect(entity.id).toBeGreaterThan(0);
    expect(scene.entityCount).toBe(1);
  });

  it('createEntity — 自增 ID', () => {
    const e1 = scene.createEntity('a');
    const e2 = scene.createEntity('b');
    expect(e2.id).toBeGreaterThan(e1.id);
  });

  it('removeEntity — 按 ID 移除', () => {
    const entity = scene.createEntity('enemy');
    scene.removeEntity(entity.id);
    expect(scene.entityCount).toBe(0);
  });

  it('removeEntity — 不存在的 ID 不报错', () => {
    expect(() => scene.removeEntity(999)).not.toThrow();
  });

  it('findEntity — 按名称查找', () => {
    scene.createEntity('player');
    const found = scene.findEntity('player');
    expect(found).toBeDefined();
    expect(found!.name).toBe('player');
  });

  it('findEntity — 未找到返回 undefined', () => {
    expect(scene.findEntity('nonexistent')).toBeUndefined();
  });

  it('findEntitiesByTag — 按标签查找', () => {
    const e1 = scene.createEntity('a');
    e1.tag = 'enemy';
    const e2 = scene.createEntity('b');
    e2.tag = 'enemy';
    scene.createEntity('c');
    const enemies = scene.findEntitiesByTag('enemy');
    expect(enemies).toHaveLength(2);
  });

  it('update — 更新所有活跃实体', () => {
    const entity = scene.createEntity('a');
    const updateSpy = vi.spyOn(entity, 'update');
    scene.update(0.016);
    expect(updateSpy).toHaveBeenCalledWith(0.016);
  });

  it('clear — 清空所有实体', () => {
    scene.createEntity('a');
    scene.createEntity('b');
    scene.clear();
    expect(scene.entityCount).toBe(0);
  });

  it('onEnter / onExit 生命周期', () => {
    const enterSpy = vi.fn();
    const exitSpy = vi.fn();
    const s = new (class extends Scene {
      onEnter() { enterSpy(); }
      onExit() { exitSpy(); }
    })('lifecycle');
    s.enter();
    expect(enterSpy).toHaveBeenCalled();
    s.exit();
    expect(exitSpy).toHaveBeenCalled();
  });
});