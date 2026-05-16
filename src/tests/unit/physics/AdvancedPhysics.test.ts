import { describe, it, expect, beforeEach } from 'vitest';
import { PhysicsWorld } from '../../../engine/physics/PhysicsWorld.js';

describe('Buoyancy Zones', () => {
  let world: PhysicsWorld;

  beforeEach(() => {
    world = new PhysicsWorld({ gravity: [0, -10, 0] });
  });

  it('创建浮力区域', () => {
    const zone = world.createBuoyancyZone({
      position: [0, 0, 0],
      size: [10, 5, 10],
      waterLevel: 3,
    });
    expect(zone.id).toBeDefined();
    expect(zone.waterLevel).toBe(3);
  });

  it('物体在水面以下受浮力上浮', () => {
    world.createBuoyancyZone({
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

    for (let i = 0; i < 60; i++) world.step(1 / 60);
    // Body should have moved upward due to buoyancy
    expect(body.position[1]).toBeGreaterThan(1);
  });

  it('物体在水面以上不受浮力', () => {
    world.createBuoyancyZone({
      position: [0, 0, 0],
      size: [10, 10, 10],
      waterLevel: 0,
    });
    const body = world.createBody({
      mass: 1,
      position: [0, 10, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });

    for (let i = 0; i < 30; i++) world.step(1 / 60);
    // Body should fall normally (no buoyancy)
    expect(body.position[1]).toBeLessThan(10);
  });

  it('水流方向', () => {
    world.createBuoyancyZone({
      position: [0, 0, 0],
      size: [20, 5, 20],
      waterLevel: 3,
      flowDirection: [1, 0, 0],
      flowStrength: 5,
    });
    const body = world.createBody({
      mass: 1,
      position: [0, 2, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });

    for (let i = 0; i < 60; i++) world.step(1 / 60);
    // Body should drift in flow direction
    expect(body.position[0]).toBeGreaterThan(0);
  });

  it('removeBuoyancyZone — 移除区域', () => {
    const zone = world.createBuoyancyZone({
      position: [0, 0, 0],
      size: [10, 5, 10],
      waterLevel: 3,
    });
    expect(world.buoyancyZoneCount).toBe(1);
    world.removeBuoyancyZone(zone.id);
    expect(world.buoyancyZoneCount).toBe(0);
  });
});

describe('Force Zones', () => {
  let world: PhysicsWorld;

  beforeEach(() => {
    world = new PhysicsWorld({ gravity: [0, 0, 0] });
  });

  it('创建风力区域', () => {
    const zone = world.createForceZone({
      position: [0, 0, 0],
      size: [20, 10, 20],
      force: [10, 0, 0],
      type: 'wind',
    });
    expect(zone.id).toBeDefined();
    expect(zone.type).toBe('wind');
  });

  it('风力推动物体', () => {
    world.createForceZone({
      position: [0, 0, 0],
      size: [50, 10, 50],
      force: [10, 0, 0],
      type: 'wind',
    });
    const body = world.createBody({
      mass: 1,
      position: [0, 0, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });

    for (let i = 0; i < 60; i++) world.step(1 / 60);
    expect(body.position[0]).toBeGreaterThan(0);
  });

  it('上升气流', () => {
    world.createForceZone({
      position: [0, 0, 0],
      radius: 5,
      force: [0, 20, 0],
      type: 'updraft',
    });
    const body = world.createBody({
      mass: 1,
      position: [0, 1, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });

    for (let i = 0; i < 60; i++) world.step(1 / 60);
    expect(body.position[1]).toBeGreaterThan(1);
  });

  it('力衰减 — inverse_square', () => {
    world.createForceZone({
      position: [0, 0, 0],
      radius: 20,
      force: [0, 100, 0],
      type: 'updraft',
      falloff: 'inverse_square',
    });
    const near = world.createBody({ mass: 1, position: [0, 1, 0], shape: { type: 'sphere', radius: 0.5 } });
    const far = world.createBody({ mass: 1, position: [0, 15, 0], shape: { type: 'sphere', radius: 0.5 } });

    // After one step, check velocities (not positions — bodies diverge fast)
    world.step(1 / 60);
    expect(near.velocity[1]).toBeGreaterThan(far.velocity[1]);
  });

  it('removeForceZone — 移除', () => {
    const zone = world.createForceZone({
      position: [0, 0, 0],
      size: [10, 10, 10],
      force: [1, 0, 0],
      type: 'wind',
    });
    expect(world.forceZoneCount).toBe(1);
    world.removeForceZone(zone.id);
    expect(world.forceZoneCount).toBe(0);
  });
});

describe('Explosion', () => {
  it('爆炸推离物体', () => {
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    const body = world.createBody({
      mass: 1,
      position: [5, 0, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });

    world.applyExplosion({
      position: [0, 0, 0],
      radius: 10,
      force: 100,
    });

    for (let i = 0; i < 60; i++) world.step(1 / 60);
    expect(body.position[0]).toBeGreaterThan(5);
  });

  it('爆炸范围外不受影响', () => {
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    const body = world.createBody({
      mass: 1,
      position: [100, 0, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });

    world.applyExplosion({
      position: [0, 0, 0],
      radius: 10,
      force: 100,
    });

    for (let i = 0; i < 10; i++) world.step(1 / 60);
    expect(body.position[0]).toBeCloseTo(100, 0);
  });

  it('爆炸 upwardBias', () => {
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    const body = world.createBody({
      mass: 1,
      position: [3, 0, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });

    world.applyExplosion({
      position: [0, 0, 0],
      radius: 10,
      force: 50,
      upwardBias: 0.5,
    });

    for (let i = 0; i < 60; i++) world.step(1 / 60);
    expect(body.velocity[1]).toBeGreaterThan(0);
  });

  it('爆炸衰减 — linear', () => {
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    const near = world.createBody({ mass: 1, position: [2, 0, 0], shape: { type: 'sphere', radius: 0.5 } });
    const far = world.createBody({ mass: 1, position: [8, 0, 0], shape: { type: 'sphere', radius: 0.5 } });

    world.applyExplosion({
      position: [0, 0, 0],
      radius: 10,
      force: 100,
      falloff: 'linear',
    });

    // Check velocity right after explosion (one step)
    world.step(1 / 60);
    expect(near.velocity[0]).toBeGreaterThan(far.velocity[0]);
  });
});

describe('Surface Velocity', () => {
  it('传送带推动物体', () => {
    const world = new PhysicsWorld({ gravity: [0, -10, 0] });
    // Static ground acting as conveyor
    world.createBody({
      mass: 0,
      position: [0, -0.5, 0],
      shape: { type: 'box', size: [20, 1, 20] },
      surfaceVelocity: [5, 0, 0],
    });
    const box = world.createBody({
      mass: 1,
      position: [0, 1, 0],
      shape: { type: 'box', size: [1, 1, 1] },
    });

    for (let i = 0; i < 120; i++) world.step(1 / 60);
    // Box should have moved in X direction due to conveyor
    expect(box.position[0]).toBeGreaterThan(0);
  });
});

export {};
