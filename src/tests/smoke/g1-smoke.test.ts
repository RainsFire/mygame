import { test, expect, type Page } from '@playwright/test';

async function waitForResults(page: Page): Promise<Record<string, unknown>> {
  await page.waitForFunction(
    () => {
      const el = document.getElementById('test-results');
      return el && el.textContent && JSON.parse(el.textContent).ready === true;
    },
    { timeout: 15000 },
  );
  const text = await page.locator('#test-results').textContent();
  return JSON.parse(text!);
}

test.describe('G1 Smoke Test', () => {
  test('WebGL2 初始化', async ({ page }) => {
    await page.goto('http://localhost:5173/smoke-test.html');
    const r = await waitForResults(page);
    expect(r.webglInit).toBe(true);
    expect(r.webglRenderer).toBe('WebGL2');
  });

  test('物理引擎创建 + 物体下落', async ({ page }) => {
    await page.goto('http://localhost:5173/smoke-test.html');
    const r = await waitForResults(page);
    expect(r.physicsCreated).toBe(true);
    expect(r.physicsFalling).toBe(true);
  });

  test('截图 API 返回 PNG', async ({ page }) => {
    await page.goto('http://localhost:5173/smoke-test.html');
    const r = await waitForResults(page);
    expect(r.screenshotApi).toBe(true);
    expect(r.screenshotSize as number).toBeGreaterThan(100);
  });

  test('Logger 正常工作', async ({ page }) => {
    await page.goto('http://localhost:5173/smoke-test.html');
    const r = await waitForResults(page);
    expect(r.loggerWorks).toBe(true);
  });

  test('FPS ≥ 30', async ({ page }) => {
    await page.goto('http://localhost:5173/smoke-test.html');
    const r = await waitForResults(page);
    expect(r.fpsPass).toBe(true);
  });

  test('WebGL 无错误', async ({ page }) => {
    await page.goto('http://localhost:5173/smoke-test.html');
    const r = await waitForResults(page);
    expect(r.noWebGLErrors).toBe(true);
  });

  test('无启动异常', async ({ page }) => {
    await page.goto('http://localhost:5173/smoke-test.html');
    const r = await waitForResults(page);
    expect(r.error).toBeUndefined();
  });
});
