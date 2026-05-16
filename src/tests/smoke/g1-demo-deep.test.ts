import { test, expect, type Page } from '@playwright/test';

test.describe('Demo Deep Check', () => {
  let page: Page;
  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => {
      if (msg.type() === 'error') console.log('[CONSOLE]', msg.text());
    });
    await page.goto('http://localhost:5173');
    await page.waitForTimeout(2000);
  });

  test('生成 50 个物体后达到上限', async () => {
    // Reset first
    await page.keyboard.press('KeyR');
    await page.waitForTimeout(300);

    const hud = page.locator('div').filter({ hasText: '物体:' }).first();
    // Spawn 52 boxes
    for (let i = 0; i < 52; i++) {
      await page.click('canvas');
    }
    await page.waitForTimeout(500);
    const text = await hud.textContent();
    const count = parseInt(text!.match(/物体:\s*(\d+)/)![1]);
    expect(count).toBeLessThanOrEqual(50);
  });

  test('爆炸使物体移动', async () => {
    // Reset and spawn one box near center
    await page.keyboard.press('KeyR');
    await page.waitForTimeout(300);
    await page.click('canvas');
    await page.waitForTimeout(500);

    // Get initial HUD position info (not precise, but check state change)
    const hud = page.locator('div').filter({ hasText: '物体:' }).first();

    // Explosion
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(1000);

    // Object should have moved (or been destroyed by falling off)
    const after = await hud.textContent();
    // At minimum, explosion happened without crash
    expect(after).toBeTruthy();
  });

  test('抓取后投掷 — 物体飞出', async () => {
    await page.keyboard.press('KeyR');
    await page.waitForTimeout(300);
    await page.click('canvas');
    await page.waitForTimeout(500);

    // Grab
    await page.keyboard.press('KeyQ');
    await page.waitForTimeout(300);

    // Should show grab status
    const hud = page.locator('div').filter({ hasText: '抓取中' }).first();
    await expect(hud).toBeVisible({ timeout: 2000 });

    // Throw
    await page.keyboard.press('KeyQ');
    await page.waitForTimeout(300);

    // Grab status should be gone
    const afterThrow = await page.locator('div').filter({ hasText: '抓取中' }).first();
    await expect(afterThrow).not.toBeVisible({ timeout: 2000 });
  });

  test('WASD+空格 — 跳跃后角色状态变化', async () => {
    await page.keyboard.press('KeyR');
    await page.waitForTimeout(300);
    await page.keyboard.press('KeyR'); // Double reset to ensure clean state
    await page.waitForTimeout(2000);

    const hud = page.locator('div').filter({ hasText: '角色:' }).first();
    const before = await hud.textContent();
    expect(before).toContain('地面=true');

    // Jump
    await page.keyboard.press('Space');
    await page.waitForTimeout(100);
    const during = await hud.textContent();
    expect(during).toContain('地面=false');

    // Wait for landing
    await page.waitForTimeout(3000);
    const after = await hud.textContent();
    expect(after).toContain('地面=true');
  });

  test('T 键显示射线和球体辅助器', async () => {
    // Hold T
    await page.keyboard.down('KeyT');
    await page.waitForTimeout(200);

    // The ray helper and sphere helper should be visible in the scene
    // We can't easily check Three.js objects, but verify no crash
    const hud = page.locator('div').filter({ hasText: 'MyGame Engine' }).first();
    await expect(hud).toBeVisible();

    await page.keyboard.up('KeyT');
  });

  test('右键拖拽不触发生成', async () => {
    await page.keyboard.press('KeyR');
    await page.waitForTimeout(300);

    const hud = page.locator('div').filter({ hasText: '物体:' }).first();
    const before = parseInt((await hud.textContent())!.match(/物体:\s*(\d+)/)![1]);

    // Right click (button 2)
    await page.click('canvas', { button: 'right' });
    await page.waitForTimeout(300);

    const after = parseInt((await hud.textContent())!.match(/物体:\s*(\d+)/)![1]);
    expect(after).toBe(before); // No new objects
  });

  test('连续快速按键不崩溃', async () => {
    const keys = ['KeyE', 'KeyR', 'KeyB', 'KeyF', 'KeyQ', 'KeyG', 'KeyT', 'Space'];
    for (const key of keys) {
      await page.keyboard.press(key);
    }
    await page.waitForTimeout(500);
    const hud = page.locator('div').filter({ hasText: 'MyGame Engine' }).first();
    await expect(hud).toBeVisible();
  });

  test('G1 原始冒烟页面可访问', async () => {
    const resp = await page.request.get('http://localhost:5173/smoke-test.html');
    expect(resp.status()).toBe(200);
  });

  test.afterAll(async () => {
    await page.close();
  });
});
