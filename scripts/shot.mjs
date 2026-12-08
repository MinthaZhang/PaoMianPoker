// 用本机 Edge 打开游戏并截图：node scripts/shot.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const URL = 'http://127.0.0.1:5173/';
fs.mkdirSync('.preview', { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true });

async function session(name, viewport, mobile) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `.preview/${name}_1_select.png`, fullPage: false });

  await page.getByRole('button', { name: '开始挑战' }).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `.preview/${name}_2_play.png` });

  // 选中 5 张并出牌
  const cards = page.locator('button:has(> div > span)');
  const n = await page.locator('.flex-wrap > button').count();
  void cards; void n;
  const handBtns = page.locator('div.rounded-xl:has(> div.flex.flex-wrap) button');
  const cnt = await handBtns.count();
  for (let i = 0; i < Math.min(5, cnt); i++) await handBtns.nth(i).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `.preview/${name}_3_selected.png` });
  await page.getByRole('button', { name: /出牌/ }).click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `.preview/${name}_4_scoring.png` });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `.preview/${name}_5_after.png` });
  if (errors.length) console.log(name, 'ERRORS:', errors.slice(0, 5));
  else console.log(name, 'no console errors');
  await ctx.close();
}

await session('desktop', { width: 1440, height: 900 }, false);
await session('mobile', { width: 390, height: 844 }, true);
await browser.close();
