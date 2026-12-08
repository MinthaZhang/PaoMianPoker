// 验证线上 GitHub Pages 版本：node scripts/shot_online.mjs
import { chromium } from 'playwright-core';
const URL = 'https://minthazhang.github.io/PaoMianPoker/';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const errors = [];
for (const [name, vp, mobile] of [['online_desk', { width: 1440, height: 900 }, false], ['online_mob', { width: 390, height: 844 }, true]]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  page.on('requestfailed', (r) => errors.push(`${name} FAILED ${r.url()}`));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: '开始挑战' }).click();
  await page.waitForTimeout(700);
  const handBtns = page.locator('div.rounded-xl:has(> div.flex.flex-wrap) button');
  for (let i = 0; i < Math.min(5, await handBtns.count()); i++) await handBtns.nth(i).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /出牌/ }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `.preview/${name}.png` });
  await ctx.close();
}
await browser.close();
console.log(errors.length ? errors.slice(0, 8) : 'no errors');
