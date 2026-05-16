import { describe, it, expect } from 'vitest';
import { Vec3 } from '../../../engine/math/Vec3.js';

describe('Vec3', () => {
  it('构造 — 默认零向量', () => {
    const v = new Vec3();
    expect(v.x).toBe(0);
    expect(v.y).toBe(0);
    expect(v.z).toBe(0);
  });

  it('构造 — 指定分量', () => {
    const v = new Vec3(1, 2, 3);
    expect(v.x).toBe(1);
    expect(v.y).toBe(2);
    expect(v.z).toBe(3);
  });

  it('set — 设置分量', () => {
    const v = new Vec3();
    v.set(4, 5, 6);
    expect(v.x).toBe(4);
    expect(v.y).toBe(5);
    expect(v.z).toBe(6);
  });

  it('clone — 深拷贝', () => {
    const a = new Vec3(1, 2, 3);
    const b = a.clone();
    expect(b.x).toBe(1);
    expect(b).not.toBe(a);
    b.x = 99;
    expect(a.x).toBe(1);
  });

  it('copy — 从另一个向量复制', () => {
    const a = new Vec3(1, 2, 3);
    const b = new Vec3();
    b.copy(a);
    expect(b.x).toBe(1);
  });

  it('add — 向量加法', () => {
    const a = new Vec3(1, 2, 3);
    const b = new Vec3(4, 5, 6);
    const c = a.add(b);
    expect(c.x).toBe(5);
    expect(c.y).toBe(7);
    expect(c.z).toBe(9);
    expect(c).toBe(a); // 就地修改
  });

  it('sub — 向量减法', () => {
    const a = new Vec3(4, 5, 6);
    const b = new Vec3(1, 2, 3);
    a.sub(b);
    expect(a.x).toBe(3);
    expect(a.y).toBe(3);
    expect(a.z).toBe(3);
  });

  it('scale — 标量乘法', () => {
    const v = new Vec3(1, 2, 3);
    v.scale(2);
    expect(v.x).toBe(2);
    expect(v.y).toBe(4);
    expect(v.z).toBe(6);
  });

  it('dot — 点积', () => {
    const a = new Vec3(1, 0, 0);
    const b = new Vec3(0, 1, 0);
    expect(a.dot(b)).toBe(0);
    expect(a.dot(new Vec3(1, 0, 0))).toBe(1);
  });

  it('cross — 叉积', () => {
    const a = new Vec3(1, 0, 0);
    const b = new Vec3(0, 1, 0);
    const c = Vec3.cross(a, b);
    expect(c.x).toBe(0);
    expect(c.y).toBe(0);
    expect(c.z).toBe(1);
  });

  it('length — 向量长度', () => {
    const v = new Vec3(3, 4, 0);
    expect(v.length()).toBe(5);
  });

  it('lengthSq — 长度平方', () => {
    const v = new Vec3(3, 4, 0);
    expect(v.lengthSq()).toBe(25);
  });

  it('normalize — 归一化', () => {
    const v = new Vec3(3, 4, 0);
    v.normalize();
    expect(v.length()).toBeCloseTo(1, 10);
    expect(v.x).toBeCloseTo(0.6, 10);
  });

  it('normalize — 零向量不崩溃', () => {
    const v = new Vec3(0, 0, 0);
    v.normalize();
    expect(v.x).toBe(0);
  });

  it('distance — 两点距离', () => {
    const a = new Vec3(0, 0, 0);
    const b = new Vec3(3, 4, 0);
    expect(a.distance(b)).toBe(5);
  });

  it('lerp — 线性插值', () => {
    const a = new Vec3(0, 0, 0);
    const b = new Vec3(10, 10, 10);
    const c = Vec3.lerp(a, b, 0.5);
    expect(c.x).toBe(5);
    expect(c.y).toBe(5);
    expect(c.z).toBe(5);
  });

  it('toArray / fromArray', () => {
    const v = new Vec3(1, 2, 3);
    expect(v.toArray()).toEqual([1, 2, 3]);
    const u = Vec3.fromArray([4, 5, 6]);
    expect(u.x).toBe(4);
  });

  it('equals — 相等比较', () => {
    const a = new Vec3(1, 2, 3);
    const b = new Vec3(1, 2, 3);
    const c = new Vec3(1, 2, 4);
    expect(a.equals(b)).toBe(true);
    expect(a.equals(c)).toBe(false);
  });
});