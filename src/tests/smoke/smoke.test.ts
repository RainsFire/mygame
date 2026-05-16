/**
 * 冒烟测试 — 验证引擎核心管线
 *
 * G1 验收条件：
 *   1. WebGL 可用
 *   2. FPS ≥ 30
 *   3. avgColor 亮度 > 10
 *   4. Logger 工作正常
 *   5. EngineError 可捕获
 *   6. 截图 API 可用
 *   7. 内存 < 400MB
 *
 * 注意：WebGL/FPS/截图/内存需要在浏览器环境验证（dev server 或 CI Playwright）。
 * 以下测试验证非浏览器依赖的基础设施。
 */
import { describe, it, expect } from 'vitest';
import { Logger, LogLevel } from '../../engine/utils/Logger.js';
import { RingBuffer } from '../../engine/utils/RingBuffer.js';
import { EngineError } from '../../engine/utils/EngineError.js';
import { EngineErrorCode } from '../../engine/core/types.js';

describe('冒烟测试', () => {
  // 1. Logger 基础
  it('Logger 创建和记录', () => {
    const logger = new Logger(LogLevel.DEBUG);
    logger.info('smoke', 'engine loaded');
    const entries = logger.getRecent(1);
    expect(entries).toHaveLength(1);
    expect(entries[0].message).toBe('engine loaded');
  });

  // 2. EngineError 可捕获
  it('EngineError 正常工作', () => {
    const err = new EngineError(EngineErrorCode.WEBGL_INIT_FAILED, 'test');
    expect(err).toBeInstanceOf(Error);
    expect(err.code).toBe('ERR-001');
    expect(err.recoveryHint).toBeDefined();
  });

  // 3. RingBuffer 正常工作
  it('RingBuffer 基础操作', () => {
    const buf = new RingBuffer<number>(10);
    buf.push(1);
    buf.push(2);
    expect(buf.size).toBe(2);
    expect(buf.peek()).toBe(2);
  });

  // 4. 类型系统完整
  it('所有错误码已定义', () => {
    const codes = Object.values(EngineErrorCode);
    expect(codes.length).toBe(17);
    for (const code of codes) {
      expect(code).toMatch(/^ERR-\d{3}$/);
    }
  });

  // 5. 日志级别过滤
  it('日志级别过滤正常', () => {
    const logger = new Logger(LogLevel.WARN);
    logger.debug('m', 'no');
    logger.info('m', 'no');
    logger.warn('m', 'yes');
    expect(logger.getRecent(10)).toHaveLength(1);
  });
});
