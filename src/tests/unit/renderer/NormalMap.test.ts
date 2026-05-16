import { describe, it, expect } from 'vitest';
import { NormalMapGenerator } from '../../../engine/renderer/NormalMap.js';

describe('NormalMapGenerator', () => {
  it('generate — 从高度图数据生成法线', () => {
    // 4x4 简单高度图
    const heightData = new Float32Array([
      0, 0, 0, 0,
      0, 1, 1, 0,
      0, 1, 1, 0,
      0, 0, 0, 0,
    ]);
    const normals = NormalMapGenerator.fromHeightMap(heightData, 4, 4, 1.0);
    expect(normals).toBeDefined();
    expect(normals.length).toBe(4 * 4 * 3); // RGB per pixel
  });

  it('generate — 平坦表面法线朝上', () => {
    const heightData = new Float32Array(4 * 4).fill(0);
    const normals = NormalMapGenerator.fromHeightMap(heightData, 4, 4, 1.0);
    // 平坦表面，法线应为 [0, 0, 1]（朝上/朝观察者）
    // 中心像素
    const cx = 5 * 3;
    expect(normals[cx]).toBeCloseTo(0, 1);     // x ≈ 0
    expect(normals[cx + 1]).toBeCloseTo(0, 1); // y ≈ 0
    expect(normals[cx + 2]).toBeCloseTo(1, 1); // z ≈ 1
  });

  it('generate — strength 参数影响法线强度', () => {
    const heightData = new Float32Array([
      0, 0, 0, 0,
      0, 1, 1, 0,
      0, 1, 1, 0,
      0, 0, 0, 0,
    ]);
    const weak = NormalMapGenerator.fromHeightMap(heightData, 4, 4, 0.5);
    const strong = NormalMapGenerator.fromHeightMap(heightData, 4, 4, 5.0);
    // 强度越大，法线偏移越大（平坦分量 z 更小）
    expect(strong[5 * 3 + 2]).toBeLessThan(weak[5 * 3 + 2]);
  });

  it('sobelX — 水平梯度检测', () => {
    const data = new Float32Array([
      0, 0, 0,
      0, 0, 0,
      0, 0, 0,
    ]);
    const result = NormalMapGenerator.sobelX(data, 3, 3, 1, 1);
    expect(result).toBeCloseTo(0, 5); // 平坦 → 梯度 0
  });

  it('边界处理 — 超出范围视为 0', () => {
    const heightData = new Float32Array([1]);
    const normals = NormalMapGenerator.fromHeightMap(heightData, 1, 1, 1.0);
    expect(normals).toBeDefined();
    expect(normals.length).toBe(3);
  });
});