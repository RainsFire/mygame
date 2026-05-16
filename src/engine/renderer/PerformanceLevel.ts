import { PerformanceLevel } from './types.js';

export interface PerformanceThresholds {
  maxBodies: number;
  shadowEnabled: boolean;
  shadowMapSize: number;
  bloomEnabled: boolean;
  dofEnabled: boolean;
  dprCap: number;
}

const THRESHOLDS: Record<PerformanceLevel, PerformanceThresholds> = {
  [PerformanceLevel.LOW]: {
    maxBodies: 30,
    shadowEnabled: false,
    shadowMapSize: 0,
    bloomEnabled: false,
    dofEnabled: false,
    dprCap: 1.0,
  },
  [PerformanceLevel.MEDIUM]: {
    maxBodies: 80,
    shadowEnabled: true,
    shadowMapSize: 512,
    bloomEnabled: true,
    dofEnabled: false,
    dprCap: 1.5,
  },
  [PerformanceLevel.HIGH]: {
    maxBodies: 150,
    shadowEnabled: true,
    shadowMapSize: 1024,
    bloomEnabled: true,
    dofEnabled: true,
    dprCap: 2.0,
  },
  [PerformanceLevel.ULTRA]: {
    maxBodies: 200,
    shadowEnabled: true,
    shadowMapSize: 2048,
    bloomEnabled: true,
    dofEnabled: true,
    dprCap: 2.0,
  },
};

export class PerformanceLevelDetector {
  private gpuScore: number;
  private memoryMB: number;
  private override: PerformanceLevel | null = null;

  constructor(params: { gpuScore: number; memoryMB: number }) {
    this.gpuScore = params.gpuScore;
    this.memoryMB = params.memoryMB;
  }

  detect(): PerformanceLevel {
    if (this.override !== null) return this.override;

    if (this.gpuScore <= 2 || this.memoryMB <= 512) return PerformanceLevel.LOW;
    if (this.gpuScore <= 4 || this.memoryMB <= 2048) return PerformanceLevel.MEDIUM;
    if (this.gpuScore <= 6) return PerformanceLevel.HIGH;
    return PerformanceLevel.ULTRA;
  }

  getThresholds(level: PerformanceLevel): PerformanceThresholds {
    return THRESHOLDS[level];
  }

  setOverride(level: PerformanceLevel): void {
    this.override = level;
  }

  clearOverride(): void {
    this.override = null;
  }
}