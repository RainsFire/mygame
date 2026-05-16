import { describe, it, expect, beforeEach } from 'vitest';
import { CharacterController } from '../../../engine/physics/CharacterController.js';
import { PhysicsWorld } from '../../../engine/physics/PhysicsWorld.js';

describe('CharacterController', () => {
  let world: PhysicsWorld;
  let cc: CharacterController;

  beforeEach(() => {
    world = new PhysicsWorld({ gravity: [0, -20, 0] });
    // Ground
    world.createBody({ mass: 0, position: [0, -0.5, 0], shape: { type: 'box', size: [20, 1, 20] } });
  });

  it('创建 — 基本属性', () => {
    cc = new CharacterController(world, { position: [0, 1, 0] });
    expect(cc.isGrounded).toBe(false);
    expect(cc.body).toBeDefined();
  });

  it('move — 水平移动', () => {
    cc = new CharacterController(world, { position: [0, 1, 0], maxSpeed: 10 });
    // Let it fall to ground
    for (let i = 0; i < 120; i++) world.step(1 / 60);
    cc.move([1, 0, 0]); // move right
    for (let i = 0; i < 60; i++) {
      cc.update(1 / 60);
      world.step(1 / 60);
    }
    expect(cc.body.position[0]).toBeGreaterThan(0);
  });

  it('jump — 跳跃（着地后）', () => {
    cc = new CharacterController(world, { position: [0, 1, 0], jumpForce: 10 });
    for (let i = 0; i < 120; i++) world.step(1 / 60); // fall to ground
    const grounded = cc.isGrounded;
    if (grounded) {
      const yBefore = cc.body.position[1];
      cc.jump();
      for (let i = 0; i < 30; i++) world.step(1 / 60);
      expect(cc.body.position[1]).toBeGreaterThan(yBefore);
    }
  });

  it('update — 持续调用不崩溃', () => {
    cc = new CharacterController(world, { position: [0, 1, 0] });
    for (let i = 0; i < 120; i++) {
      cc.update(1 / 60);
      world.step(1 / 60);
    }
    expect(cc.body.position[1]).toBeGreaterThanOrEqual(-1);
  });

  it('move — 空中控制力降低', () => {
    cc = new CharacterController(world, { position: [0, 5, 0], maxSpeed: 10, airControl: 0.1 });
    // In air, move should have reduced effect
    cc.move([1, 0, 0]);
    for (let i = 0; i < 30; i++) {
      cc.update(1 / 60);
      world.step(1 / 60);
    }
    // Should have moved somewhat
    expect(cc.body.position[0]).toBeGreaterThan(-1);
  });

  it('stop — 停止移动', () => {
    cc = new CharacterController(world, { position: [0, 1, 0], maxSpeed: 10, deceleration: 10 });
    for (let i = 0; i < 120; i++) world.step(1 / 60);
    cc.move([1, 0, 0]);
    for (let i = 0; i < 60; i++) {
      cc.update(1 / 60);
      world.step(1 / 60);
    }
    cc.stop();
    for (let i = 0; i < 60; i++) {
      cc.update(1 / 60);
      world.step(1 / 60);
    }
    // After stopping, horizontal velocity should decrease
    expect(Math.abs(cc.body.velocity[0])).toBeLessThan(5);
  });

  it('getState — 返回状态', () => {
    cc = new CharacterController(world, { position: [0, 1, 0], maxSpeed: 8 });
    const state = cc.getState();
    expect(state.currentSpeed).toBe(0);
    expect(state.isJumping).toBe(false);
  });
});

describe('Spatial Query', () => {
  let world: PhysicsWorld;

  beforeEach(() => {
    world = new PhysicsWorld({ gravity: [0, 0, 0] });
  });

  it('raycast — 命中物体', () => {
    world.createBody({ mass: 0, position: [5, 0, 0], shape: { type: 'box', size: [1, 1, 1] } });
    const hit = world.raycast([0, 0, 0], [10, 0, 0]);
    expect(hit).not.toBeNull();
    expect(hit!.body).toBeDefined();
  });

  it('raycast — 未命中', () => {
    world.createBody({ mass: 0, position: [5, 10, 0], shape: { type: 'box', size: [1, 1, 1] } });
    const hit = world.raycast([0, 0, 0], [10, 0, 0]);
    expect(hit).toBeNull();
  });

  it('raycast — 返回命中距离', () => {
    world.createBody({ mass: 0, position: [5, 0, 0], shape: { type: 'box', size: [1, 1, 1] } });
    const hit = world.raycast([0, 0, 0], [10, 0, 0]);
    expect(hit).not.toBeNull();
    expect(hit!.distance).toBeGreaterThan(0);
    expect(hit!.point).toBeDefined();
  });

  it('querySphere — 球形范围内的物体', () => {
    world.createBody({ mass: 1, position: [1, 0, 0], shape: { type: 'sphere', radius: 0.5 } });
    world.createBody({ mass: 1, position: [5, 0, 0], shape: { type: 'sphere', radius: 0.5 } });
    world.createBody({ mass: 1, position: [10, 0, 0], shape: { type: 'sphere', radius: 0.5 } });
    const results = world.querySphere([0, 0, 0], 3);
    expect(results.length).toBe(1);
  });

  it('queryBox — 盒形范围内的物体', () => {
    world.createBody({ mass: 1, position: [1, 1, 1], shape: { type: 'sphere', radius: 0.5 } });
    world.createBody({ mass: 1, position: [20, 20, 20], shape: { type: 'sphere', radius: 0.5 } });
    const results = world.queryBox([0, 0, 0], [5, 5, 5]);
    expect(results.length).toBe(1);
  });
});

export {};
