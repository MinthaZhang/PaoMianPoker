// Boss 关卡与选关界面截图：node scripts/shot3.mjs
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const errors = [];
for (const [name, vp, mobile] of [['desk3', { width: 1440, height: 900 }, false], ['mob3', { width: 390, height: 844 }, true]]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await page.evaluate(() => window.__pm.set({ ante: 3, blindIndex: 2, blindType: 'boss' }));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `.preview/${name}_boss_select.png` });
  await page.getByRole('button', { name: '开始挑战' }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `.preview/${name}_boss_play.png` });
  await ctx.close();
}
await browser.close();
console.log(errors.length ? errors : 'no page errors');
