// Renders one still of the new, looser version.
//   node tools/still.mjs
//   OUT=p.png DPR=2 SET=look=before,episode=baking all day node tools/still.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { still, FRAME } from '../src/still.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const options = { seed: Number(process.env.SEED || 21) };
for (const pair of (process.env.SET || '').split('|').filter(Boolean)) {
  const i = pair.indexOf('=');
  const key = pair.slice(0, i);
  const value = pair.slice(i + 1);
  options[key] = value === 'true' ? true : value === 'false' ? false : isNaN(Number(value)) || value === '' ? value : Number(value);
}
if (process.env.GRACE) {
  const [X, Z] = process.env.GRACE.split(',').map(Number);
  options.grace = { X, Z };
}
if (process.env.VIEW) {
  const [yaw, pitch, focal, ex, ey, ez] = process.env.VIEW.split(',').map(Number);
  options.view = { yaw, pitch, focal, ...(ex === undefined ? {} : { eye: [ex, ey, ez] }) };
}

const svg = still(options);
mkdirSync(resolve(root, 'sheets'), { recursive: true });
const svgPath = process.env.SVG || resolve(root, 'sheets', 'still.svg');
writeFileSync(svgPath, svg);
console.log(`wrote ${svgPath} (${Math.round(svg.length / 1024)} KB)`);

try {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: FRAME, deviceScaleFactor: Number(process.env.DPR || 1) });
  await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  await page.waitForTimeout(300);
  const out = process.env.OUT || resolve(root, 'sheets', 'still.png');
  await page.screenshot({ path: out });
  await browser.close();
  console.log('wrote', out);
} catch (err) {
  console.log('skipped PNG:', err.message);
}
