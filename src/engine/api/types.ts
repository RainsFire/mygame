import type { PhysicsConfig, PhysicsWorldConfig, ConstraintConfig, BuoyancyZoneConfig, ForceZoneConfig, ExplosionConfig } from '../physics/types.js';
import type { CameraConfig } from '../camera/types.js';
import type { LightingConfig, PostProcessConfig, SpriteConfig } from '../renderer/types.js';

export interface SceneConfig {
  name?: string;
  camera?: CameraConfig;
  lighting?: LightingConfig;
  physics?: PhysicsWorldConfig;
  postProcess?: PostProcessConfig;
  background?: [number, number, number];
}

export interface CharacterControllerConfig {
  maxSpeed?: number;
  acceleration?: number;
  deceleration?: number;
  jumpForce?: number;
  airControl?: number;
  stepHeight?: number;
  slopeLimit?: number;
  groundCheckDistance?: number;
}

export interface CharacterControllerState {
  isGrounded: boolean;
  groundBody: string | null;
  groundNormal: [number, number, number];
  moveDirection: [number, number, number];
  currentSpeed: number;
  isJumping: boolean;
  config: CharacterControllerConfig;
}

// --- Declarative API ---

export interface CreateEntityConfig {
  name?: string;
  tag?: string;
  sprite?: SpriteConfig;
  physics?: PhysicsConfig;
  position?: [number, number, number];
  rotation?: [number, number, number, number];
  scale?: [number, number, number];
  animation?: string;
  character?: CharacterControllerConfig;
}

export interface EngineAPI {
  createScene(config: SceneConfig): void;
  createEntity(config: CreateEntityConfig): string;
  removeEntity(id: string): void;
  addConstraint(config: ConstraintConfig): string;
  addBuoyancyZone(config: BuoyancyZoneConfig): string;
  addForceZone(config: ForceZoneConfig): string;
  applyExplosion(config: ExplosionConfig): void;
  screenshot(): string;
}
