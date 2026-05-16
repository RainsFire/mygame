import { describe, it, expect } from 'vitest';
import { Terrain } from '../../../engine/renderer/Terrain.js';

describe('Terrain', () => {
  it('创建 — 基本属性', () => {
    const terrain = new Terrain({ width: 100, depth: 100, segments: 10 });
    expect(terrain.width).toBe(100);
    expect(terrain.depth).toBe(100);
    expect(terrain.segments).toBe(10);
  });

  it('默认配置', () => {
    const terrain = new Terrain();
    expect(terrain.width).toBe(50);
    expect(terrain.depth).toBe(50);
    expect(terrain.segments).toBe(16);
  });

  it('getHeightAt — 平坦地形高度为 0', () => {
    const terrain = new Terrain({ width: 50, depth: 50, segments: 8 });
    expect(terrain.getHeightAt(0, 0)).toBe(0);
    expect(terrain.getHeightAt(10, 10)).toBe(0);
  });

  it('setHeightMap — 设置高度数据', () => {
    const terrain = new Terrain({ width: 10, depth: 10, segments: 4 });
    const heights = new Float32Array(25); // (4+1)^2
    heights[0] = 7; // top-left vertex
    terrain.setHeightMap(heights);
    expect(terrain.getHeightAtVertex(0, 0)).toBe(7);
  });

  it('setHeight — 设置单个顶点高度', () => {
    const terrain = new Terrain({ width: 10, depth: 10, segments: 4 });
    terrain.setHeight(2, 2, 3.5);
    expect(terrain.getHeightAtVertex(2, 2)).toBe(3.5);
  });

  it('getHeightAt — 边界外返回 0', () => {
    const terrain = new Terrain({ width: 10, depth: 10, segments: 4 });
    expect(terrain.getHeightAt(100, 100)).toBe(0);
    expect(terrain.getHeightAt(-100, -100)).toBe(0);
  });

  it('vertexCount — (segments+1)^2', () => {
    const terrain = new Terrain({ width: 20, depth: 20, segments: 8 });
    expect(terrain.vertexCount).toBe(81); // 9*9
  });

  it('getHeightMap — 返回高度数据副本', () => {
    const terrain = new Terrain({ width: 10, depth: 10, segments: 4 });
    terrain.setHeight(0, 0, 2);
    const hmap = terrain.getHeightMap();
    expect(hmap[0]).toBe(2);
    hmap[0] = 99;
    expect(terrain.getHeightAtVertex(0, 0)).toBe(2); // 副本修改不影响原数据
  });

  it('getHeightAt — 双线性插值', () => {
    const terrain = new Terrain({ width: 10, depth: 10, segments: 1 });
    terrain.setHeight(0, 0, 0);
    terrain.setHeight(1, 0, 0);
    terrain.setHeight(0, 1, 0);
    terrain.setHeight(1, 1, 4);
    // Center of the quad should interpolate
    const h = terrain.getHeightAt(5, 5);
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThanOrEqual(4);
  });

  it('clear — 重置高度', () => {
    const terrain = new Terrain({ width: 10, depth: 10, segments: 4 });
    terrain.setHeight(2, 2, 10);
    terrain.clear();
    expect(terrain.getHeightAtVertex(2, 2)).toBe(0);
  });

  it('getWidth / getDepth', () => {
    const terrain = new Terrain({ width: 30, depth: 40, segments: 8 });
    expect(terrain.width).toBe(30);
    expect(terrain.depth).toBe(40);
  });

  it('resize — 改变地形大小', () => {
    const terrain = new Terrain({ width: 20, depth: 20, segments: 4 });
    terrain.resize(50, 50);
    expect(terrain.width).toBe(50);
    expect(terrain.depth).toBe(50);
    expect(terrain.vertexCount).toBe(25); // stays (4+1)^2
  });
});

export {};
