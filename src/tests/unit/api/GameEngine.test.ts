import { describe, it, expect, beforeEach } from 'vitest';
import { GameEngine } from '../../../engine/api/GameEngine.js';
import { PhysicsShapeType, ConstraintType } from '../../../engine/physics/types.js';

describe('GameEngine (Declarative API)', () => {
  let engine: GameEngine;

  beforeEach(() => {
    engine = new GameEngine();
  });

  it('创建场景', () => {
    engine.createScene({ name: 'level1', physics: { gravity: [0, -10, 0] } });
    expect(engine.sceneName).toBe('level1');
    expect(engine.isSceneLoaded).toBe(true);
  });

  it('创建实体', () => {
    engine.createScene({});
    const id = engine.createEntity({
      name: 'player',
      tag: 'character',
      position: [0, 5, 0],
      physics: { mass: 1, shape: PhysicsShapeType.SPHERE },
    });
    expect(id).toBeDefined();
    expect(typeof id).toBe('string');
    expect(engine.entityCount).toBe(1);
  });

  it('创建多个实体', () => {
    engine.createScene({});
    engine.createEntity({ name: 'a' });
    engine.createEntity({ name: 'b' });
    engine.createEntity({ name: 'c' });
    expect(engine.entityCount).toBe(3);
  });

  it('移除实体', () => {
    engine.createScene({});
    const id = engine.createEntity({ name: 'temp' });
    engine.removeEntity(id);
    expect(engine.entityCount).toBe(0);
  });

  it('移除不存在的实体 — 不崩溃', () => {
    engine.createScene({});
    engine.removeEntity('nonexistent');
    expect(engine.entityCount).toBe(0);
  });

  it('创建实体 — 带物理配置', () => {
    engine.createScene({ physics: { gravity: [0, -10, 0] } });
    const id = engine.createEntity({
      name: 'ball',
      position: [0, 10, 0],
      physics: { mass: 1, shape: PhysicsShapeType.SPHERE, friction: 0.5 },
    });
    expect(id).toBeDefined();
  });

  it('创建实体 — 带标签', () => {
    engine.createScene({});
    engine.createEntity({ name: 'enemy1', tag: 'enemy' });
    engine.createEntity({ name: 'enemy2', tag: 'enemy' });
    engine.createEntity({ name: 'player', tag: 'player' });
    const enemies = engine.findEntitiesByTag('enemy');
    expect(enemies.length).toBe(2);
  });

  it('getEntity — 查询实体', () => {
    engine.createScene({});
    const id = engine.createEntity({ name: 'box', tag: 'prop' });
    const entity = engine.getEntity(id);
    expect(entity).not.toBeNull();
    expect(entity!.name).toBe('box');
    expect(engine.getEntity('nonexistent')).toBeNull();
  });

  it('step — 物理步进', () => {
    engine.createScene({ physics: { gravity: [0, -10, 0] } });
    const id = engine.createEntity({
      name: 'ball',
      position: [0, 10, 0],
      physics: { mass: 1, shape: PhysicsShapeType.SPHERE },
    });
    engine.step(1 / 60);
    const entity = engine.getEntity(id);
    expect(entity!.position[1]).toBeLessThan(10);
  });

  it('destroy — 清理所有', () => {
    engine.createScene({});
    engine.createEntity({ name: 'a' });
    engine.createEntity({ name: 'b' });
    engine.destroy();
    expect(engine.entityCount).toBe(0);
    expect(engine.isSceneLoaded).toBe(false);
  });

  it('创建场景 — 替换旧场景', () => {
    engine.createScene({ name: 'level1' });
    engine.createEntity({ name: 'old' });
    engine.createScene({ name: 'level2' });
    expect(engine.sceneName).toBe('level2');
    expect(engine.entityCount).toBe(0);
  });

  it('未创建场景时创建实体 — 自动创建默认场景', () => {
    engine.createEntity({ name: 'auto' });
    expect(engine.isSceneLoaded).toBe(true);
    expect(engine.entityCount).toBe(1);
  });

  // --- New API tests ---

  it('addConstraint — 约束创建', () => {
    engine.createScene({ physics: { gravity: [0, 0, 0] } });
    const a = engine.createEntity({ name: 'a', position: [0, 0, 0], physics: { mass: 1, shape: PhysicsShapeType.SPHERE } });
    const b = engine.createEntity({ name: 'b', position: [3, 0, 0], physics: { mass: 1, shape: PhysicsShapeType.SPHERE } });
    const cid = engine.addConstraint({ entityA: a, entityB: b, type: ConstraintType.DISTANCE, distance: 3 });
    expect(cid).toBeDefined();
    expect(typeof cid).toBe('number');
  });

  it('addConstraint — 无物理实体返回 null', () => {
    engine.createScene({});
    const a = engine.createEntity({ name: 'a' });
    const b = engine.createEntity({ name: 'b' });
    const cid = engine.addConstraint({ entityA: a, entityB: b, type: ConstraintType.DISTANCE });
    expect(cid).toBeNull();
  });

  it('addBuoyancyZone — 创建浮力区域', () => {
    engine.createScene({ physics: { gravity: [0, -10, 0] } });
    const zid = engine.addBuoyancyZone({
      position: [0, 0, 0],
      size: [10, 10, 10],
      waterLevel: 5,
    });
    expect(zid).toBeDefined();
    expect(typeof zid).toBe('number');
  });

  it('addForceZone — 创建力场', () => {
    engine.createScene({ physics: { gravity: [0, 0, 0] } });
    const zid = engine.addForceZone({
      position: [0, 0, 0],
      size: [20, 10, 20],
      force: [10, 0, 0],
      type: 'wind',
    });
    expect(zid).toBeDefined();
  });

  it('applyExplosion — 爆炸推离物体', () => {
    engine.createScene({ physics: { gravity: [0, 0, 0] } });
    const id = engine.createEntity({
      name: 'target',
      position: [5, 0, 0],
      physics: { mass: 1, shape: PhysicsShapeType.SPHERE },
    });
    engine.applyExplosion({ position: [0, 0, 0], radius: 10, force: 100 });
    for (let i = 0; i < 30; i++) engine.step(1 / 60);
    const entity = engine.getEntity(id);
    expect(entity!.position[0]).toBeGreaterThan(5);
  });

  it('raycast — 射线检测', () => {
    engine.createScene({ physics: { gravity: [0, 0, 0] } });
    engine.createEntity({ name: 'wall', position: [5, 0, 0], physics: { mass: 0, shape: PhysicsShapeType.BOX } });
    engine.step(1 / 60);
    const hit = engine.raycast([0, 0, 0], [10, 0, 0]);
    expect(hit).not.toBeNull();
    expect(hit!.distance).toBeGreaterThan(0);
  });

  it('raycast — 未命中', () => {
    engine.createScene({ physics: { gravity: [0, 0, 0] } });
    engine.createEntity({ name: 'wall', position: [5, 10, 0], physics: { mass: 0, shape: PhysicsShapeType.BOX } });
    engine.step(1 / 60);
    const hit = engine.raycast([0, 0, 0], [10, 0, 0]);
    expect(hit).toBeNull();
  });

  it('querySphere — 球形查询', () => {
    engine.createScene({ physics: { gravity: [0, 0, 0] } });
    engine.createEntity({ name: 'near', position: [1, 0, 0], physics: { mass: 1, shape: PhysicsShapeType.SPHERE } });
    engine.createEntity({ name: 'far', position: [10, 0, 0], physics: { mass: 1, shape: PhysicsShapeType.SPHERE } });
    engine.step(1 / 60);
    const results = engine.querySphere([0, 0, 0], 3);
    expect(results.length).toBe(1);
  });

  it('queryBox — 盒形查询', () => {
    engine.createScene({ physics: { gravity: [0, 0, 0] } });
    engine.createEntity({ name: 'in', position: [1, 1, 1], physics: { mass: 1, shape: PhysicsShapeType.SPHERE } });
    engine.createEntity({ name: 'out', position: [20, 20, 20], physics: { mass: 1, shape: PhysicsShapeType.SPHERE } });
    engine.step(1 / 60);
    const results = engine.queryBox([0, 0, 0], [5, 5, 5]);
    expect(results.length).toBe(1);
  });

  it('onCollision — 碰撞事件监听', () => {
    engine.createScene({ physics: { gravity: [0, -20, 0] } });
    engine.createEntity({ name: 'ground', position: [0, -0.5, 0], physics: { mass: 0, shape: PhysicsShapeType.BOX } });
    engine.createEntity({ name: 'ball', position: [0, 5, 0], physics: { mass: 1, shape: PhysicsShapeType.SPHERE } });

    const events: unknown[] = [];
    const unsub = engine.onCollision(e => events.push(e));
    expect(unsub).not.toBeNull();

    for (let i = 0; i < 120; i++) engine.step(1 / 60);
    expect(events.length).toBeGreaterThan(0);
    unsub!();
  });

  it('removeBuoyancyZone / removeForceZone', () => {
    engine.createScene({ physics: { gravity: [0, -10, 0] } });
    const bzid = engine.addBuoyancyZone({ position: [0, 0, 0], size: [10, 5, 10], waterLevel: 3 });
    const fzid = engine.addForceZone({ position: [0, 0, 0], size: [10, 10, 10], force: [1, 0, 0], type: 'wind' });
    expect(bzid).toBeDefined();
    expect(fzid).toBeDefined();
    engine.removeBuoyancyZone(bzid!);
    engine.removeForceZone(fzid!);
    // No crash
  });
});

export {};
