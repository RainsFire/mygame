import type { DirectionalLightConfig, PointLightConfig, AmbientLightConfig } from './types.js';
import { PerformanceLevel } from './types.js';

export interface DirectionalLightState {
  id: string;
  direction: [number, number, number];
  intensity: number;
  color: [number, number, number];
  castShadow: boolean;
}

export interface PointLightState {
  id: string;
  position: [number, number, number];
  intensity: number;
  color: [number, number, number];
  distance: number;
  decay: number;
}

let nextLightId = 1;

export class LightingSystem {
  private directionalLights = new Map<string, DirectionalLightState>();
  private pointLights = new Map<string, PointLightState>();
  private _ambientIntensity = 0.3;
  private perfLevel = PerformanceLevel.HIGH;

  get directionalCount() { return this.directionalLights.size; }
  get pointCount() { return this.pointLights.size; }
  get ambientIntensity() { return this._ambientIntensity; }

  get shadowEnabled(): boolean {
    return this.perfLevel >= PerformanceLevel.MEDIUM;
  }

  get shadowMapSize(): number {
    switch (this.perfLevel) {
      case PerformanceLevel.LOW: return 0;
      case PerformanceLevel.MEDIUM: return 512;
      case PerformanceLevel.HIGH: return 1024;
      case PerformanceLevel.ULTRA: return 2048;
    }
  }

  addDirectionalLight(config: DirectionalLightConfig = {}): string {
    const id = `dl_${nextLightId++}`;
    this.directionalLights.set(id, {
      id,
      direction: config.direction ?? [-1, -1, -1],
      intensity: config.intensity ?? 1.0,
      color: config.color ?? [1, 1, 1],
      castShadow: config.castShadow ?? false,
    });
    return id;
  }

  updateDirectionalLight(id: string, config: Partial<DirectionalLightConfig>): void {
    const light = this.directionalLights.get(id);
    if (!light) return;
    if (config.direction !== undefined) light.direction = config.direction;
    if (config.intensity !== undefined) light.intensity = config.intensity;
    if (config.color !== undefined) light.color = config.color;
    if (config.castShadow !== undefined) light.castShadow = config.castShadow;
  }

  getDirectionalLight(id: string): DirectionalLightState | undefined {
    return this.directionalLights.get(id);
  }

  removeDirectionalLight(id: string): void {
    this.directionalLights.delete(id);
  }

  addPointLight(config: PointLightConfig): string {
    const id = `pl_${nextLightId++}`;
    this.pointLights.set(id, {
      id,
      position: config.position,
      intensity: config.intensity ?? 1.0,
      color: config.color ?? [1, 1, 1],
      distance: config.distance ?? 10,
      decay: config.decay ?? 2,
    });
    return id;
  }

  removePointLight(id: string): void {
    this.pointLights.delete(id);
  }

  setAmbient(config: AmbientLightConfig = {}): void {
    this._ambientIntensity = config.intensity ?? 0.3;
  }

  setPerformanceLevel(level: PerformanceLevel): void {
    this.perfLevel = level;
  }

  clear(): void {
    this.directionalLights.clear();
    this.pointLights.clear();
  }
}