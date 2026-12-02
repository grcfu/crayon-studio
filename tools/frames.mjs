// Renders every cut of the intro, then stitches them into a video.
//   node tools/frames.mjs
//   OUT=/tmp/intro DPR=1 EPISODE='baking all day' node tools/frames.mjs
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';
import { still, FRAME } from '../src/still.js';
import { frames, duration } from '../src/frames.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.env.OUT || resolve(root, 'sheets', 'intro');
const fps = Number(process.env.FPS || 25);
const cuts = frames({ episode: process.env.EPISODE || 'a day in my life', opening: Number(process.env.OPENING || 1) });
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
console.log(`${cuts.length} cuts, ${duration(cuts).toFixed(2)}s`);

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: FRAME, deviceScaleFactor: Number(process.env.DPR || 1) });
const files = [];
for (let i = 0; i < cuts.length; i++) {
  const { hold, ...opts } = cuts[i];
  const svg = still({ ...opts, prefix: `c${i}` });
  await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  await page.waitForTimeout(120);
  const file = join(out, `cut-${String(i).padStart(2, '0')}.png`);
  await page.screenshot({ path: file });
  files.push({ file, hold });
  process.stdout.write(`\r  drawn ${i + 1}/${cuts.length}`);
}
await browser.close();
console.log('');

// hold each still for its own time, then encode
const list = files.map(({ file, hold }) => `file '${file}'\nduration ${hold.toFixed(3)}`).join('\n');
const listFile = join(out, 'cuts.txt');
writeFileSync(listFile, `${list}\nfile '${files[files.length - 1].file}'\n`);
const mp4 = process.env.MP4 || join(out, 'intro.mp4');
execFileSync('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-vsync', 'cfr', '-r', String(fps),
  '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '17', '-movflags', '+faststart', mp4], { stdio: 'inherit' });
console.log('wrote', mp4);
