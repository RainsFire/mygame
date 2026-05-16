import { describe, it, expect, beforeEach } from 'vitest';
import { ObjectPool } from '../../../engine/utils/ObjectPool.js';

describe('ObjectPool', () => {
  let pool: ObjectPool<{ x: number; y: number }>;

  beforeEach(() => {
    pool = new ObjectPool(
      () => ({ x: 0, y: 0 }),
      (obj) => { obj.x = 0; obj.y = 0; },
      5,
    );
  });

  it('get — 从池中获取对象', () => {
    const obj = pool.get();
    expect(obj).toBeDefined();
    expect(obj.x).toBe(0);
  });

  it('get — 预分配耗尽时创建新对象', () => {
    for (let i = 0; i < 5; i++) pool.get();
    const obj = pool.get();
    expect(obj).toBeDefined();
  });

  it('release — 回收对象到池中', () => {
    const obj = pool.get();
    obj.x = 42;
    pool.release(obj);
    const obj2 = pool.get();
    expect(obj2.x).toBe(0); // reset 回调已重置
  });

  it('release — 池满时丢弃', () => {
    const objects = [];
    for (let i = 0; i < 10; i++) objects.push(pool.get());
    for (const obj of objects) pool.release(obj);
    // 不应崩溃，多余的对象被丢弃
    expect(pool.available).toBeLessThanOrEqual(pool.maxSize);
  });

  it('available — 返回可用数量', () => {
    expect(pool.available).toBe(5);
    pool.get();
    expect(pool.available).toBe(4);
  });

  it('预分配 — 初始容量正确', () => {
    expect(pool.available).toBe(5);
  });

  it('expand — 动态扩展', () => {
    pool.expand(3);
    expect(pool.available).toBe(8);
  });

  it('clear — 清空池', () => {
    pool.clear();
    expect(pool.available).toBe(0);
  });
});