import { test, expect, type Page } from '@playwright/test';

test.describe('Demo Feature Check', () => {
  let page: Page;
  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
    page.on('console', msg => {
      if (msg.type() === 'error') console.log('[CONSOLE ERROR]', msg.text());
    });
    page.on('pageerror', err => console.log('[PAGE ERROR]', err.message));
    await page.goto('http://localhost:5173');
    await page.waitForTimeout(2000);
  });

  test('页面加载无 JS 错误', async () => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.waitForTimeout(1000);
    expect(errors).toEqual([]);
  });

  test('HUD 存在并显示按键说明', async () => {
    const hud = page.locator('div').filter({ hasText: 'MyGame Engine' }).first();
    await expect(hud).toBeVisible({ timeout: 5000 });
    const text = await hud.textContent();
    expect(text).toContain('WASD');
    expect(text).toContain('右键拖拽');
    expect(text).toContain('Q');
    expect(text).toContain('物体:');
  });

  test('十字准星 SVG 存在', async () => {
    const svg = page.locator('svg');
    await expect(svg).toBeVisible();
  });

  test('点击画面生成方块 — 物体数增加', async () => {
    const hud = page.locator('div').filter({ hasText: '物体:' }).first();
    const before = await hud.textContent();
    const beforeCount = parseInt(before!.match(/物体:\s*(\d+)/)![1]);

    await page.click('canvas');
    await page.waitForTimeout(500);

    const after = await hud.textContent();
    const afterCount = parseInt(after!.match(/物体:\s*(\d+)/)![1]);
    expect(afterCount).toBe(beforeCount + 1);
  });

  test('Shift+点击生成球体', async () => {
    const hud = page.locator('div').filter({ hasText: '物体:' }).first();
    const before = await hud.textContent();
    const beforeCount = parseInt(before!.match(/物体:\s*(\d+)/)![1]);

    await page.keyboard.down('Shift');
    await page.click('canvas');
    await page.keyboard.up('Shift');
    await page.waitForTimeout(500);

    const after = await hud.textContent();
    const afterCount = parseInt(after!.match(/物体:\s*(\d+)/)![1]);
    expect(afterCount).toBe(beforeCount + 1);
  });

  test('E 键爆炸 — 无崩溃', async () => {
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(500);
    // Check page didn't crash — HUD still visible
    const hud = page.locator('div').filter({ hasText: 'MyGame Engine' }).first();
    await expect(hud).toBeVisible();
  });

  test('Q 键抓取 — 无崩溃', async () => {
    await page.keyboard.press('KeyQ');
    await page.waitForTimeout(300);
    const hud = page.locator('div').filter({ hasText: 'MyGame Engine' }).first();
    await expect(hud).toBeVisible();
  });

  test('WASD 移动 — 角色位置变化', async () => {
    const hud = page.locator('div').filter({ hasText: '角色:' }).first();
    const before = await hud.textContent();

    await page.keyboard.down('KeyW');
    await page.waitForTimeout(500);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(200);

    const after = await hud.textContent();
    // Position or grounded state should have changed
    expect(before).not.toBe(after);
  });

  test('B 键添加水域 — 无崩溃', async () => {
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(300);
    const hud = page.locator('div').filter({ hasText: '水域: 开启' }).first();
    await expect(hud).toBeVisible();
  });

  test('F 键添加风力 — 无崩溃', async () => {
    await page.keyboard.press('KeyF');
    await page.waitForTimeout(300);
    const hud = page.locator('div').filter({ hasText: '风力: 开启' }).first();
    await expect(hud).toBeVisible();
  });

  test('R 键重置 — 物体清零', async () => {
    await page.keyboard.press('KeyR');
    await page.waitForTimeout(500);
    const hud = page.locator('div').filter({ hasText: '物体:' }).first();
    const text = await hud.textContent();
    const count = parseInt(text!.match(/物体:\s*(\d+)/)![1]);
    expect(count).toBe(0);
  });

  test('声音提示在首次交互后消失', async () => {
    // AudioContext resumes on keydown — tip should fade
    const tip = page.locator('div').filter({ hasText: '点击画面启用声音' }).first();
    // After our previous keyboard interactions, tip should be hidden
    await page.waitForTimeout(1000);
    const opacity = await tip.evaluate(el => (el as HTMLElement).style.opacity);
    expect(opacity).toBe('0');
  });

  test.afterAll(async () => {
    await page.close();
  });
});
