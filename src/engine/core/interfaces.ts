import type { EntityState, SceneState } from './types.js';

export interface Transform3D {
  position: [number, number, number];
  rotation: [number, number, number, number]; // quaternion
  scale: [number, number, number];
}

export interface EntityInterface {
  readonly id: number;
  readonly name: string;
  tag: string;
  active: boolean;
  state: EntityState;
  transform: Transform3D;
}

export interface ComponentInterface {
  readonly entity: EntityInterface | null;
  enabled: boolean;
  onAdd(): void;
  onRemove(): void;
  onUpdate(dt: number): void;
}

export interface SceneInterface {
  readonly name: string;
  readonly state: SceneState;
  createEntity(name?: string): EntityInterface;
  removeEntity(id: number): void;
  findEntity(name: string): EntityInterface | undefined;
}

export interface GameLoopInterface {
  readonly fps: number;
  readonly running: boolean;
  start(): void;
  stop(): void;
  pause(): void;
  resume(): void;
}

export interface EngineErrorInterface {
  readonly code: string;
  readonly message: string;
  readonly context?: Record<string, unknown>;
  readonly recoveryHint?: string;
}