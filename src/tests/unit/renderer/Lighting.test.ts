import { describe, it, expect, beforeEach } from 'vitest';
import { LightingSystem } from '../../../engine/renderer/Lighting.js';
import { PerformanceLevel } from '../../../engine/renderer/types.js';

describe('LightingSystem', () => {
  let lighting: LightingSystem;

  beforeEach(() => {
    lighting = new LightingSystem();
  });

  it('构造 — 默认无灯光', () => {
    expect(lighting.directionalCount).toBe(0);
    expect(lighting.pointCount).toBe(0);
  });

  it('addDirectionalLight — 添加方向光', () => {
    lighting.addDirectionalLight({
      direction: [-1, -1, -1],
      intensity: 1.0,
      color: [1, 1, 1],
      castShadow: true,
    });
    expect(lighting.directionalCount).toBe(1);
  });

  it('addDirectionalLight — 默认值', () => {
    const id = lighting.addDirectionalLight({});
    expect(id).toBeDefined();
    const light = lighting.getDirectionalLight(id);
    expect(light!.intensity).toBe(1.0);
    expect(light!.castShadow).toBe(false);
  });

  it('addPointLight — 添加点光源', () => {
    lighting.addPointLight({
      position: [5, 5, 5],
      intensity: 2.0,
      distance: 15,
    });
    expect(lighting.pointCount).toBe(1);
  });

  it('setAmbient — 设置环境光', () => {
    lighting.setAmbient({ intensity: 0.5 });
    expect(lighting.ambientIntensity).toBe(0.5);
  });

  it('setAmbient — 默认值', () => {
    lighting.setAmbient({});
    expect(lighting.ambientIntensity).toBe(0.3);
  });

  it('removeDirectionalLight — 移除方向光', () => {
    const id = lighting.addDirectionalLight({});
    lighting.removeDirectionalLight(id);
    expect(lighting.directionalCount).toBe(0);
  });

  it('removePointLight — 移除点光源', () => {
    const id = lighting.addPointLight({ position: [0, 0, 0] });
    lighting.removePointLight(id);
    expect(lighting.pointCount).toBe(0);
  });

  it('shadowStrategy — 性能分级', () => {
    lighting.setPerformanceLevel(PerformanceLevel.LOW);
    expect(lighting.shadowEnabled).toBe(false);
    lighting.setPerformanceLevel(PerformanceLevel.HIGH);
    expect(lighting.shadowEnabled).toBe(true);
  });

  it('shadowMapSize — 随性能分级变化', () => {
    lighting.setPerformanceLevel(PerformanceLevel.LOW);
    expect(lighting.shadowMapSize).toBe(0);
    lighting.setPerformanceLevel(PerformanceLevel.MEDIUM);
    expect(lighting.shadowMapSize).toBe(512);
    lighting.setPerformanceLevel(PerformanceLevel.HIGH);
    expect(lighting.shadowMapSize).toBe(1024);
    lighting.setPerformanceLevel(PerformanceLevel.ULTRA);
    expect(lighting.shadowMapSize).toBe(2048);
  });

  it('clear — 清空所有灯光', () => {
    lighting.addDirectionalLight({ castShadow: true });
    lighting.addPointLight({ position: [0, 0, 0] });
    lighting.clear();
    expect(lighting.directionalCount).toBe(0);
    expect(lighting.pointCount).toBe(0);
  });

  it('getDirectionalLight — 不存在返回 undefined', () => {
    expect(lighting.getDirectionalLight('nonexistent')).toBeUndefined();
  });

  it('updateDirectionalLight — 更新属性', () => {
    const id = lighting.addDirectionalLight({ intensity: 1.0 });
    lighting.updateDirectionalLight(id, { intensity: 0.5 });
    expect(lighting.getDirectionalLight(id)!.intensity).toBe(0.5);
  });
});