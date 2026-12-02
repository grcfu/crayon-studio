// Renders one still of the intro to sheets/scene.svg and a PNG.
//   node tools/render.mjs
//   OUT=picture.png DPR=2 VIEW=1000,400,2 SEED=5 node tools/render.mjs
// VIEW is "centre x, centre y, zoom" in room coordinates.
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { scene, FRAME } from '../src/scene.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [cx = 960, cy = 540, zoom = 1] = (process.env.VIEW || '').split(',').filter(Boolean).map(Number);
const options = { view: { cx, cy, zoom }, seed: Number(process.env.SEED || 21) };
for (const pair of (process.env.SET || '').split(',').filter(Boolean)) {
  const [key, value] = pair.split('=');
  options[key] = value === 'true' ? true : value === 'false' ? false : isNaN(Number(value)) ? value : Number(value);
}

const started = Date.now();
const svg = scene(options);
mkdirSync(resolve(root, 'sheets'), { recursive: true });
const svgPath = process.env.SVG || resolve(root, 'sheets', 'scene.svg');
writeFileSync(svgPath, svg);
console.log(`wrote ${svgPath} (${Math.round(svg.length / 1024)} KB, built in ${Date.now() - started} ms)`);

try {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: FRAME, deviceScaleFactor: Number(process.env.DPR || 1) });
  const t = Date.now();
  await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  await page.waitForTimeout(300);
  const out = process.env.OUT || resolve(root, 'sheets', 'scene.png');
  await page.screenshot({ path: out });
  await browser.close();
  console.log(`wrote ${out} (drawn in ${Date.now() - t} ms)`);
} catch (err) {
  console.log('skipped PNG (Playwright not available):', err.message);
}
