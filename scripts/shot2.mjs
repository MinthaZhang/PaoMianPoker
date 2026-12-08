// 商店 / 消耗品 / Boss 流程截图验证：node scripts/shot2.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const URL = 'http://127.0.0.1:5173/';
fs.mkdirSync('.preview', { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const errors = [];

async function run(name, viewport, mobile) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '开始挑战' }).click();
  await page.waitForTimeout(400);

  // 塞几张泡面牌 + 消耗品
  await page.evaluate(() => {
    const pm = window.__pm;
    pm.money(60);
    pm.give('JK_01'); pm.give('JK_03'); pm.give('JK_33'); pm.give('JK_28');
    pm.giveConsumable('TR_07'); pm.giveConsumable('PL_01_02');
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `.preview/${name}_a_jokers.png` });

  // 选中 2 张牌 → 用消耗品
  const handBtns = page.locator('div.rounded-xl:has(> div.flex.flex-wrap) button');
  await handBtns.nth(0).click();
  await page.waitForTimeout(200);
  await page.getByText('坦克妈妈').first().click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `.preview/${name}_b_drawer.png` });
  await page.getByRole('button', { name: '使用' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `.preview/${name}_c_used.png` });

  // 直接过关进商店
  await page.evaluate(() => window.__pm.toShop());
  await page.waitForTimeout(700);
  await page.screenshot({ path: `.preview/${name}_d_shop.png` });

  // 购买第一张泡面牌
  await page.locator('text=泡面牌（槽位').locator('..').locator('button').first().click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `.preview/${name}_e_buydrawer.png` });
  await page.getByRole('button', { name: /购买/ }).first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `.preview/${name}_f_bought.png` });
  await ctx.close();
}

await run('desk2', { width: 1440, height: 900 }, false);
await run('mob2', { width: 390, height: 844 }, true);
await browser.close();
console.log(errors.length ? errors.slice(0, 8) : 'no console errors');
