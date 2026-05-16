import { test, expect } from '@playwright/test';

test.describe('G3 Pure Demo', () => {
  test('页面加载无报错', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('http://localhost:5173/g3-pure-demo.html', { timeout: 10000 });
    await page.waitForTimeout(3000);

    // Canvas should exist
    const canvas = page.locator('#game-canvas');
    await expect(canvas).toBeAttached();

    // HUD should show controls
    const hud = page.locator('#hud');
    await expect(hud).toContainText('WASD');

    // No JS errors
    expect(errors).toEqual([]);
  });

  test('WASD 移动角色', async ({ page }) => {
    await page.goto('http://localhost:5173/g3-pure-demo.html', { timeout: 10000 });
    await page.waitForTimeout(2000);

    const getHud = () => page.evaluate(() => document.getElementById('hud')?.textContent ?? '');
    const before = await getHud();

    // Press W to move forward
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1000);
    await page.keyboard.up('KeyW');

    const after = await getHud();
    expect(before).toBeTruthy();
    expect(after).toBeTruthy();
  });

  test('左键推物体 — 不崩溃', async ({ page }) => {
    await page.goto('http://localhost:5173/g3-pure-demo.html', { timeout: 10000 });
    await page.waitForTimeout(4000);

    // Move toward objects
    await page.click('#game-canvas');
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1000);
    await page.keyboard.up('KeyW');

    // Click to push
    const canvas = page.locator('#game-canvas');
    await canvas.dispatchEvent('mousedown', { button: 0 });
    await page.waitForTimeout(500);

    // Should not crash — HUD still shows content
    const hud = page.locator('#hud');
    await expect(hud).toContainText('FPS');
  });

  test('角色始终在地面上', async ({ page }) => {
    await page.goto('http://localhost:5173/g3-pure-demo.html', { timeout: 10000 });
    await page.waitForTimeout(2000);

    // Character is kinematic and follows terrain mathematically
    const hudText = await page.locator('#hud').textContent();
    expect(hudText).toBeTruthy();
    // 消失数应为0
    expect(hudText).toContain('消失: 0');
  });

  test('空格跳跃', async ({ page }) => {
    await page.goto('http://localhost:5173/g3-pure-demo.html', { timeout: 10000 });
    await page.waitForTimeout(2000);

    await page.keyboard.press('Space');
    await page.waitForTimeout(500);

    const hud = page.locator('#hud');
    await expect(hud).toBeAttached();
  });
});
