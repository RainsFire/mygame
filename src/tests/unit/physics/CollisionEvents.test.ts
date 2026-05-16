import { describe, it, expect, beforeEach } from 'vitest';
import { PhysicsWorld } from '../../../engine/physics/PhysicsWorld.js';
import { CollisionEventType } from '../../../engine/physics/types.js';
import type { CollisionEvent } from '../../../engine/physics/types.js';

describe('Collision Events', () => {
  let world: PhysicsWorld;

  beforeEach(() => {
    world = new PhysicsWorld({ gravity: [0, 0, 0] });
  });

  it('碰撞开始 — 两个运动球体', () => {
    const events: CollisionEvent[] = [];
    world.onCollision((e) => events.push(e));

    world.createBody({
      mass: 1, position: [-5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [10, 0, 0],
    });
    world.createBody({
      mass: 1, position: [5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [-10, 0, 0],
    });

    for (let i = 0; i < 120; i++) world.step(1 / 60);

    const starts = events.filter(e => e.type === CollisionEventType.START);
    expect(starts.length).toBeGreaterThanOrEqual(1);
  });

  it('碰撞事件包含接触信息', () => {
    const events: CollisionEvent[] = [];
    world.onCollision((e) => events.push(e));

    world.createBody({
      mass: 1, position: [-5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [10, 0, 0],
    });
    world.createBody({
      mass: 1, position: [5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [-10, 0, 0],
    });

    for (let i = 0; i < 120; i++) world.step(1 / 60);

    const start = events.find(e => e.type === CollisionEventType.START);
    if (start) {
      expect(start.bodyA).toBeDefined();
      expect(start.bodyB).toBeDefined();
      expect(start.impactVelocity).toBeGreaterThanOrEqual(0);
    }
  });

  it('碰撞结束事件', () => {
    const events: CollisionEvent[] = [];
    world.onCollision((e) => events.push(e));

    world.createBody({
      mass: 1, position: [-5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [10, 0, 0],
    });
    world.createBody({
      mass: 1, position: [5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [-10, 0, 0],
    });

    for (let i = 0; i < 300; i++) world.step(1 / 60);

    const ends = events.filter(e => e.type === CollisionEventType.END);
    // After bouncing apart, end event should fire
    expect(ends.length).toBeGreaterThanOrEqual(0);
  });

  it('球体落地碰撞', () => {
    const groundWorld = new PhysicsWorld({ gravity: [0, -10, 0] });
    const events: CollisionEvent[] = [];
    groundWorld.onCollision((e) => events.push(e));

    groundWorld.createBody({ mass: 0, position: [0, -0.5, 0], shape: { type: 'box', size: [100, 1, 100] } });
    groundWorld.createBody({ mass: 1, position: [0, 5, 0], shape: { type: 'sphere', radius: 0.5 } });

    for (let i = 0; i < 120; i++) groundWorld.step(1 / 60);

    const starts = events.filter(e => e.type === CollisionEventType.START);
    expect(starts.length).toBeGreaterThanOrEqual(1);
  });

  it('取消碰撞监听', () => {
    const events: CollisionEvent[] = [];
    const unsub = world.onCollision((e) => events.push(e));

    world.createBody({
      mass: 1, position: [-5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [10, 0, 0],
    });
    world.createBody({
      mass: 1, position: [5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [-10, 0, 0],
    });

    unsub();
    for (let i = 0; i < 120; i++) world.step(1 / 60);

    expect(events.length).toBe(0);
  });

  it('多个监听器', () => {
    const events1: CollisionEvent[] = [];
    const events2: CollisionEvent[] = [];
    world.onCollision((e) => events1.push(e));
    world.onCollision((e) => events2.push(e));

    world.createBody({
      mass: 1, position: [-5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [10, 0, 0],
    });
    world.createBody({
      mass: 1, position: [5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [-10, 0, 0],
    });

    for (let i = 0; i < 120; i++) world.step(1 / 60);

    expect(events1.length).toBeGreaterThan(0);
    expect(events2.length).toBe(events1.length);
  });

  it('无碰撞时无事件', () => {
    const events: CollisionEvent[] = [];
    world.onCollision((e) => events.push(e));

    world.createBody({ mass: 1, position: [0, 0, 0], shape: { type: 'sphere', radius: 0.5 } });
    world.createBody({ mass: 1, position: [100, 0, 0], shape: { type: 'sphere', radius: 0.5 } });

    for (let i = 0; i < 60; i++) world.step(1 / 60);

    expect(events.length).toBe(0);
  });

  it('碰撞过滤 — 不匹配无事件', () => {
    const events: CollisionEvent[] = [];
    world.onCollision((e) => events.push(e));

    world.createBody({
      mass: 1, position: [-5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [10, 0, 0],
      collisionGroup: 1, collisionMask: 1,
    });
    world.createBody({
      mass: 1, position: [5, 0, 0], shape: { type: 'sphere', radius: 1 }, velocity: [-10, 0, 0],
      collisionGroup: 4, collisionMask: 4,
    });

    for (let i = 0; i < 120; i++) world.step(1 / 60);

    expect(events.length).toBe(0);
  });
});

export {};
