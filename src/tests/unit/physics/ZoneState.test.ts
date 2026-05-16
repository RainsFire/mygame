import { describe, it, expect } from 'vitest';
import * as CANNON from 'cannon-es';
import { PhysicsWorld } from '../../../engine/physics/PhysicsWorld.js';
import { ConstraintType } from '../../../engine/physics/types.js';
import type { ConstraintBrokenEvent } from '../../../engine/physics/types.js';

describe('Zone State Tracking', () => {
  it('getBuoyancyZoneState — 返回区域内物体', () => {
    const world = new PhysicsWorld({ gravity: [0, -10, 0] });
    const zone = world.createBuoyancyZone({
      position: [0, 0, 0],
      size: [10, 10, 10],
      waterLevel: 5,
      waterDensity: 2,
    });
    const body = world.createBody({
      mass: 1,
      position: [0, 2, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });

    // Step to trigger buoyancy force application and body tracking
    for (let i = 0; i < 5; i++) world.step(1 / 60);

    const state = world.getBuoyancyZoneState(zone.id);
    expect(state).not.toBeNull();
    expect(state!.id).toBe(String(zone.id));
    expect(state!.waterLevel).toBe(5);
    expect(state!.active).toBe(true);
    expect(state!.bodiesInside.length).toBeGreaterThan(0);
    expect(state!.bodiesInside[0].id).toBe(String(body.id));
  });

  it('getBuoyancyZoneState — 不存在的区域', () => {
    const world = new PhysicsWorld({ gravity: [0, -10, 0] });
    expect(world.getBuoyancyZoneState(999)).toBeNull();
  });

  it('getBuoyancyZoneState — 物体在水面以上不在列表中', () => {
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    const zone = world.createBuoyancyZone({
      position: [0, 0, 0],
      size: [10, 10, 10],
      waterLevel: 2,
    });
    world.createBody({
      mass: 1,
      position: [0, 8, 0], // Above waterLevel
      shape: { type: 'sphere', radius: 0.5 },
    });

    world.step(1 / 60);
    const state = world.getBuoyancyZoneState(zone.id);
    expect(state!.bodiesInside.length).toBe(0);
  });

  it('getForceZoneState — 返回区域内物体', () => {
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    const zone = world.createForceZone({
      position: [0, 0, 0],
      size: [20, 10, 20],
      force: [10, 0, 0],
      type: 'wind',
    });
    world.createBody({
      mass: 1,
      position: [0, 0, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });

    world.step(1 / 60);
    const state = world.getForceZoneState(zone.id);
    expect(state).not.toBeNull();
    expect(state!.id).toBe(String(zone.id));
    expect(state!.type).toBe('wind');
    expect(state!.active).toBe(true);
    expect(state!.bodiesInside.length).toBeGreaterThan(0);
  });

  it('getForceZoneState — 不存在的区域', () => {
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    expect(world.getForceZoneState(999)).toBeNull();
  });

  it('getForceZoneState — 球形范围', () => {
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    const zone = world.createForceZone({
      position: [0, 0, 0],
      radius: 5,
      force: [0, 10, 0],
      type: 'updraft',
    });
    world.createBody({ mass: 1, position: [0, 1, 0], shape: { type: 'sphere', radius: 0.5 } });
    world.createBody({ mass: 1, position: [20, 1, 0], shape: { type: 'sphere', radius: 0.5 } });

    world.step(1 / 60);
    const state = world.getForceZoneState(zone.id);
    expect(state!.bodiesInside.length).toBe(1);
    expect(state!.size).toBeNull();
    expect(state!.radius).toBe(5);
  });
});

describe('Constraint Breaking', () => {
  it('onConstraintBroken — 约束断裂事件', () => {
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    const bodyA = world.createBody({ mass: 0, position: [0, 0, 0], shape: { type: 'sphere', radius: 0.5 } });
    const bodyB = world.createBody({ mass: 1, position: [3, 0, 0], shape: { type: 'sphere', radius: 0.5 } });
    world.createConstraint({ type: ConstraintType.DISTANCE, bodyA: bodyA.id, bodyB: bodyB.id, distance: 3 });

    const broken: ConstraintBrokenEvent[] = [];
    world.onConstraintBroken(e => broken.push(e));

    // Force bodyB far away by applying huge force
    bodyB._body.applyForce(new CANNON.Vec3(100000, 0, 0));
    for (let i = 0; i < 120; i++) world.step(1 / 60);

    // Constraint should have broken (lambda > 10000)
    expect(broken.length).toBeGreaterThan(0);
    expect(broken[0].constraintId).toBeDefined();
    expect(broken[0].type).toBe(ConstraintType.DISTANCE);
  });

  it('onConstraintBroken — 取消监听', () => {
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    const bodyA = world.createBody({ mass: 0, position: [0, 0, 0], shape: { type: 'sphere', radius: 0.5 } });
    const bodyB = world.createBody({ mass: 1, position: [3, 0, 0], shape: { type: 'sphere', radius: 0.5 } });
    world.createConstraint({ type: ConstraintType.DISTANCE, bodyA: bodyA.id, bodyB: bodyB.id, distance: 3 });

    const broken: ConstraintBrokenEvent[] = [];
    const unsub = world.onConstraintBroken(e => broken.push(e));
    unsub();

    bodyB._body.applyForce(new CANNON.Vec3(100000, 0, 0));
    for (let i = 0; i < 120; i++) world.step(1 / 60);

    expect(broken.length).toBe(0);
  });
});

export {};
