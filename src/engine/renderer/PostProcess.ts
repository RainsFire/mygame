import type { BloomConfig, DOFConfig, ColorGradeConfig, VignetteConfig } from './types.js';
import { PerformanceLevel } from './types.js';

export class PostProcessManager {
  enabled = false;
  bloomEnabled = false;
  dofEnabled = false;

  bloom: Required<BloomConfig> = {
    threshold: 0.6,
    intensity: 0.8,
    radius: 0.5,
  };

  dof: Required<DOFConfig> = {
    focusDistance: 10,
    focusRange: 5,
    bokehScale: 1.0,
  };

  colorGrade: Required<ColorGradeConfig> = {
    contrast: 1.0,
    saturation: 1.0,
    brightness: 0,
    tint: [1, 1, 1],
  };

  vignette: Required<VignetteConfig> = {
    intensity: 0,
    offset: 0,
  };

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  setBloom(config: BloomConfig = {}): void {
    this.bloom = {
      threshold: config.threshold ?? 0.6,
      intensity: config.intensity ?? 0.8,
      radius: config.radius ?? 0.5,
    };
    this.bloomEnabled = true;
  }

  setDOF(config: DOFConfig = {}): void {
    this.dof = {
      focusDistance: config.focusDistance ?? 10,
      focusRange: config.focusRange ?? 5,
      bokehScale: config.bokehScale ?? 1.0,
    };
    this.dofEnabled = true;
  }

  setColorGrade(config: ColorGradeConfig = {}): void {
    this.colorGrade = {
      contrast: config.contrast ?? 1.0,
      saturation: config.saturation ?? 1.0,
      brightness: config.brightness ?? 0,
      tint: config.tint ?? [1, 1, 1],
    };
  }

  setVignette(config: VignetteConfig = {}): void {
    this.vignette = {
      intensity: config.intensity ?? 0,
      offset: config.offset ?? 0,
    };
  }

  applyPerformanceLevel(level: PerformanceLevel): void {
    switch (level) {
      case PerformanceLevel.LOW:
        this.bloomEnabled = false;
        this.dofEnabled = false;
        break;
      case PerformanceLevel.MEDIUM:
        this.bloomEnabled = true;
        this.dofEnabled = false;
        break;
      case PerformanceLevel.HIGH:
      case PerformanceLevel.ULTRA:
        this.bloomEnabled = true;
        this.dofEnabled = true;
        break;
    }
  }
}