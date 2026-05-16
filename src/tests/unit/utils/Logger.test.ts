import { describe, it, expect, beforeEach } from 'vitest';
import { Logger, LogLevel } from '../../../engine/utils/Logger.js';

describe('Logger', () => {
  let logger: Logger;

  beforeEach(() => {
    logger = new Logger(LogLevel.DEBUG);
  });

  // --- 级别过滤 ---

  it('默认级别 INFO 忽略 DEBUG', () => {
    const infoLogger = new Logger(LogLevel.INFO);
    infoLogger.debug('test', 'debug msg');
    expect(infoLogger.getRecent(10)).toHaveLength(0);
  });

  it('DEBUG 级别记录所有', () => {
    logger.debug('mod', 'd');
    logger.info('mod', 'i');
    logger.warn('mod', 'w');
    logger.error('mod', 'e');
    logger.fatal('mod', 'f');
    expect(logger.getRecent(10)).toHaveLength(5);
  });

  it('WARN 级别忽略 DEBUG 和 INFO', () => {
    const warnLogger = new Logger(LogLevel.WARN);
    warnLogger.debug('m', 'd');
    warnLogger.info('m', 'i');
    warnLogger.warn('m', 'w');
    warnLogger.error('m', 'e');
    expect(warnLogger.getRecent(10)).toHaveLength(2);
  });

  // --- 缓冲区 ---

  it('getRecent — 返回最近 N 条', () => {
    for (let i = 0; i < 5; i++) logger.info('mod', `msg${i}`);
    const recent = logger.getRecent(3);
    expect(recent).toHaveLength(3);
    expect(recent[0].message).toBe('msg2');
    expect(recent[2].message).toBe('msg4');
  });

  it('getRecent — 请求超过缓冲大小时返回全部', () => {
    logger.info('mod', 'a');
    logger.info('mod', 'b');
    expect(logger.getRecent(100)).toHaveLength(2);
  });

  // --- 查询 ---

  it('filterByModule — 按模块过滤', () => {
    logger.info('physics', 'p1');
    logger.info('renderer', 'r1');
    logger.info('physics', 'p2');
    const physics = logger.filterByModule('physics');
    expect(physics).toHaveLength(2);
  });

  it('filterByLevel — 按级别过滤', () => {
    logger.info('m', 'i');
    logger.warn('m', 'w');
    logger.error('m', 'e');
    const errors = logger.filterByLevel(LogLevel.ERROR);
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toBe('e');
  });

  it('filterByTimeRange — 按时间范围过滤', () => {
    const start = Date.now();
    logger.info('m', 'in range');
    const end = Date.now() + 1;
    const filtered = logger.filterByTimeRange(start, end);
    expect(filtered).toHaveLength(1);
  });

  // --- 导出 ---

  it('export — 返回 JSON 字符串', () => {
    logger.info('mod', 'hello', { key: 'val' });
    const json = logger.export();
    const parsed = JSON.parse(json);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].message).toBe('hello');
    expect(parsed[0].context).toEqual({ key: 'val' });
  });

  // --- 清空 ---

  it('clear — 清空缓冲区', () => {
    logger.info('m', 'msg');
    logger.clear();
    expect(logger.getRecent(10)).toHaveLength(0);
  });

  // --- context ---

  it('携带 context 元数据', () => {
    logger.error('physics', 'body exploded', { entityId: 42 });
    const entries = logger.getRecent(1);
    expect(entries[0].context).toEqual({ entityId: 42 });
  });

  // --- frameNumber ---

  it('设置 frameNumber', () => {
    logger.setFrameNumber(100);
    logger.info('m', 'msg');
    const entry = logger.getRecent(1)[0];
    expect(entry.frameNumber).toBe(100);
  });
});