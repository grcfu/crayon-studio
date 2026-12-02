// Builds sheets/character-options.svg (and a .png if Playwright is available).
//   node tools/character-sheet.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { character, STYLES } from '../src/character.js';
import { PALETTE } from '../src/crayon.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const only = process.argv[2]; // optional: render a single style, bigger

const styles = only ? [only] : Object.keys(STYLES);
const letters = { storybook: 'A', sketch: 'B', soft: 'C' };
const scale = only ? 1.25 : 0.8;
const cardW = only ? 1040 : 660;
const W = 80 + cardW * styles.length;
const baseline = only ? 1180 : 850;
const Hh = baseline + (only ? 80 : 190);
const font = `font-family="DM Sans, Helvetica, Arial, sans-serif"`;

let body = '';
styles.forEach((style, i) => {
  const x0 = 40 + i * cardW;
  body += `<rect x="${x0 + 10}" y="96" width="${cardW - 20}" height="${baseline - 40}" rx="28" fill="#ffffff" opacity="0.55"/>`;
  body += `<text x="${x0 + 40}" y="148" ${font} font-size="30" font-weight="700" fill="${PALETTE.navy}">${letters[style]} · ${STYLES[style].label}</text>`;
  ['before', 'after'].forEach((look, j) => {
    const fig = character({ style, look, seed: 3 + i * 7 + j, prefix: `${style}-${look}` });
    const fx = x0 + cardW / 2 + (j === 0 ? -1 : 1) * (cardW / 4 - 6) - 200 * scale;
    const fy = baseline - 60 - fig.bottom * scale;
    body += `<g transform="translate(${fx.toFixed(1)} ${fy.toFixed(1)}) scale(${scale})">${fig.svg}</g>`;
    body += `<text x="${(fx + 200 * scale).toFixed(1)}" y="${baseline + 22}" text-anchor="middle" ${font} font-size="22" fill="${PALETTE.brown}">${look}</text>`;
  });
});

let swatches = '';
if (!only) {
  const sw = [
    ['navy', PALETTE.navy],
    ['soft blue', PALETTE.blue],
    ['butter yellow', PALETTE.butter],
    ['brown', PALETTE.brown],
    ['cream', PALETTE.cream],
  ];
  sw.forEach(([name, hex], i) => {
    const x = 90 + i * 250;
    const y = baseline + 110;
    swatches += `<circle cx="${x}" cy="${y}" r="30" fill="${hex}" stroke="${PALETTE.brown}" stroke-width="2.5"/>`;
    swatches += `<text x="${x + 46}" y="${y - 2}" ${font} font-size="22" font-weight="700" fill="${PALETTE.navy}">${name}</text>`;
    swatches += `<text x="${x + 46}" y="${y + 24}" ${font} font-size="18" fill="${PALETTE.brown}">${hex}</text>`;
  });
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Hh}" width="${W}" height="${Hh}">
<defs>
  <filter id="paper" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="2" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.3  0 0 0 0 0.2  0 0 0 0.09 0"/>
    <feComposite in2="SourceGraphic" operator="over"/>
  </filter>
</defs>
<rect width="${W}" height="${Hh}" fill="${PALETTE.cream}"/>
<rect width="${W}" height="${Hh}" fill="${PALETTE.cream}" filter="url(#paper)"/>
${only ? '' : `<text x="50" y="62" ${font} font-size="34" font-weight="700" fill="${PALETTE.navy}">cartoon grace · pick a version</text>`}
${body}
${swatches}
</svg>`;

mkdirSync(resolve(root, 'sheets'), { recursive: true });
const name = only ? `character-${only}` : 'character-options';
const svgPath = resolve(root, 'sheets', `${name}.svg`);
writeFileSync(svgPath, svg);
console.log('wrote', svgPath);

try {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: Hh }, deviceScaleFactor: Number(process.env.DPR || 1) });
  await page.setContent(`<html><body style="margin:0;background:${PALETTE.cream}">${svg}</body></html>`);
  await page.waitForTimeout(300);
  const out = process.env.OUT || resolve(root, 'sheets', `${name}.png`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log('wrote', out);
} catch (err) {
  console.log('skipped PNG (Playwright not available):', err.message);
}
