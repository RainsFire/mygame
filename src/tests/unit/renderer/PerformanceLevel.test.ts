import { describe, it, expect } from 'vitest';
import { PerformanceLevelDetector } from '../../../engine/renderer/PerformanceLevel.js';
import { PerformanceLevel } from '../../../engine/renderer/types.js';

describe('PerformanceLevelDetector', () => {
  it('detect — 低端设备', () => {
    const detector = new PerformanceLevelDetector({ gpuScore: 1, memoryMB: 512 });
    expect(detector.detect()).toBe(PerformanceLevel.LOW);
  });

  it('detect — 中端设备', () => {
    const detector = new PerformanceLevelDetector({ gpuScore: 3, memoryMB: 1024 });
    expect(detector.detect()).toBe(PerformanceLevel.MEDIUM);
  });

  it('detect — 高端设备', () => {
    const detector = new PerformanceLevelDetector({ gpuScore: 5, memoryMB: 4096 });
    expect(detector.detect()).toBe(PerformanceLevel.HIGH);
  });

  it('detect — 超高端设备', () => {
    const detector = new PerformanceLevelDetector({ gpuScore: 8, memoryMB: 8192 });
    expect(detector.detect()).toBe(PerformanceLevel.ULTRA);
  });

  it('getThresholds — 返回当前级别阈值', () => {
    const detector = new PerformanceLevelDetector({ gpuScore: 5, memoryMB: 4096 });
    const level = detector.detect();
    const thresholds = detector.getThresholds(level);
    expect(thresholds.maxBodies).toBeDefined();
    expect(thresholds.shadowEnabled).toBe(true);
    expect(thresholds.bloomEnabled).toBe(true);
  });

  it('getThresholds — LOW 级别无阴影', () => {
    const detector = new PerformanceLevelDetector({ gpuScore: 1, memoryMB: 512 });
    const thresholds = detector.getThresholds(PerformanceLevel.LOW);
    expect(thresholds.shadowEnabled).toBe(false);
    expect(thresholds.bloomEnabled).toBe(false);
    expect(thresholds.maxBodies).toBeLessThan(50);
  });

  it('getThresholds — MEDIUM 级别有阴影', () => {
    const detector = new PerformanceLevelDetector({ gpuScore: 3, memoryMB: 1024 });
    const thresholds = detector.getThresholds(PerformanceLevel.MEDIUM);
    expect(thresholds.shadowEnabled).toBe(true);
    expect(thresholds.bloomEnabled).toBe(true);
  });

  it('getThresholds — 物理体数量分级', () => {
    const low = new PerformanceLevelDetector({ gpuScore: 1, memoryMB: 512 });
    const high = new PerformanceLevelDetector({ gpuScore: 5, memoryMB: 4096 });
    expect(low.getThresholds(PerformanceLevel.LOW).maxBodies).toBeLessThan(
      high.getThresholds(PerformanceLevel.HIGH).maxBodies,
    );
  });

  it('setOverride — 手动覆盖级别', () => {
    const detector = new PerformanceLevelDetector({ gpuScore: 1, memoryMB: 512 });
    detector.setOverride(PerformanceLevel.ULTRA);
    expect(detector.detect()).toBe(PerformanceLevel.ULTRA);
  });

  it('clearOverride — 清除覆盖恢复自动检测', () => {
    const detector = new PerformanceLevelDetector({ gpuScore: 1, memoryMB: 512 });
    detector.setOverride(PerformanceLevel.ULTRA);
    detector.clearOverride();
    expect(detector.detect()).toBe(PerformanceLevel.LOW);
  });

  it('getThresholds — 所有级别都有定义', () => {
    const detector = new PerformanceLevelDetector({ gpuScore: 5, memoryMB: 4096 });
    for (const level of [PerformanceLevel.LOW, PerformanceLevel.MEDIUM, PerformanceLevel.HIGH, PerformanceLevel.ULTRA]) {
      const t = detector.getThresholds(level);
      expect(t.maxBodies).toBeGreaterThan(0);
      expect(typeof t.shadowEnabled).toBe('boolean');
      expect(typeof t.bloomEnabled).toBe('boolean');
    }
  });

  it('getThresholds — ULTRA 全开', () => {
    const detector = new PerformanceLevelDetector({ gpuScore: 8, memoryMB: 8192 });
    const t = detector.getThresholds(PerformanceLevel.ULTRA);
    expect(t.shadowEnabled).toBe(true);
    expect(t.bloomEnabled).toBe(true);
    expect(t.dofEnabled).toBe(true);
    expect(t.maxBodies).toBeGreaterThanOrEqual(200);
  });
});