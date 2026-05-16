import { describe, it, expect, beforeEach } from 'vitest';
import { Input } from '../../../engine/input/Input.js';

describe('Touch Joystick', () => {
  let input: Input;

  beforeEach(() => {
    input = new Input();
  });

  it('初始状态 — 无触摸', () => {
    expect(input.getJoystick()).toEqual({ x: 0, y: 0, magnitude: 0, isActive: false });
  });

  it('模拟触摸开始', () => {
    input.simulateTouchStart(0, 100, 200);
    expect(input.getTouchCount()).toBe(1);
  });

  it('模拟触摸移动 — 摇杆方向', () => {
    input.simulateTouchStart(0, 100, 200);
    input.simulateTouchMove(0, 150, 200);
    const js = input.getJoystick();
    expect(js.isActive).toBe(true);
    expect(js.x).toBeGreaterThan(0);
  });

  it('模拟触摸结束 — 摇杆归零', () => {
    input.simulateTouchStart(0, 100, 200);
    input.simulateTouchMove(0, 150, 200);
    input.simulateTouchEnd(0);
    const js = input.getJoystick();
    expect(js.isActive).toBe(false);
    expect(js.x).toBe(0);
    expect(js.y).toBe(0);
  });

  it('死区 — 小位移忽略', () => {
    input.simulateTouchStart(0, 100, 200);
    input.simulateTouchMove(0, 103, 200); // 3px < deadzone(10)
    const js = input.getJoystick();
    expect(js.magnitude).toBe(0);
    expect(js.x).toBe(0);
    expect(js.y).toBe(0);
  });

  it('摇杆幅度归一化 — 不超过 1', () => {
    input.simulateTouchStart(0, 100, 200);
    input.simulateTouchMove(0, 300, 400); // 200px each axis, huge displacement
    const js = input.getJoystick();
    expect(js.magnitude).toBeLessThanOrEqual(1);
    expect(Math.abs(js.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(js.y)).toBeLessThanOrEqual(1);
  });

  it('多点触控 — 只跟踪第一个触摸点', () => {
    input.simulateTouchStart(0, 100, 200);
    input.simulateTouchStart(1, 200, 300);
    input.simulateTouchMove(0, 150, 200);
    const js = input.getJoystick();
    expect(js.x).toBeGreaterThan(0);
    expect(input.getTouchCount()).toBe(2);
  });

  it('触摸点查询', () => {
    input.simulateTouchStart(0, 10, 20);
    input.simulateTouchStart(1, 30, 40);
    const touches = input.getTouches();
    expect(touches.length).toBe(2);
    expect(touches[0].x).toBe(10);
    expect(touches[1].x).toBe(30);
  });

  it('endFrame — 触摸状态持久', () => {
    input.simulateTouchStart(0, 100, 200);
    input.endFrame();
    expect(input.getTouchCount()).toBe(1);
    expect(input.getJoystick().isActive).toBe(true);
  });

  it('摇杆 Y 轴方向 — 向上为正', () => {
    input.simulateTouchStart(0, 100, 200);
    input.simulateTouchMove(0, 100, 150); // move up
    const js = input.getJoystick();
    expect(js.y).toBeGreaterThan(0);
  });

  it('配置死区大小', () => {
    input.setJoystickDeadzone(50);
    input.simulateTouchStart(0, 100, 200);
    input.simulateTouchMove(0, 130, 200); // 30px < deadzone(50)
    const js = input.getJoystick();
    expect(js.magnitude).toBe(0);
  });

  it('配置摇杆半径', () => {
    input.setJoystickRadius(50);
    input.simulateTouchStart(0, 100, 200);
    input.simulateTouchMove(0, 150, 200); // 50px = full radius
    const js = input.getJoystick();
    expect(js.magnitude).toBeCloseTo(1, 1);
  });
});

export {};
