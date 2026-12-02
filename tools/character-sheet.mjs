// Builds sheets/character.svg (and a .png if Playwright is available).
//   node tools/character-sheet.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { character, BOARD } from '../src/character.js';
import { PALETTE } from '../src/crayon.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const scale = 1;
const W = 1240;
const baseline = 1040;
const H = baseline + 190;
const font = `font-family="DM Sans, Helvetica, Arial, sans-serif"`;

let body = `<rect x="40" y="96" width="${W - 80}" height="${baseline - 40}" rx="28" fill="#ffffff" opacity="0.55"/>`;
['before', 'after'].forEach((look, j) => {
  const fig = character({ look, seed: 3 + j, prefix: `grace-${look}` });
  const cx = W / 2 + (j === 0 ? -1 : 1) * 270;
  const fx = cx - (BOARD.width / 2) * scale;
  const fy = baseline - 70 - fig.bottom * scale;
  body += `<g transform="translate(${fx.toFixed(1)} ${fy.toFixed(1)}) scale(${scale})">${fig.svg}</g>`;
  body += `<text x="${cx}" y="${baseline + 18}" text-anchor="middle" ${font} font-size="24" fill="${PALETTE.brown}">${look}</text>`;
});

let swatches = '';
[
  ['navy', PALETTE.navy],
  ['soft blue', PALETTE.blue],
  ['butter yellow', PALETTE.butter],
  ['brown', PALETTE.brown],
  ['cream', PALETTE.cream],
].forEach(([name, hex], i) => {
  const x = 90 + i * 232;
  const y = baseline + 110;
  swatches += `<circle cx="${x}" cy="${y}" r="28" fill="${hex}" stroke="${PALETTE.brown}" stroke-width="2.5"/>`;
  swatches += `<text x="${x + 42}" y="${y - 2}" ${font} font-size="20" font-weight="700" fill="${PALETTE.navy}">${name}</text>`;
  swatches += `<text x="${x + 42}" y="${y + 22}" ${font} font-size="17" fill="${PALETTE.brown}">${hex}</text>`;
});

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
  <filter id="paper" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="2" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.3  0 0 0 0 0.2  0 0 0 0.09 0"/>
    <feComposite in2="SourceGraphic" operator="over"/>
  </filter>
</defs>
<rect width="${W}" height="${H}" fill="${PALETTE.cream}"/>
<rect width="${W}" height="${H}" fill="${PALETTE.cream}" filter="url(#paper)"/>
<text x="50" y="62" ${font} font-size="32" font-weight="700" fill="${PALETTE.navy}">cartoon grace</text>
${body}
${swatches}
</svg>`;

mkdirSync(resolve(root, 'sheets'), { recursive: true });
const svgPath = resolve(root, 'sheets', 'character.svg');
writeFileSync(svgPath, svg);
console.log('wrote', svgPath);

try {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: Number(process.env.DPR || 1) });
  await page.setContent(`<html><body style="margin:0;background:${PALETTE.cream}">${svg}</body></html>`);
  await page.waitForTimeout(300);
  const out = process.env.OUT || resolve(root, 'sheets', 'character.png');
  await page.screenshot({ path: out });
  await browser.close();
  console.log('wrote', out);
} catch (err) {
  console.log('skipped PNG (Playwright not available):', err.message);
}
