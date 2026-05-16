import { describe, it, expect, beforeEach } from 'vitest';
import { PhysicsWorld } from '../../../engine/physics/PhysicsWorld.js';
import { ConstraintType } from '../../../engine/physics/types.js';

describe('Constraints', () => {
  let world: PhysicsWorld;

  beforeEach(() => {
    world = new PhysicsWorld({ gravity: [0, -10, 0] });
  });

  it('Distance 约束 — 两球保持固定距离', () => {
    const a = world.createBody({ mass: 1, position: [0, 10, 0], shape: { type: 'sphere', radius: 0.5 } });
    const b = world.createBody({ mass: 1, position: [0, 12, 0], shape: { type: 'sphere', radius: 0.5 } });
    const constraint = world.createConstraint({
      type: ConstraintType.DISTANCE,
      bodyA: a.id,
      bodyB: b.id,
      distance: 2,
    });
    expect(constraint.id).toBeDefined();
    expect(constraint.type).toBe(ConstraintType.DISTANCE);

    for (let i = 0; i < 60; i++) world.step(1 / 60);

    const dist = Math.sqrt(
      Math.pow(b.position[0] - a.position[0], 2) +
      Math.pow(b.position[1] - a.position[1], 2) +
      Math.pow(b.position[2] - a.position[2], 2)
    );
    expect(dist).toBeCloseTo(2, 0);
  });

  it('PointToPoint 约束 — 连接两点', () => {
    const a = world.createBody({ mass: 1, position: [0, 10, 0], shape: { type: 'sphere', radius: 0.5 } });
    const b = world.createBody({ mass: 1, position: [2, 10, 0], shape: { type: 'sphere', radius: 0.5 } });
    const constraint = world.createConstraint({
      type: ConstraintType.POINT_TO_POINT,
      bodyA: a.id,
      bodyB: b.id,
      pivotA: [0.5, 0, 0],
      pivotB: [-0.5, 0, 0],
    });
    expect(constraint.type).toBe(ConstraintType.POINT_TO_POINT);
  });

  it('Hinge 约束 — 门铰链效果', () => {
    const door = world.createBody({
      mass: 5,
      position: [1, 5, 0],
      shape: { type: 'box', size: [2, 4, 0.2] },
    });
    const frame = world.createBody({
      mass: 0,
      position: [0, 5, 0],
      shape: { type: 'box', size: [0.1, 4, 0.1] },
    });
    const hinge = world.createConstraint({
      type: ConstraintType.HINGE,
      bodyA: frame.id,
      bodyB: door.id,
      pivotA: [0, 0, 0],
      pivotB: [-1, 0, 0],
      axisA: [0, 1, 0],
      axisB: [0, 1, 0],
    });
    expect(hinge.type).toBe(ConstraintType.HINGE);
    for (let i = 0; i < 60; i++) world.step(1 / 60);
    // Door should not have fallen away (it's constrained)
    expect(door.position[0]).toBeLessThan(5);
  });

  it('Lock 约束 — 固定两物体相对位置', () => {
    const a = world.createBody({ mass: 1, position: [0, 5, 0], shape: { type: 'sphere', radius: 0.5 } });
    const b = world.createBody({ mass: 1, position: [2, 5, 0], shape: { type: 'sphere', radius: 0.5 } });
    world.createConstraint({
      type: ConstraintType.LOCK,
      bodyA: a.id,
      bodyB: b.id,
    });
    const initialDist = 2;
    for (let i = 0; i < 60; i++) world.step(1 / 60);
    const dist = Math.sqrt(
      Math.pow(b.position[0] - a.position[0], 2) +
      Math.pow(b.position[1] - a.position[1], 2) +
      Math.pow(b.position[2] - a.position[2], 2)
    );
    expect(dist).toBeCloseTo(initialDist, 1);
  });

  it('Spring 弹簧效果', () => {
    const a = world.createBody({ mass: 1, position: [0, 10, 0], shape: { type: 'sphere', radius: 0.5 } });
    const anchor = world.createBody({ mass: 0, position: [0, 15, 0], shape: { type: 'sphere', radius: 0.5 } });
    const spring = world.createConstraint({
      type: ConstraintType.SPRING,
      bodyA: anchor.id,
      bodyB: a.id,
      restLength: 3,
      stiffness: 100,
      damping: 5,
    });
    expect(spring.type).toBe(ConstraintType.SPRING);
    for (let i = 0; i < 120; i++) world.step(1 / 60);
    // Ball should oscillate around equilibrium point
    expect(a.position[1]).toBeLessThan(15);
    expect(a.position[1]).toBeGreaterThan(5);
  });

  it('Rope 绳索效果 — maxLength 限制', () => {
    const ball = world.createBody({ mass: 1, position: [0, 5, 0], shape: { type: 'sphere', radius: 0.5 } });
    const anchor = world.createBody({ mass: 0, position: [0, 10, 0], shape: { type: 'sphere', radius: 0.5 } });
    world.createConstraint({
      type: ConstraintType.ROPE,
      bodyA: anchor.id,
      bodyB: ball.id,
      maxLength: 3,
    });
    // Let ball fall
    for (let i = 0; i < 120; i++) world.step(1 / 60);
    const dist = Math.sqrt(
      Math.pow(ball.position[0] - anchor.position[0], 2) +
      Math.pow(ball.position[1] - anchor.position[1], 2) +
      Math.pow(ball.position[2] - anchor.position[2], 2)
    );
    // Ball should be within rope length (plus some tolerance)
    expect(dist).toBeLessThanOrEqual(4);
  });

  it('removeConstraint — 移除约束', () => {
    const a = world.createBody({ mass: 1, position: [0, 10, 0], shape: { type: 'sphere', radius: 0.5 } });
    const b = world.createBody({ mass: 1, position: [0, 12, 0], shape: { type: 'sphere', radius: 0.5 } });
    const c = world.createConstraint({
      type: ConstraintType.DISTANCE,
      bodyA: a.id,
      bodyB: b.id,
      distance: 2,
    });
    expect(world.constraintCount).toBe(1);
    world.removeConstraint(c.id);
    expect(world.constraintCount).toBe(0);
  });

  it('getConstraint — 查询约束', () => {
    const a = world.createBody({ mass: 1, position: [0, 10, 0], shape: { type: 'sphere', radius: 0.5 } });
    const b = world.createBody({ mass: 1, position: [0, 12, 0], shape: { type: 'sphere', radius: 0.5 } });
    const c = world.createConstraint({
      type: ConstraintType.DISTANCE,
      bodyA: a.id,
      bodyB: b.id,
      distance: 2,
    });
    const found = world.getConstraint(c.id);
    expect(found).toBeDefined();
    expect(found!.type).toBe(ConstraintType.DISTANCE);
  });

  it('多个约束同时存在', () => {
    const a = world.createBody({ mass: 1, position: [0, 10, 0], shape: { type: 'sphere', radius: 0.5 } });
    const b = world.createBody({ mass: 1, position: [2, 10, 0], shape: { type: 'sphere', radius: 0.5 } });
    const c = world.createBody({ mass: 1, position: [4, 10, 0], shape: { type: 'sphere', radius: 0.5 } });

    world.createConstraint({ type: ConstraintType.DISTANCE, bodyA: a.id, bodyB: b.id, distance: 2 });
    world.createConstraint({ type: ConstraintType.DISTANCE, bodyA: b.id, bodyB: c.id, distance: 2 });

    expect(world.constraintCount).toBe(2);
  });
});

export {};
