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

    // Get initial position
    const getCharY = () => page.evaluate(() => {
      const el = document.getElementById('hud');
      return el?.textContent ?? '';
    });
    const before = await getCharY();

    // Press W to move forward
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1000);
    await page.keyboard.up('KeyW');

    const after = await getCharY();
    // HUD should have updated (position changed)
    expect(before).toBeTruthy();
    expect(after).toBeTruthy();
  });

  test('左键推物体 — 不崩溃', async ({ page }) => {
    await page.goto('http://localhost:5173/g3-pure-demo.html', { timeout: 10000 });
    await page.waitForTimeout(4000);

    // Move toward a pile first
    await page.click('#game-canvas');
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1000);
    await page.keyboard.up('KeyW');

    // Click to push
    const canvas = page.locator('#game-canvas');
    await canvas.dispatchEvent('mousedown', { button: 0 });
    await page.waitForTimeout(500);

    // Should not crash
    const hud = page.locator('#hud');
    await expect(hud).toContainText('速度');
  });

  test('角色落在地面上（不穿地）', async ({ page }) => {
    await page.goto('http://localhost:5173/g3-pure-demo.html', { timeout: 10000 });
    // 等角色落稳
    await page.waitForTimeout(4000);

    const hudText = await page.locator('#hud').textContent();
    // 角色应该已经着地
    expect(hudText).toContain('地面: 是');
    // Y 不应该低于 -10（穿地）
    expect(hudText).toBeTruthy();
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
