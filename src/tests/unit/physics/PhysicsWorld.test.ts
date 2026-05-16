import { describe, it, expect } from 'vitest';
import { PhysicsWorld } from '../../../engine/physics/PhysicsWorld.js';

describe('PhysicsWorld', () => {
  it('默认配置创建', () => {
    const world = new PhysicsWorld();
    expect(world.gravity).toEqual([0, -9.82, 0]);
    expect(world.timeScale).toBe(1);
    expect(world.substeps).toBe(2);
    expect(world.fixedTimestep).toBeCloseTo(1 / 60);
    expect(world.isPaused).toBe(false);
  });

  it('自定义配置创建', () => {
    const world = new PhysicsWorld({
      gravity: [0, -20, 0],
      timeScale: 0.5,
      substeps: 4,
      fixedTimestep: 1 / 120,
    });
    expect(world.gravity).toEqual([0, -20, 0]);
    expect(world.timeScale).toBe(0.5);
    expect(world.substeps).toBe(4);
    expect(world.fixedTimestep).toBeCloseTo(1 / 120);
  });

  it('setGravity — 动态修改重力', () => {
    const world = new PhysicsWorld();
    world.setGravity([0, -5, 0]);
    expect(world.gravity).toEqual([0, -5, 0]);
  });

  it('setTimeScale — 动态修改时间缩放', () => {
    const world = new PhysicsWorld();
    world.setTimeScale(2.0);
    expect(world.timeScale).toBe(2.0);
  });

  it('setTimeScale — 钳制到 [0, 5]', () => {
    const world = new PhysicsWorld();
    world.setTimeScale(-1);
    expect(world.timeScale).toBe(0);
    world.setTimeScale(10);
    expect(world.timeScale).toBe(5);
  });

  it('step — 基本步进（物体下落）', () => {
    const world = new PhysicsWorld({ gravity: [0, -10, 0] });
    const body = world.createBody({
      mass: 1,
      position: [0, 10, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });
    expect(body.position[1]).toBe(10);
    world.step(1 / 60);
    expect(body.position[1]).toBeLessThan(10);
  });

  it('step — 时间缩放影响步进', () => {
    const world = new PhysicsWorld({ gravity: [0, -10, 0] });
    world.setTimeScale(0.5);
    const body = world.createBody({
      mass: 1,
      position: [0, 10, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });
    world.step(1 / 60);
    const halfSpeedY = body.position[1];

    const world2 = new PhysicsWorld({ gravity: [0, -10, 0] });
    const body2 = world2.createBody({
      mass: 1,
      position: [0, 10, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });
    world2.step(1 / 60);
    const fullSpeedY = body2.position[1];

    // half speed should fall less
    expect(halfSpeedY).toBeGreaterThan(fullSpeedY);
  });

  it('step — 暂停时不步进', () => {
    const world = new PhysicsWorld({ gravity: [0, -10, 0] });
    const body = world.createBody({
      mass: 1,
      position: [0, 10, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });
    world.pause();
    world.step(1 / 60);
    expect(body.position[1]).toBe(10);
  });

  it('pause / resume', () => {
    const world = new PhysicsWorld();
    expect(world.isPaused).toBe(false);
    world.pause();
    expect(world.isPaused).toBe(true);
    world.resume();
    expect(world.isPaused).toBe(false);
  });

  it('createBody + removeBody', () => {
    const world = new PhysicsWorld();
    const body = world.createBody({
      mass: 1,
      position: [0, 5, 0],
      shape: { type: 'box', size: [1, 1, 1] },
    });
    expect(world.bodyCount).toBe(1);
    world.removeBody(body.id);
    expect(world.bodyCount).toBe(0);
  });

  it('createBody — 静态物体不受重力', () => {
    const world = new PhysicsWorld({ gravity: [0, -10, 0] });
    const body = world.createBody({
      mass: 0,
      position: [0, 0, 0],
      shape: { type: 'box', size: [10, 1, 10] },
    });
    world.step(1 / 60);
    expect(body.position[1]).toBe(0);
  });

  it('createBody — 各种形状', () => {
    const world = new PhysicsWorld();
    const box = world.createBody({ mass: 1, shape: { type: 'box', size: [1, 1, 1] } });
    const sphere = world.createBody({ mass: 1, shape: { type: 'sphere', radius: 0.5 } });
    const cylinder = world.createBody({ mass: 1, shape: { type: 'cylinder', radius: 0.5, height: 2 } });
    expect(world.bodyCount).toBe(3);
    expect(box.id).toBeDefined();
    expect(sphere.id).toBeDefined();
    expect(cylinder.id).toBeDefined();
  });

  it('getBody — 按 ID 查询', () => {
    const world = new PhysicsWorld();
    const body = world.createBody({ mass: 1, shape: { type: 'box', size: [1, 1, 1] } });
    const found = world.getBody(body.id);
    expect(found).toBeDefined();
    expect(found!.id).toBe(body.id);
  });

  it('getBody — 不存在返回 null', () => {
    const world = new PhysicsWorld();
    expect(world.getBody(999)).toBeNull();
  });

  it('getState — 世界状态快照', () => {
    const world = new PhysicsWorld({ gravity: [0, -9.82, 0] });
    world.createBody({ mass: 1, shape: { type: 'box', size: [1, 1, 1] } });
    const state = world.getState();
    expect(state.gravity).toEqual([0, -9.82, 0]);
    expect(state.bodies.length).toBe(1);
    expect(state.isPaused).toBe(false);
    expect(state.timeScale).toBe(1);
    expect(state.substeps).toBe(2);
    expect(state.fixedTimestep).toBeCloseTo(1 / 60);
  });

  it('多步模拟 — 物体自由落体', () => {
    const world = new PhysicsWorld({ gravity: [0, -10, 0] });
    const body = world.createBody({
      mass: 1,
      position: [0, 100, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });
    // Simulate ~1 second
    for (let i = 0; i < 60; i++) {
      world.step(1 / 60);
    }
    // y = 100 - 0.5 * 10 * 1^2 = 95 (approx, cannon-es uses substeps)
    expect(body.position[1]).toBeLessThan(99);
    expect(body.position[1]).toBeGreaterThan(80);
  });

  it('碰撞检测 — 两个球体', () => {
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    const a = world.createBody({
      mass: 1,
      position: [0, 0, 0],
      shape: { type: 'sphere', radius: 1 },
      velocity: [5, 0, 0],
    });
    const b = world.createBody({
      mass: 1,
      position: [5, 0, 0],
      shape: { type: 'sphere', radius: 1 },
      velocity: [-5, 0, 0],
    });
    // Step enough for them to collide
    for (let i = 0; i < 120; i++) {
      world.step(1 / 60);
    }
    // After collision, they should have reversed or at least not passed through
    expect(a.position[0]).toBeLessThan(b.position[0]);
  });

  it('clear — 清空世界', () => {
    const world = new PhysicsWorld();
    world.createBody({ mass: 1, shape: { type: 'box', size: [1, 1, 1] } });
    world.createBody({ mass: 1, shape: { type: 'sphere', radius: 0.5 } });
    expect(world.bodyCount).toBe(2);
    world.clear();
    expect(world.bodyCount).toBe(0);
  });

  it('dispose — 释放资源', () => {
    const world = new PhysicsWorld();
    world.createBody({ mass: 1, shape: { type: 'box', size: [1, 1, 1] } });
    world.dispose();
    expect(world.bodyCount).toBe(0);
  });

  it('maxVelocity — 速度上限', () => {
    const world = new PhysicsWorld({ gravity: [0, -10, 0], maxVelocity: 5 });
    const body = world.createBody({
      mass: 1,
      position: [0, 1000, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });
    // Simulate many steps, velocity should be capped
    for (let i = 0; i < 300; i++) {
      world.step(1 / 60);
    }
    const vy = body.velocity[1];
    expect(Math.abs(vy)).toBeLessThanOrEqual(6); // allow small margin
  });
});

export {};
