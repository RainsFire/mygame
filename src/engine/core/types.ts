// --- Error Codes ---

export const EngineErrorCode = {
  WEBGL_INIT_FAILED: 'ERR-001',
  WEBGL_CONTEXT_LOST: 'ERR-002',
  SCENE_NOT_FOUND: 'ERR-003',
  ENTITY_DESTROYED: 'ERR-004',
  TEXTURE_LOAD_FAILED: 'ERR-005',
  AUDIO_INIT_FAILED: 'ERR-006',
  PHYSICS_BODY_LIMIT: 'ERR-007',
  PHYSICS_CONSTRAINT_INVALID: 'ERR-008',
  API_INVALID_PARAMS: 'ERR-009',
  RESOURCE_NOT_FOUND: 'ERR-010',
  MEMORY_WARNING: 'ERR-011',
  ANIMATION_NOT_FOUND: 'ERR-012',
  PERFORMANCE_DEGRADED: 'ERR-013',
  SHADER_COMPILE_FAILED: 'ERR-014',
  CAPACITOR_UNAVAILABLE: 'ERR-015',
  LOG_WRITE_FAILED: 'ERR-016',
  SCREENSHOT_FAILED: 'ERR-017',
} as const;

export type EngineErrorCode = (typeof EngineErrorCode)[keyof typeof EngineErrorCode];

// --- Log ---

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
  FATAL = 4,
}

export interface LogEntry {
  timestamp: number;
  level: LogLevel;
  module: string;
  message: string;
  context?: Record<string, unknown>;
  stack?: string;
  frameNumber?: number;
}

// --- Core Enums ---

export enum EntityState {
  CREATING = 'creating',
  ACTIVE = 'active',
  DESTROYING = 'destroying',
  DESTROYED = 'destroyed',
}

export enum SceneState {
  LOADING = 'loading',
  ENTERING = 'entering',
  RUNNING = 'running',
  EXITING = 'exiting',
  DESTROYED = 'destroyed',
}
