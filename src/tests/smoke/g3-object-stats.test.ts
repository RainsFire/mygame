import { test, expect } from '@playwright/test';

/**
 * 20-run automated disappearance analysis.
 * Each run: load demo, wait 10s, check object stats.
 * Collects all disappearance events and analyzes root causes.
 */

const RUNS = 20;
const RUN_DURATION_MS = 10000;

interface DisappearEvent {
  name: string;
  reason: string;
  finalY: number;
  finalPos: [number, number, number];
}

test.describe('G3 物体消失统计 (20次)', () => {
  const allDisappearances: DisappearEvent[] = [];
  const runResults: { run: number; total: number; disappeared: number; events: DisappearEvent[] }[] = [];

  for (let run = 1; run <= RUNS; run++) {
    test(`第 ${run} 次运行`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));

      await page.goto('http://localhost:5173/g3-pure-demo.html', { timeout: 15000 });
      await page.waitForTimeout(RUN_DURATION_MS);

      // No JS errors allowed
      expect(errors).toEqual([]);

      const stats = await page.evaluate(() => {
        return (window as any).__objectStats;
      });

      expect(stats).toBeTruthy();
      expect(stats.total).toBe(20);

      runResults.push({
        run,
        total: stats.total,
        disappeared: stats.disappeared?.length ?? 0,
        events: stats.disappeared ?? [],
      });

      if (stats.disappeared) {
        allDisappearances.push(...stats.disappeared);
      }
    });
  }

  test.afterAll(() => {
    console.log('\n' + '='.repeat(60));
    console.log('  G3 PURE DEMO — 20次运行物体消失统计报告');
    console.log('='.repeat(60));

    // Per-run summary
    console.log('\n## 每次运行结果');
    for (const r of runResults) {
      const status = r.disappeared === 0 ? '✓ 全部存在' : `✗ 消失 ${r.disappeared} 个`;
      console.log(`  运行 #${r.run.toString().padStart(2)}: ${status}`);
      for (const evt of r.events) {
        console.log(`    - ${evt.name}: ${evt.reason} @ Y=${evt.finalY.toFixed(2)} pos=(${evt.finalPos.map(p => p.toFixed(1)).join(',')})`);
      }
    }

    // Aggregate statistics
    const runsWithLoss = runResults.filter(r => r.disappeared > 0);
    const totalLost = allDisappearances.length;

    console.log('\n## 汇总统计');
    console.log(`  总运行次数: ${RUNS}`);
    console.log(`  发生消失的运行: ${runsWithLoss.length}/${RUNS} (${(runsWithLoss.length / RUNS * 100).toFixed(0)}%)`);
    console.log(`  消失事件总数: ${totalLost}`);

    if (totalLost > 0) {
      // Categorize by reason
      const byReason: Record<string, number> = {};
      for (const evt of allDisappearances) {
        const category = evt.reason.includes('穿透') ? '穿透地形' :
                         evt.reason.includes('超出') ? '超出边界' :
                         evt.reason.includes('爆炸') ? '爆炸飞走' : '其他';
        byReason[category] = (byReason[category] || 0) + 1;
      }

      console.log('\n## 消失原因分类');
      for (const [reason, count] of Object.entries(byReason)) {
        console.log(`  ${reason}: ${count} 次 (${(count / totalLost * 100).toFixed(0)}%)`);
      }

      // Which objects disappear most
      const byName: Record<string, number> = {};
      for (const evt of allDisappearances) {
        byName[evt.name] = (byName[evt.name] || 0) + 1;
      }
      console.log('\n## 高风险物体 (消失次数)');
      const sorted = Object.entries(byName).sort((a, b) => b[1] - a[1]);
      for (const [name, count] of sorted) {
        console.log(`  ${name}: ${count} 次`);
      }

      // Y distribution
      const yValues = allDisappearances.map(e => e.finalY);
      const avgY = yValues.reduce((a, b) => a + b, 0) / yValues.length;
      const minY = Math.min(...yValues);
      console.log(`\n## Y坐标分布`);
      console.log(`  平均Y: ${avgY.toFixed(2)}`);
      console.log(`  最低Y: ${minY.toFixed(2)}`);
    }

    console.log('\n' + '='.repeat(60));
    console.log('  统计完成');
    console.log('='.repeat(60) + '\n');

    // The test always passes — we're collecting data, not asserting
    expect(true).toBe(true);
  });
});