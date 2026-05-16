// --- Core ---
export type { EngineErrorCode } from './core/types.js';
export { EngineErrorCode as EngineErrorCodes } from './core/types.js';
export { LogLevel, EntityState, SceneState } from './core/types.js';
export type { LogEntry } from './core/types.js';
export type { Transform3D, EntityInterface, ComponentInterface, SceneInterface, GameLoopInterface, EngineErrorInterface } from './core/interfaces.js';

// --- Math ---
export type { Vector3, Vector3ReadOnly } from './math/types.js';

// --- Physics ---
export { PhysicsBodyType, PhysicsShapeType, PhysicsBodyState, ConstraintType, CollisionEventType } from './physics/types.js';
export type { ShapeConfig, PhysicsConfig, PhysicsWorldConfig, ConstraintConfig, BuoyancyZoneConfig, ForceZoneConfig, ExplosionConfig, RigidBodyState, ConstraintState, BuoyancyZoneState, ForceZoneState, PhysicsWorldState, ContactInfo, CollisionEvent, ConstraintBrokenEvent } from './physics/types.js';

// --- Renderer ---
export { PerformanceLevel, LightType } from './renderer/types.js';
export type { DirectionalLightConfig, PointLightConfig, AmbientLightConfig, LightingConfig, BloomConfig, DOFConfig, ColorGradeConfig, VignetteConfig, PostProcessConfig, SpriteConfig, ParticleEmitterConfig } from './renderer/types.js';

// --- Camera ---
export { CameraMode } from './camera/types.js';
export type { CameraConfig, CameraState } from './camera/types.js';

// --- Animation ---
export { AnimationLoopMode, TweenEaseType } from './animation/types.js';
export type { AnimationFrame, TweenConfig, AnimationState } from './animation/types.js';

// --- Audio ---
export { AudioState } from './audio/types.js';
export type { AudioChannelState } from './audio/types.js';

// --- Input ---
export type { KeyEvent, TouchPoint, TouchEvent, JoystickEvent } from './input/types.js';

// --- Resources ---
export { ResourceLoadState } from './resources/types.js';
export type { ResourceState, ResourceLoadEvent } from './resources/types.js';

// --- API ---
export type { SceneConfig, CharacterControllerConfig, CharacterControllerState, CreateEntityConfig, EngineAPI } from './api/types.js';

// --- Debug ---
export type { DebugState, PerformanceAlertEvent, CrashReportData, DebugAPI } from './debug/types.js';
