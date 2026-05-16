import { describe, it, expect } from 'vitest';
import { BillboardSprite } from '../../../engine/renderer/BillboardSprite.js';

describe('BillboardSprite', () => {
  it('构造 — 默认值', () => {
    const sprite = new BillboardSprite('hero');
    expect(sprite.name).toBe('hero');
    expect(sprite.visible).toBe(true);
    expect(sprite.opacity).toBe(1);
    expect(sprite.billboard).toBe(true);
    expect(sprite.castShadow).toBe(false);
    expect(sprite.receiveLight).toBe(false);
  });

  it('setSize — 设置尺寸', () => {
    const sprite = new BillboardSprite('hero');
    sprite.setSize(32, 64);
    expect(sprite.width).toBe(32);
    expect(sprite.height).toBe(64);
  });

  it('setOpacity — 设置透明度', () => {
    const sprite = new BillboardSprite('hero');
    sprite.setOpacity(0.5);
    expect(sprite.opacity).toBe(0.5);
  });

  it('setTexture — 设置纹理路径', () => {
    const sprite = new BillboardSprite('hero');
    sprite.setTexture('hero.png');
    expect(sprite.texture).toBe('hero.png');
  });

  it('setNormalMap — 设置法线贴图', () => {
    const sprite = new BillboardSprite('hero');
    sprite.setNormalMap('hero_normal.png');
    expect(sprite.normalMap).toBe('hero_normal.png');
  });

  it('setVisible — 设置可见性', () => {
    const sprite = new BillboardSprite('hero');
    sprite.setVisible(false);
    expect(sprite.visible).toBe(false);
  });

  it('setAnimation — 设置动画名', () => {
    const sprite = new BillboardSprite('hero');
    sprite.setAnimation('walk');
    expect(sprite.animation).toBe('walk');
  });

  it('占位纹理 — 数据正确', () => {
    // 在 Node 环境无法创建 canvas，验证静态方法存在和参数
    expect(typeof BillboardSprite.createPlaceholderTexture).toBe('function');
    // 占位纹理规格：32x32 品红棋盘格
    expect(BillboardSprite.PLACEHOLDER_SIZE).toBe(32);
  });
});