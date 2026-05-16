import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EventEmitter } from '../../../engine/utils/EventEmitter.js';

describe('EventEmitter', () => {
  let emitter: EventEmitter<'a' | 'b'>;

  beforeEach(() => {
    emitter = new EventEmitter();
  });

  it('on — 注册监听器', () => {
    const cb = vi.fn();
    emitter.on('a', cb);
    emitter.emit('a');
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('on — 多个监听器', () => {
    const cb1 = vi.fn();
    const cb2 = vi.fn();
    emitter.on('a', cb1);
    emitter.on('a', cb2);
    emitter.emit('a');
    expect(cb1).toHaveBeenCalledTimes(1);
    expect(cb2).toHaveBeenCalledTimes(1);
  });

  it('emit — 传递参数', () => {
    const cb = vi.fn();
    emitter.on('a', cb);
    emitter.emit('a', 1, 2, 3);
    expect(cb).toHaveBeenCalledWith(1, 2, 3);
  });

  it('off — 移除监听器', () => {
    const cb = vi.fn();
    emitter.on('a', cb);
    emitter.off('a', cb);
    emitter.emit('a');
    expect(cb).not.toHaveBeenCalled();
  });

  it('off — 移除不存在的监听器不报错', () => {
    expect(() => emitter.off('a', () => {})).not.toThrow();
  });

  it('once — 单次监听', () => {
    const cb = vi.fn();
    emitter.once('a', cb);
    emitter.emit('a');
    emitter.emit('a');
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('emit — 无监听器时不报错', () => {
    expect(() => emitter.emit('a')).not.toThrow();
  });

  it('监听器抛错不影响其他监听器', () => {
    const cb1 = vi.fn(() => { throw new Error('err'); });
    const cb2 = vi.fn();
    emitter.on('a', cb1);
    emitter.on('a', cb2);
    emitter.emit('a');
    expect(cb2).toHaveBeenCalled();
  });

  it('listenerCount — 统计监听器数量', () => {
    emitter.on('a', () => {});
    emitter.on('a', () => {});
    expect(emitter.listenerCount('a')).toBe(2);
    expect(emitter.listenerCount('b')).toBe(0);
  });

  it('removeAllListeners — 清除指定事件', () => {
    const cb = vi.fn();
    emitter.on('a', cb);
    emitter.removeAllListeners('a');
    expect(emitter.listenerCount('a')).toBe(0);
  });

  it('removeAllListeners — 清除所有事件', () => {
    emitter.on('a', () => {});
    emitter.on('b', () => {});
    emitter.removeAllListeners();
    expect(emitter.listenerCount('a')).toBe(0);
    expect(emitter.listenerCount('b')).toBe(0);
  });
});