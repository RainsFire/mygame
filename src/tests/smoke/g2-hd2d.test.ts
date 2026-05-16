import { test, expect, type Page } from '@playwright/test';

async function waitForResults(page: Page): Promise<Record<string, unknown>> {
  await page.waitForFunction(
    () => {
      const el = document.getElementById('test-results');
      return el && el.textContent && JSON.parse(el.textContent).ready === true;
    },
    { timeout: 20000 },
  );
  const text = await page.locator('#test-results').textContent();
  return JSON.parse(text!);
}

test.describe('G2 HD-2D Verification', () => {
  test('光照系统 — 方向光 + 点光 + 环境光', async ({ page }) => {
    await page.goto('http://localhost:5173/g2-hd2d-test.html');
    const r = await waitForResults(page);
    expect(r.lightingCreated).toBe(true);
    expect(r.lightsInScene).toBe(true);
    expect(r.ambientIntensity).toBe(0.35);
  });

  test('性能分级检测 + LOW 级阴影禁用', async ({ page }) => {
    await page.goto('http://localhost:5173/g2-hd2d-test.html');
    const r = await waitForResults(page);
    expect(r.performanceDetect).toBe(true);
    expect(r.lowShadowDisabled).toBe(true);
  });

  test('BillboardSprite + 占位纹理', async ({ page }) => {
    await page.goto('http://localhost:5173/g2-hd2d-test.html');
    const r = await waitForResults(page);
    expect(r.spriteCreated).toBe(true);
    expect(r.placeholderTexture).toBe(true);
    expect(r.spriteInScene).toBe(true);
  });

  test('粒子系统 — 发射 + 更新', async ({ page }) => {
    await page.goto('http://localhost:5173/g2-hd2d-test.html');
    const r = await waitForResults(page);
    expect(r.particlesEmitted).toBe(true);
    expect(r.particleSystem).toBe(true);
  });

  test('Camera — 跟随 + 抖动', async ({ page }) => {
    await page.goto('http://localhost:5173/g2-hd2d-test.html');
    const r = await waitForResults(page);
    expect(r.cameraCreated).toBe(true);
    expect(r.cameraShakeActive).toBe(true);
  });

  test('后处理 — Bloom + DOF', async ({ page }) => {
    await page.goto('http://localhost:5173/g2-hd2d-test.html');
    const r = await waitForResults(page);
    expect(r.bloomPassAdded).toBe(true);
    expect(r.dofPassAdded).toBe(true);
  });

  test('物理-渲染同步 + 截图', async ({ page }) => {
    await page.goto('http://localhost:5173/g2-hd2d-test.html');
    const r = await waitForResults(page);
    expect(r.physicsSync).toBe(true);
    expect(r.meshPositionUpdated).toBe(true);
    expect(r.screenshotAfterEffects).toBe(true);
  });

  test('全效果 FPS ≥ 30', async ({ page }) => {
    await page.goto('http://localhost:5173/g2-hd2d-test.html');
    const r = await waitForResults(page);
    expect(r.fpsWithEffectsPass).toBe(true);
    expect(r.noWebGLErrors).toBe(true);
  });

  test('无启动异常', async ({ page }) => {
    await page.goto('http://localhost:5173/g2-hd2d-test.html');
    const r = await waitForResults(page);
    expect(r.error).toBeUndefined();
  });
});
