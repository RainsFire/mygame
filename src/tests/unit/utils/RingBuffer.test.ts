import { describe, it, expect } from 'vitest';
import { RingBuffer } from '../../../engine/utils/RingBuffer.js';

describe('RingBuffer', () => {
  it('构造 — 默认容量', () => {
    const buf = new RingBuffer<number>();
    expect(buf.capacity).toBe(1000);
    expect(buf.size).toBe(0);
  });

  it('构造 — 自定义容量', () => {
    const buf = new RingBuffer<number>(5);
    expect(buf.capacity).toBe(5);
  });

  it('push — 基本添加', () => {
    const buf = new RingBuffer<number>(5);
    buf.push(1);
    buf.push(2);
    buf.push(3);
    expect(buf.size).toBe(3);
  });

  it('push — 容量溢出时覆盖最旧', () => {
    const buf = new RingBuffer<number>(3);
    buf.push(1);
    buf.push(2);
    buf.push(3);
    buf.push(4); // 覆盖 1
    expect(buf.size).toBe(3);
    expect(buf.at(0)).toBe(2);
    expect(buf.at(1)).toBe(3);
    expect(buf.at(2)).toBe(4);
  });

  it('at — 正索引', () => {
    const buf = new RingBuffer<string>(5);
    buf.push('a');
    buf.push('b');
    buf.push('c');
    expect(buf.at(0)).toBe('a');
    expect(buf.at(1)).toBe('b');
    expect(buf.at(2)).toBe('c');
  });

  it('at — 越界返回 undefined', () => {
    const buf = new RingBuffer<number>(3);
    buf.push(1);
    expect(buf.at(5)).toBeUndefined();
    expect(buf.at(-1)).toBeUndefined();
  });

  it('peek — 查看最新元素', () => {
    const buf = new RingBuffer<number>(5);
    buf.push(10);
    buf.push(20);
    expect(buf.peek()).toBe(20);
  });

  it('peek — 空缓冲返回 undefined', () => {
    const buf = new RingBuffer<number>(5);
    expect(buf.peek()).toBeUndefined();
  });

  it('pop — 移除最新元素', () => {
    const buf = new RingBuffer<number>(5);
    buf.push(1);
    buf.push(2);
    const val = buf.pop();
    expect(val).toBe(2);
    expect(buf.size).toBe(1);
  });

  it('pop — 空缓冲返回 undefined', () => {
    const buf = new RingBuffer<number>(5);
    expect(buf.pop()).toBeUndefined();
  });

  it('clear — 清空缓冲', () => {
    const buf = new RingBuffer<number>(5);
    buf.push(1);
    buf.push(2);
    buf.clear();
    expect(buf.size).toBe(0);
    expect(buf.peek()).toBeUndefined();
  });

  it('迭代 — for-of 遍历', () => {
    const buf = new RingBuffer<number>(5);
    buf.push(10);
    buf.push(20);
    buf.push(30);
    const arr = [...buf];
    expect(arr).toEqual([10, 20, 30]);
  });

  it('迭代 — 溢出后遍历正确顺序', () => {
    const buf = new RingBuffer<number>(3);
    buf.push(1);
    buf.push(2);
    buf.push(3);
    buf.push(4);
    buf.push(5);
    const arr = [...buf];
    expect(arr).toEqual([3, 4, 5]);
  });

  it('toArray — 返回数组副本', () => {
    const buf = new RingBuffer<number>(5);
    buf.push(1);
    buf.push(2);
    const arr = buf.toArray();
    expect(arr).toEqual([1, 2]);
    expect(arr).not.toBe(buf.toArray()); // 不同引用
  });

  it('泛型 — 存储对象', () => {
    const buf = new RingBuffer<{ x: number }>(3);
    buf.push({ x: 1 });
    buf.push({ x: 2 });
    expect(buf.at(0)?.x).toBe(1);
    expect(buf.at(1)?.x).toBe(2);
  });
});