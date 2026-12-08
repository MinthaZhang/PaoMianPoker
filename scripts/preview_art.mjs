// 把 JSON 里的 svgContent 渲染成一张总览图，方便检查美术：node scripts/preview_art.mjs
import fs from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const jokers = read('src/data/jokers.json');
const cons = read('src/data/consumables.json');
const cfg = read('src/data/gameConfig.json');
const art = read('src/data/art.json');

const items = [
  ...jokers.map((j) => ({ label: j.id, svg: j.svgContent })),
  ...cons.map((c) => ({ label: c.id, svg: c.svgContent })),
  ...cfg.terms.bosses.map((b) => ({ label: 'BOSS ' + b.key, svg: b.svgContent })),
  ...Object.entries(art.faces).map(([k, v]) => ({ label: 'FACE ' + k, svg: v })),
  ...Object.entries(art.suits).map(([k, v]) => ({ label: 'SUIT ' + k, svg: v })),
];

const cell = 150, cols = 10;
const rows = Math.ceil(items.length / cols);
const W = cols * cell, H = rows * cell;
let body = '';
items.forEach((it, i) => {
  const x = (i % cols) * cell, y = Math.floor(i / cols) * cell;
  const inner = it.svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const vb = (it.svg.match(/viewBox="([^"]+)"/) || [, '0 0 100 100'])[1].split(' ').map(Number);
  const s = (cell - 16) / vb[2];
  body += `<g transform="translate(${x + 8} ${y + 8}) scale(${s})">${inner}</g>`;
  body += `<text x="${x + 6}" y="${y + cell - 4}" font-size="9" fill="#fff" font-family="sans-serif">${it.label}</text>`;
});
const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#22304a"/>${body}</svg>`;
const r = new Resvg(sheet, { fitTo: { mode: 'width', value: 1500 } });
fs.mkdirSync('.preview', { recursive: true });
fs.writeFileSync('.preview/art_sheet.png', r.render().asPng());
console.log('written .preview/art_sheet.png', items.length, 'items');
