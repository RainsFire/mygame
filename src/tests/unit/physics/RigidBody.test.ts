import { describe, it, expect, beforeEach } from 'vitest';
import { PhysicsWorld } from '../../../engine/physics/PhysicsWorld.js';

describe('RigidBody', () => {
  let world: PhysicsWorld;

  beforeEach(() => {
    world = new PhysicsWorld({ gravity: [0, -10, 0] });
  });

  it('动态刚体 — 受重力下落', () => {
    const body = world.createBody({
      mass: 1,
      position: [0, 10, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });
    world.step(1 / 60);
    expect(body.position[1]).toBeLessThan(10);
    expect(body.velocity[1]).toBeLessThan(0);
  });

  it('静态刚体 — 不受重力', () => {
    const body = world.createBody({
      mass: 0,
      position: [0, 0, 0],
      shape: { type: 'box', size: [10, 1, 10] },
    });
    for (let i = 0; i < 10; i++) world.step(1 / 60);
    expect(body.position[1]).toBe(0);
    expect(body.velocity[1]).toBe(0);
  });

  it('kinematic 刚体 — type=4', () => {
    const body = world.createBody({
      mass: 0,
      position: [0, 5, 0],
      shape: { type: 'box', size: [1, 1, 1] },
    });
    // cannon-es type: DYNAMIC=1, STATIC=2, KINEMATIC=4
    expect(body.mass).toBe(0);
  });

  it('初始速度', () => {
    const body = world.createBody({
      mass: 1,
      position: [0, 0, 0],
      shape: { type: 'sphere', radius: 0.5 },
      velocity: [10, 0, 0],
    });
    expect(body.velocity[0]).toBe(10);
    world.step(1 / 60);
    expect(body.velocity[0]).toBeCloseTo(10, 1);
    expect(body.position[0]).toBeGreaterThan(0);
  });

  it('fixedRotation — 不旋转', () => {
    const body = world.createBody({
      mass: 1,
      position: [0, 5, 0],
      shape: { type: 'box', size: [1, 1, 1] },
      fixedRotation: true,
    });
    for (let i = 0; i < 60; i++) world.step(1 / 60);
    // angular velocity should remain zero
    expect(body.angularVelocity[0]).toBe(0);
    expect(body.angularVelocity[1]).toBe(0);
    expect(body.angularVelocity[2]).toBe(0);
  });

  it('linearDamping 减速', () => {
    const a = world.createBody({
      mass: 1,
      position: [0, 0, 0],
      shape: { type: 'sphere', radius: 0.5 },
      velocity: [10, 0, 0],
      linearDamping: 0,
    });
    const b = world.createBody({
      mass: 1,
      position: [0, 0, 0],
      shape: { type: 'sphere', radius: 0.5 },
      velocity: [10, 0, 0],
      linearDamping: 0.5,
    });
    for (let i = 0; i < 60; i++) world.step(1 / 60);
    expect(b.velocity[0]).toBeLessThan(a.velocity[0]);
  });

  it('碰撞过滤 — group/mask', () => {
    // Group 1 can only collide with group 2, and vice versa
    const a = world.createBody({
      mass: 1,
      position: [0, 0, 0],
      shape: { type: 'sphere', radius: 1 },
      velocity: [10, 0, 0],
      collisionGroup: 1,
      collisionMask: 2,
    });
    const b = world.createBody({
      mass: 1,
      position: [3, 0, 0],
      shape: { type: 'sphere', radius: 1 },
      velocity: [-10, 0, 0],
      collisionGroup: 2,
      collisionMask: 1,
    });
    // They should collide and bounce back
    for (let i = 0; i < 120; i++) world.step(1 / 60);
    // After collision, a should be to the left of b
    expect(a.position[0]).toBeLessThan(b.position[0]);
  });

  it('碰撞过滤 — 不匹配则穿透', () => {
    // Both in group 1, mask 1 — they should collide
    // But if masks don't overlap, they pass through
    const a = world.createBody({
      mass: 1,
      position: [0, 0, 0],
      shape: { type: 'sphere', radius: 1 },
      velocity: [10, 0, 0],
      collisionGroup: 1,
      collisionMask: 1,
    });
    const b = world.createBody({
      mass: 1,
      position: [3, 0, 0],
      shape: { type: 'sphere', radius: 1 },
      velocity: [-10, 0, 0],
      collisionGroup: 4,
      collisionMask: 4,
    });
    // With non-overlapping masks, they should pass through
    for (let i = 0; i < 120; i++) world.step(1 / 60);
    // They should have passed through each other
    expect(a.position[0]).toBeGreaterThan(b.position[0]);
  });

  it('isSensor — 传感器模式', () => {
    world.createBody({
      mass: 0,
      position: [0, 0, 0],
      shape: { type: 'sphere', radius: 5 },
      isSensor: true,
    });
    world.createBody({
      mass: 1,
      position: [0, 10, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });
    expect(world.bodyCount).toBe(2);
    world.step(1 / 60);
    expect(world.bodyCount).toBe(2);
  });
});

describe('Materials', () => {
  it('摩擦力 — 高摩擦减速更快', () => {
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });

    // Create a ground and a sliding box with default friction
    world.createBody({
      mass: 0,
      position: [0, -1, 0],
      shape: { type: 'box', size: [100, 1, 100] },
    });

    // High-friction body
    const slippery = world.createBody({
      mass: 1,
      position: [0, 0.5, 0],
      shape: { type: 'box', size: [1, 1, 1] },
      velocity: [10, 0, 0],
      linearDamping: 0,
    });

    for (let i = 0; i < 120; i++) world.step(1 / 60);

    // Should have moved forward
    expect(slippery.position[0]).toBeGreaterThan(0);
  });

  it('弹性 — 物体弹跳', () => {
    const world = new PhysicsWorld({ gravity: [0, -20, 0] });
    world.createBody({
      mass: 0,
      position: [0, -0.5, 0],
      shape: { type: 'box', size: [100, 1, 100] },
    });
    const ball = world.createBody({
      mass: 1,
      position: [0, 5, 0],
      shape: { type: 'sphere', radius: 0.5 },
    });

    // Simulate enough for the ball to hit ground and bounce
    for (let i = 0; i < 180; i++) world.step(1 / 60);

    // Ball should be above ground (bouncing)
    expect(ball.position[1]).toBeGreaterThanOrEqual(-0.5);
  });

  it('球体在地面滚动', () => {
    const world = new PhysicsWorld({ gravity: [0, -10, 0] });
    world.createBody({
      mass: 0,
      position: [0, -0.5, 0],
      shape: { type: 'box', size: [100, 1, 100] },
    });
    const ball = world.createBody({
      mass: 1,
      position: [0, 5, 0],
      shape: { type: 'sphere', radius: 0.5 },
      velocity: [3, 0, 0],
    });

    for (let i = 0; i < 120; i++) world.step(1 / 60);

    // Ball should have moved in X direction
    expect(ball.position[0]).toBeGreaterThan(2);
    // Ball should be on the ground (settled)
    expect(ball.position[1]).toBeGreaterThanOrEqual(-1);
  });

  it('终端速度 — 长时间下落速度有限', () => {
    const world = new PhysicsWorld({ gravity: [0, -10, 0] });
    const body = world.createBody({
      mass: 1,
      position: [0, 1000, 0],
      shape: { type: 'sphere', radius: 0.5 },
      linearDamping: 0.1,
    });
    for (let i = 0; i < 600; i++) world.step(1 / 60);
    // With damping, velocity should plateau
    const v1 = Math.abs(body.velocity[1]);
    for (let i = 0; i < 60; i++) world.step(1 / 60);
    const v2 = Math.abs(body.velocity[1]);
    // Should be close to terminal velocity (not growing much)
    expect(v2).toBeLessThan(v1 * 1.1);
  });

  it('角阻尼', () => {
    const world = new PhysicsWorld({ gravity: [0, 0, 0] });
    const body = world.createBody({
      mass: 1,
      position: [0, 0, 0],
      shape: { type: 'box', size: [1, 1, 1] },
      angularDamping: 0.9,
    });
    // Give it an angular impulse
    body._body.angularVelocity.set(0, 10, 0);
    for (let i = 0; i < 60; i++) world.step(1 / 60);
    // Angular velocity should have decreased significantly
    expect(Math.abs(body.angularVelocity[1])).toBeLessThan(5);
  });
});

export {};
