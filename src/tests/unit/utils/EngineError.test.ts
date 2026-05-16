import { describe, it, expect } from 'vitest';
import { EngineError } from '../../../engine/utils/EngineError.js';
import { EngineErrorCode } from '../../../engine/core/types.js';

describe('EngineError', () => {
  it('携带错误码和消息', () => {
    const err = new EngineError(EngineErrorCode.WEBGL_INIT_FAILED, 'WebGL init failed');
    expect(err.code).toBe(EngineErrorCode.WEBGL_INIT_FAILED);
    expect(err.message).toBe('WebGL init failed');
    expect(err).toBeInstanceOf(Error);
  });

  it('携带 context', () => {
    const err = new EngineError(EngineErrorCode.ENTITY_DESTROYED, 'Entity gone', {
      entityId: 42,
    });
    expect(err.context).toEqual({ entityId: 42 });
  });

  it('携带恢复建议', () => {
    const err = new EngineError(EngineErrorCode.TEXTURE_LOAD_FAILED, 'Bad texture', undefined, '检查纹理路径');
    expect(err.recoveryHint).toBe('检查纹理路径');
  });

  it('所有 17 个错误码可用', () => {
    const codes = Object.values(EngineErrorCode);
    expect(codes).toHaveLength(17);
  });

  it('fromCode — 从错误码创建', () => {
    const err = EngineError.fromCode(EngineErrorCode.SCENE_NOT_FOUND, 'menu', { name: 'menu' });
    expect(err.code).toBe(EngineErrorCode.SCENE_NOT_FOUND);
    expect(err.context).toEqual({ name: 'menu' });
  });

  it('可被 try-catch 捕获', () => {
    expect(() => {
      throw new EngineError(EngineErrorCode.MEMORY_WARNING, 'OOM');
    }).toThrow(EngineError);
  });
});