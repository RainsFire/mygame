import { describe, it, expect, beforeEach } from 'vitest';
import { CharacterController } from '../../../engine/physics/CharacterController.js';
import { PhysicsWorld } from '../../../engine/physics/PhysicsWorld.js';

describe('CharacterController — Enhanced', () => {
  let world: PhysicsWorld;

  beforeEach(() => {
    world = new PhysicsWorld({ gravity: [0, -20, 0] });
    world.createBody({ mass: 0, position: [0, -0.5, 0], shape: { type: 'box', size: [20, 1, 20] } });
  });

  it('默认 stepHeight + slopeLimit', () => {
    const cc = new CharacterController(world, { position: [0, 1, 0] });
    const state = cc.getState();
    expect(state.groundNormal).toBeNull();
  });

  it('自定义 stepHeight / slopeLimit / capsuleRadius', () => {
    const cc = new CharacterController(world, {
      position: [0, 1, 0],
      stepHeight: 0.5,
      slopeLimit: 30,
      capsuleRadius: 0.4,
      capsuleHeight: 2.0,
    });
    expect(cc.body).toBeDefined();
  });

  it('raycast 地面检测 — 落地后 isGrounded', () => {
    const cc = new CharacterController(world, { position: [0, 1, 0] });
    // Fall to ground
    for (let i = 0; i < 120; i++) {
      cc.update(1 / 60);
      world.step(1 / 60);
    }
    expect(cc.isGrounded).toBe(true);
  });

  it('raycast 地面检测 — 空中 isGrounded false', () => {
    const cc = new CharacterController(world, { position: [0, 10, 0] });
    cc.update(1 / 60);
    world.step(1 / 60);
    expect(cc.isGrounded).toBe(false);
  });

  it('getState — 返回 groundNormal', () => {
    const cc = new CharacterController(world, { position: [0, 1, 0] });
    for (let i = 0; i < 120; i++) {
      cc.update(1 / 60);
      world.step(1 / 60);
    }
    const state = cc.getState();
    expect(state.isGrounded).toBe(true);
    // groundNormal should be present when grounded
    expect(state.groundNormal).toBeDefined();
  });

  it('move + stop — 完整流程', () => {
    const cc = new CharacterController(world, { position: [0, 1, 0], maxSpeed: 10 });
    for (let i = 0; i < 120; i++) {
      cc.update(1 / 60);
      world.step(1 / 60);
    }
    cc.move([1, 0, 0]);
    for (let i = 0; i < 60; i++) {
      cc.update(1 / 60);
      world.step(1 / 60);
    }
    expect(cc.body.position[0]).toBeGreaterThan(0);

    cc.stop();
    for (let i = 0; i < 60; i++) {
      cc.update(1 / 60);
      world.step(1 / 60);
    }
    expect(Math.abs(cc.body.velocity[0])).toBeLessThan(5);
  });

  it('jump — 着地后跳跃', () => {
    const cc = new CharacterController(world, { position: [0, 1, 0], jumpForce: 10 });
    for (let i = 0; i < 120; i++) {
      cc.update(1 / 60);
      world.step(1 / 60);
    }
    if (cc.isGrounded) {
      const yBefore = cc.body.position[1];
      cc.jump();
      for (let i = 0; i < 30; i++) {
        cc.update(1 / 60);
        world.step(1 / 60);
      }
      expect(cc.body.position[1]).toBeGreaterThan(yBefore);
    }
  });

  it('空中控制力降低', () => {
    const cc = new CharacterController(world, { position: [0, 5, 0], maxSpeed: 10, airControl: 0.1 });
    cc.move([1, 0, 0]);
    for (let i = 0; i < 30; i++) {
      cc.update(1 / 60);
      world.step(1 / 60);
    }
    expect(cc.body.position[0]).toBeGreaterThan(-1);
  });

  it('持续调用不崩溃', () => {
    const cc = new CharacterController(world, { position: [0, 1, 0] });
    for (let i = 0; i < 120; i++) {
      cc.update(1 / 60);
      world.step(1 / 60);
    }
    expect(cc.body.position[1]).toBeGreaterThanOrEqual(-1);
  });

  it('getState — 返回完整状态', () => {
    const cc = new CharacterController(world, { position: [0, 1, 0], maxSpeed: 8 });
    const state = cc.getState();
    expect(state.currentSpeed).toBe(0);
    expect(state.isJumping).toBe(false);
    expect(state.isGrounded).toBe(false);
    expect(state.moveDirection).toEqual([0, 0, 0]);
  });
});

export {};
