import { describe, it, expect, beforeEach } from 'vitest';
import { PostProcessManager } from '../../../engine/renderer/PostProcess.js';
import { PerformanceLevel } from '../../../engine/renderer/types.js';

describe('PostProcessManager', () => {
  let pp: PostProcessManager;

  beforeEach(() => {
    pp = new PostProcessManager();
  });

  it('构造 — 默认关闭', () => {
    expect(pp.enabled).toBe(false);
  });

  it('setEnabled — 开启', () => {
    pp.setEnabled(true);
    expect(pp.enabled).toBe(true);
  });

  // Bloom
  it('setBloom — 设置泛光参数', () => {
    pp.setBloom({ threshold: 0.5, intensity: 1.2, radius: 0.3 });
    const bloom = pp.bloom;
    expect(bloom.threshold).toBe(0.5);
    expect(bloom.intensity).toBe(1.2);
    expect(bloom.radius).toBe(0.3);
  });

  it('setBloom — 默认值', () => {
    pp.setBloom({});
    expect(pp.bloom.threshold).toBe(0.6);
    expect(pp.bloom.intensity).toBe(0.8);
  });

  // DOF
  it('setDOF — 设置景深参数', () => {
    pp.setDOF({ focusDistance: 15, focusRange: 8, bokehScale: 2 });
    expect(pp.dof.focusDistance).toBe(15);
    expect(pp.dof.focusRange).toBe(8);
  });

  it('setDOF — 默认值', () => {
    pp.setDOF({});
    expect(pp.dof.focusDistance).toBe(10);
    expect(pp.dof.focusRange).toBe(5);
  });

  // ColorGrade
  it('setColorGrade — 设置调色参数', () => {
    pp.setColorGrade({ contrast: 1.2, saturation: 0.8 });
    expect(pp.colorGrade.contrast).toBe(1.2);
    expect(pp.colorGrade.saturation).toBe(0.8);
  });

  // Vignette
  it('setVignette — 设置暗角参数', () => {
    pp.setVignette({ intensity: 0.5, offset: 0.3 });
    expect(pp.vignette.intensity).toBe(0.5);
  });

  // 性能分级
  it('applyPerformanceLevel — LOW 关闭全部', () => {
    pp.setEnabled(true);
    pp.setBloom({ intensity: 1 });
    pp.applyPerformanceLevel(PerformanceLevel.LOW);
    expect(pp.bloomEnabled).toBe(false);
    expect(pp.dofEnabled).toBe(false);
  });

  it('applyPerformanceLevel — MEDIUM 开 Bloom 关 DOF', () => {
    pp.applyPerformanceLevel(PerformanceLevel.MEDIUM);
    expect(pp.bloomEnabled).toBe(true);
    expect(pp.dofEnabled).toBe(false);
  });

  it('applyPerformanceLevel — HIGH 全开', () => {
    pp.applyPerformanceLevel(PerformanceLevel.HIGH);
    expect(pp.bloomEnabled).toBe(true);
    expect(pp.dofEnabled).toBe(true);
  });

  it('applyPerformanceLevel — ULTRA 全开', () => {
    pp.applyPerformanceLevel(PerformanceLevel.ULTRA);
    expect(pp.bloomEnabled).toBe(true);
    expect(pp.dofEnabled).toBe(true);
  });
});