import { describe, it, expect, beforeEach } from 'vitest';
import { CrashReporter } from '../../../engine/debug/CrashReporter.js';

describe('CrashReporter', () => {
  let reporter: CrashReporter;

  beforeEach(() => {
    reporter = new CrashReporter({ maxReports: 10 });
  });

  it('初始状态 — 无崩溃报告', () => {
    expect(reporter.reportCount).toBe(0);
    expect(reporter.getLastCrash()).toBeNull();
  });

  it('capture — 捕获错误', () => {
    const err = new Error('test crash');
    reporter.capture(err);
    expect(reporter.reportCount).toBe(1);
  });

  it('capture — 报告内容', () => {
    const err = new Error('test crash');
    reporter.capture(err);
    const report = reporter.getLastCrash();
    expect(report).not.toBeNull();
    expect(report!.error.message).toBe('test crash');
    expect(report!.error.stack).toBeDefined();
    expect(report!.timestamp).toBeGreaterThan(0);
    expect(report!.id).toBeDefined();
  });

  it('capture — 带上下文', () => {
    reporter.capture(new Error('crash'), { scene: 'level1', frame: 123 });
    const report = reporter.getLastCrash();
    expect(report!.context).toEqual({ scene: 'level1', frame: 123 });
  });

  it('getLastCrash — 最近一次', () => {
    reporter.capture(new Error('first'));
    reporter.capture(new Error('second'));
    const last = reporter.getLastCrash();
    expect(last!.error.message).toBe('second');
  });

  it('getReports — 返回所有报告', () => {
    reporter.capture(new Error('a'));
    reporter.capture(new Error('b'));
    reporter.capture(new Error('c'));
    expect(reporter.getReports().length).toBe(3);
  });

  it('报告上限 — LRU 淘汰', () => {
    const small = new CrashReporter({ maxReports: 3 });
    small.capture(new Error('1'));
    small.capture(new Error('2'));
    small.capture(new Error('3'));
    small.capture(new Error('4'));
    expect(small.reportCount).toBe(3);
    expect(small.getReports()[0].error.message).toBe('2');
  });

  it('clear — 清空报告', () => {
    reporter.capture(new Error('a'));
    reporter.capture(new Error('b'));
    reporter.clear();
    expect(reporter.reportCount).toBe(0);
  });

  it('capture — 结构化错误码', () => {
    reporter.capture({ code: 'ERR-001', message: 'WebGL init failed', stack: '' });
    const report = reporter.getLastCrash();
    expect(report!.error.code).toBe('ERR-001');
  });

  it('getReport — 按 ID 查询', () => {
    reporter.capture(new Error('find me'));
    const id = reporter.getLastCrash()!.id;
    const found = reporter.getReport(id);
    expect(found).not.toBeNull();
    expect(found!.error.message).toBe('find me');
    expect(reporter.getReport('nonexistent')).toBeNull();
  });
});

export {};
