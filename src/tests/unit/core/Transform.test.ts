import { describe, it, expect, beforeEach } from 'vitest';
import { Transform } from '../../../engine/core/Transform.js';

describe('Transform', () => {
  let t: Transform;

  beforeEach(() => {
    t = new Transform();
  });

  it('默认值', () => {
    expect(t.x).toBe(0);
    expect(t.y).toBe(0);
    expect(t.z).toBe(0);
    expect(t.rotationX).toBe(0);
    expect(t.rotationY).toBe(0);
    expect(t.rotationZ).toBe(0);
    expect(t.scaleX).toBe(1);
    expect(t.scaleY).toBe(1);
    expect(t.scaleZ).toBe(1);
  });

  it('setPosition', () => {
    t.setPosition(1, 2, 3);
    expect(t.x).toBe(1);
    expect(t.y).toBe(2);
    expect(t.z).toBe(3);
  });

  it('setRotation', () => {
    t.setRotation(0.5, 1.0, 1.5);
    expect(t.rotationX).toBe(0.5);
    expect(t.rotationY).toBe(1.0);
    expect(t.rotationZ).toBe(1.5);
  });

  it('setScale', () => {
    t.setScale(2, 3, 4);
    expect(t.scaleX).toBe(2);
    expect(t.scaleY).toBe(3);
    expect(t.scaleZ).toBe(4);
  });

  it('setScale — 统一缩放', () => {
    t.setScale(2);
    expect(t.scaleX).toBe(2);
    expect(t.scaleY).toBe(2);
    expect(t.scaleZ).toBe(2);
  });

  it('translate — 相对移动', () => {
    t.setPosition(1, 0, 0);
    t.translate(1, 2, 3);
    expect(t.x).toBe(2);
    expect(t.y).toBe(2);
    expect(t.z).toBe(3);
  });

  it('lookAt — 朝向目标', () => {
    t.setPosition(0, 0, 0);
    t.lookAt(0, 0, -1);
    // 检查旋转已设置（不精确比较角度）
    expect(t.rotationX !== 0 || t.rotationY !== 0 || t.rotationZ !== 0).toBe(true);
  });

  it('getPosition — 返回数组', () => {
    t.setPosition(1, 2, 3);
    expect(t.getPosition()).toEqual([1, 2, 3]);
  });

  it('getRotation — 返回数组', () => {
    t.setRotation(0.1, 0.2, 0.3);
    expect(t.getRotation()).toEqual([0.1, 0.2, 0.3]);
  });

  it('getScale — 返回数组', () => {
    t.setScale(2, 3, 4);
    expect(t.getScale()).toEqual([2, 3, 4]);
  });

  it('copyFrom — 从另一个 Transform 复制', () => {
    const source = new Transform();
    source.setPosition(5, 6, 7);
    source.setScale(2, 2, 2);
    t.copyFrom(source);
    expect(t.x).toBe(5);
    expect(t.scaleX).toBe(2);
  });
});