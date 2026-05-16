export enum PerformanceLevel {
  LOW = 0,
  MEDIUM = 1,
  HIGH = 2,
  ULTRA = 3,
}

export enum LightType {
  DIRECTIONAL = 'directional',
  POINT = 'point',
  AMBIENT = 'ambient',
}

// --- Config ---

export interface DirectionalLightConfig {
  direction?: [number, number, number];
  intensity?: number;
  color?: [number, number, number];
  castShadow?: boolean;
}

export interface PointLightConfig {
  position: [number, number, number];
  intensity?: number;
  color?: [number, number, number];
  distance?: number;
  decay?: number;
}

export interface AmbientLightConfig {
  intensity?: number;
}

export interface LightingConfig {
  directional?: DirectionalLightConfig;
  point?: PointLightConfig[];
  ambient?: AmbientLightConfig;
}

export interface BloomConfig {
  threshold?: number;
  intensity?: number;
  radius?: number;
}

export interface DOFConfig {
  focusDistance?: number;
  focusRange?: number;
  bokehScale?: number;
}

export interface ColorGradeConfig {
  contrast?: number;
  saturation?: number;
  brightness?: number;
  tint?: [number, number, number];
}

export interface VignetteConfig {
  intensity?: number;
  offset?: number;
}

export interface PostProcessConfig {
  enabled?: boolean;
  bloom?: BloomConfig;
  dof?: DOFConfig;
  colorGrade?: ColorGradeConfig;
  vignette?: VignetteConfig;
}

export interface SpriteConfig {
  texture?: string;
  normalMap?: string;
  position?: [number, number, number];
  rotation?: [number, number, number, number];
  scale?: [number, number, number];
  size?: [number, number];
  billboard?: boolean;
  receiveLight?: boolean;
  castShadow?: boolean;
  opacity?: number;
  visible?: boolean;
  animation?: string;
}

export interface ParticleEmitterConfig {
  texture: string;
  emissionRate?: number;
  maxParticles?: number;
  lifetime?: number;
  lifetimeVariance?: number;
  speed?: number;
  speedVariance?: number;
  direction?: [number, number, number];
  spread?: number;
  gravity?: [number, number, number];
  startColor?: [number, number, number, number];
  endColor?: [number, number, number, number];
  startSize?: number;
  endSize?: number;
}
