import type { EngineErrorCode } from '../core/types.js';

const RECOVERY_HINTS: Partial<Record<EngineErrorCode, string>> = {
  'ERR-001': '检查浏览器 WebGL 支持',
  'ERR-002': '等待上下文恢复或重载页面',
  'ERR-003': '检查场景名称是否正确',
  'ERR-004': '检查实体是否已被销毁',
  'ERR-005': '检查纹理文件路径和网络',
  'ERR-006': '检查浏览器音频策略',
  'ERR-007': '减少场景中物理体数量',
  'ERR-008': '检查约束参数范围',
  'ERR-009': '检查 API 参数类型和范围',
  'ERR-010': '检查资源名称是否已注册',
  'ERR-011': '释放未使用的资源',
  'ERR-012': '检查动画名称是否已注册',
  'ERR-013': '降低画质或减少物理体',
  'ERR-014': '检查后处理 Shader 代码',
  'ERR-015': '仅在 Android 环境使用 Capacitor',
  'ERR-016': '静默跳过',
  'ERR-017': '检查 Canvas 是否被污染',
};

export class EngineError extends Error {
  readonly code: EngineErrorCode;
  readonly context?: Record<string, unknown>;
  readonly recoveryHint?: string;

  constructor(
    code: EngineErrorCode,
    message: string,
    context?: Record<string, unknown>,
    recoveryHint?: string,
  ) {
    super(message);
    this.name = 'EngineError';
    this.code = code;
    this.context = context;
    this.recoveryHint = recoveryHint ?? RECOVERY_HINTS[code];
  }

  static fromCode(code: EngineErrorCode, detail?: string, context?: Record<string, unknown>): EngineError {
    return new EngineError(code, detail ?? code, context);
  }
}