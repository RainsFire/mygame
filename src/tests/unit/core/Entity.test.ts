import { describe, it, expect } from 'vitest';
import { Entity } from '../../../engine/core/Entity.js';
import { Component } from '../../../engine/core/Component.js';

class TestComponent extends Component {
  updateCount = 0;
  addCalled = false;
  removeCalled = false;

  onAdd() { this.addCalled = true; }
  onRemove() { this.removeCalled = true; }
  onUpdate(_dt: number) { this.updateCount++; }
}

describe('Entity', () => {
  it('创建 — 名称和 ID', () => {
    const e = new Entity('player');
    expect(e.name).toBe('player');
    expect(e.id).toBeGreaterThan(0);
    expect(e.active).toBe(true);
  });

  it('addComponent — 添加组件', () => {
    const e = new Entity();
    const comp = e.addComponent(new TestComponent());
    expect(comp.addCalled).toBe(true);
    expect(comp.entity).toBe(e);
  });

  it('removeComponent — 移除组件', () => {
    const e = new Entity();
    const comp = new TestComponent();
    e.addComponent(comp);
    e.removeComponent(comp);
    expect(comp.removeCalled).toBe(true);
    expect(comp.entity).toBeNull();
  });

  it('getComponent — 按类型查找', () => {
    const e = new Entity();
    e.addComponent(new TestComponent());
    const found = e.getComponent(TestComponent);
    expect(found).toBeDefined();
  });

  it('getComponent — 未找到返回 undefined', () => {
    const e = new Entity();
    expect(e.getComponent(TestComponent)).toBeUndefined();
  });

  it('destroy — 销毁实体', () => {
    const e = new Entity();
    const comp = new TestComponent();
    e.addComponent(comp);
    e.destroy();
    expect(e.active).toBe(false);
    expect(comp.removeCalled).toBe(true);
  });

  it('update — 更新活跃组件', () => {
    const e = new Entity();
    const comp = e.addComponent(new TestComponent());
    e.update(0.016);
    expect(comp.updateCount).toBe(1);
  });

  it('update — 非活跃实体不更新', () => {
    const e = new Entity();
    const comp = e.addComponent(new TestComponent());
    e.active = false;
    e.update(0.016);
    expect(comp.updateCount).toBe(0);
  });

  it('tag — 标签系统', () => {
    const e = new Entity();
    e.tag = 'enemy';
    expect(e.tag).toBe('enemy');
  });
});

describe('Component', () => {
  it('enabled — 默认启用', () => {
    const comp = new TestComponent();
    expect(comp.enabled).toBe(true);
  });

  it('enabled — 禁用后不更新', () => {
    const e = new Entity();
    const comp = e.addComponent(new TestComponent());
    comp.enabled = false;
    e.update(0.016);
    expect(comp.updateCount).toBe(0);
  });
});