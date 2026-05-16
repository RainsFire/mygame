import { describe, it, expect, beforeEach } from 'vitest';
import { Camera } from '../../../engine/camera/Camera.js';

describe('Camera', () => {
  let camera: Camera;

  beforeEach(() => {
    camera = new Camera(800, 600);
  });

  it('构造 — 默认值', () => {
    expect(camera.fov).toBe(60);
    expect(camera.near).toBe(0.1);
    expect(camera.far).toBe(1000);
    expect(camera.zoom).toBe(1);
  });

  it('setPosition — 设置位置', () => {
    camera.setPosition(1, 2, 3);
    expect(camera.x).toBe(1);
    expect(camera.y).toBe(2);
    expect(camera.z).toBe(3);
  });

  it('setTarget — 设置目标', () => {
    camera.setTarget(0, 0, 0);
    expect(camera.targetX).toBe(0);
    expect(camera.targetY).toBe(0);
    expect(camera.targetZ).toBe(0);
  });

  it('follow — 跟随对象', () => {
    const target = { x: 10, y: 5, z: 0 };
    camera.follow(target);
    camera.update(0.016);
    expect(camera.targetX).toBe(10);
    expect(camera.targetY).toBe(5);
  });

  it('stopFollow — 停止跟随', () => {
    camera.follow({ x: 10, y: 5, z: 0 });
    camera.stopFollow();
    camera.update(0.016);
    // target should not change after stopFollow
    expect(camera.targetX).toBe(0);
  });

  it('shake — 抖动效果', () => {
    camera.shake(5, 0.5);
    expect(camera.shakeIntensity).toBe(5);
    expect(camera.shakeDuration).toBe(0.5);
  });

  it('update — 抖动衰减', () => {
    camera.shake(10, 0.1);
    camera.update(0.2); // 超过持续时间
    expect(camera.shakeOffsetX).toBe(0);
    expect(camera.shakeOffsetY).toBe(0);
  });

  it('setZoom — 缩放', () => {
    camera.setZoom(2);
    expect(camera.zoom).toBe(2);
  });

  it('resize — 调整大小', () => {
    camera.resize(1024, 768);
    expect(camera.width).toBe(1024);
    expect(camera.height).toBe(768);
  });

  it('lookAt — 看向目标', () => {
    camera.setPosition(0, 10, 10);
    camera.lookAt(0, 0, 0);
    // 确认目标已设置
    expect(camera.targetX).toBe(0);
    expect(camera.targetY).toBe(0);
    expect(camera.targetZ).toBe(0);
  });
});