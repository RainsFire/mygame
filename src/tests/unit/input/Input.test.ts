import { describe, it, expect, beforeEach } from 'vitest';
import { Input } from '../../../engine/input/Input.js';

describe('Input', () => {
  let input: Input;

  beforeEach(() => {
    input = new Input();
  });

  it('初始状态 — 无按键', () => {
    expect(input.isKeyDown('a')).toBe(false);
    expect(input.isKeyJustPressed('a')).toBe(false);
  });

  it('模拟按键按下', () => {
    input.simulateKeyDown('w');
    expect(input.isKeyDown('w')).toBe(true);
    expect(input.isKeyJustPressed('w')).toBe(true);
  });

  it('模拟按键释放', () => {
    input.simulateKeyDown('w');
    input.simulateKeyUp('w');
    expect(input.isKeyDown('w')).toBe(false);
    expect(input.isKeyJustReleased('w')).toBe(true);
  });

  it('endFrame — 清理瞬时状态', () => {
    input.simulateKeyDown('a');
    input.endFrame();
    expect(input.isKeyJustPressed('a')).toBe(false);
  });

  it('方向映射 — WASD', () => {
    input.simulateKeyDown('w');
    input.simulateKeyDown('d');
    const dir = input.getDirection();
    expect(dir.x).toBeGreaterThan(0); // right
    expect(dir.y).toBeGreaterThan(0); // up
  });

  it('方向映射 — 箭头键', () => {
    input.simulateKeyDown('ArrowLeft');
    const dir = input.getDirection();
    expect(dir.x).toBeLessThan(0);
  });

  it('多键组合', () => {
    input.simulateKeyDown('w');
    input.simulateKeyDown('a');
    expect(input.isKeyDown('w')).toBe(true);
    expect(input.isKeyDown('a')).toBe(true);
  });

  it('getAxis — 单轴', () => {
    input.simulateKeyDown('d');
    expect(input.getAxisX()).toBe(1);
  });

  it('getAxis — 无输入返回 0', () => {
    expect(input.getAxisX()).toBe(0);
    expect(input.getAxisY()).toBe(0);
  });

  it('simulateKeyDown — 持续按住不算 justPressed', () => {
    input.simulateKeyDown('a');
    input.endFrame();
    input.simulateKeyDown('a'); // 再次按下（已按住）
    expect(input.isKeyJustPressed('a')).toBe(false);
  });
});