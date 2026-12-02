// banner.js
// The channel banner: her name and herself, drawn on one wide sheet of paper.
//
// YouTube crops one picture differently on every screen, so everything that
// matters lives inside the phone-safe middle (1546 x 423 at 2560 x 1440), and
// the rest of the sheet gets quiet doodles for the people watching on a TV.

import { mix } from './crayon.js';
import { makeLoose } from './loose.js';
import { character, BOARD } from './character.js';
import { SET_COLORS } from './set.js';
import { FONT, fitText, textWidth, escapeXml } from './type.js';

export const BANNER = { width: 2560, height: 1440, safe: { x: 507, y: 508, w: 1546, h: 424 } };

// she is 830 board units from crown to sole (see still.js)
const CROWN = 8;
const SOLES = 838;

export function banner({ name = 'grace fu', seed = 5, graceColors = {}, pattern = 'dots', nameColor = null, guide = false, gesture = 'boba', side = 'right', big = false } = {}) {
  const C = SET_COLORS;
  const { width: W, height: H, safe } = BANNER;
  const art = makeLoose({ prefix: 'bn', seed, paper: C.paper, ink: C.pencil, lineWidth: 2.2, slip: 3, wobble: 2 });
  const { rand } = art;
  const dress = graceColors.dress || '#1f2b4d';
  const parts = [`<rect width="${W}" height="${H}" fill="${C.paper}"/>`, art.defs()];

  // ---- soft butter clouds behind everything, drifting out past the safe area
  for (const [x, y, rx, ry, col, o] of [
    [430, 1130, 520, 300, C.butter, 0.4],
    [2200, 300, 540, 330, C.butter, 0.35],
    [1280, 720, 760, 330, mix(C.butter, C.paper, 0.55), 0.5],
    [150, 260, 380, 260, mix(C.honey, C.paper, 0.6), 0.35],
  ]) {
    parts.push(art.fill(`M ${x - rx} ${y} C ${x - rx} ${y - ry} ${x + rx} ${y - ry} ${x + rx} ${y} C ${x + rx} ${y + ry} ${x - rx} ${y + ry} ${x - rx} ${y} Z`, col, { opacity: o }));
  }

  // ---- quiet pencil doodles for the TV crop, kept off the middle
  const doodle = (x, y, k, kind, color = C.pencil, o = 0.6) => {
    const m = (d) => d.replace(/(-?\d+(?:\.\d+)?)[ ,]+(-?\d+(?:\.\d+)?)/g, (_, a, b) => `${(x + parseFloat(a) * k).toFixed(1)} ${(y + parseFloat(b) * k).toFixed(1)}`);
    if (kind === 'heart') {
      const d = m('M 0 7 C -9 0 -8 -8 -3 -8 C -1 -8 0 -6 0 -5 C 0 -6 1 -8 3 -8 C 8 -8 9 0 0 7 Z');
      parts.push(art.fill(d, color, { opacity: Math.min(1, o * 1.3) }), art.outline(d, { w: 1.6 }));
    } else if (kind === 'star') {
      parts.push(art.line(m('M 0 -8 L 0 8'), { w: 1.8, opacity: o }), art.line(m('M -8 0 L 8 0'), { w: 1.8, opacity: o }), art.line(m('M -5 -5 L 5 5'), { w: 1.3, opacity: o * 0.7 }), art.line(m('M -5 5 L 5 -5'), { w: 1.3, opacity: o * 0.7 }));
    } else if (kind === 'spiral') {
      parts.push(art.line(m('M 8 0 C 8 -6 -6 -8 -7 0 C -7 6 4 7 5 1 C 5 -3 -2 -4 -3 0'), { w: 1.6, opacity: o }));
    } else if (kind === 'boba') {
      const cup = m('M -5 -8 L 5 -8 L 4 6 Q 0 8 -4 6 Z');
      parts.push(art.fill(cup, mix(C.honey, C.paper, 0.5), { opacity: o }), art.outline(cup, { w: 1.5 }));
      parts.push(art.line(m('M 1 -8 L 3 -14'), { w: 2, color: C.pencil, taper: 'none', opacity: o }));
      for (const [px, py] of [[-2, 4], [2, 4.5], [0, 2]]) {
        const [ax, ay] = [x + px * k, y + py * k];
        parts.push(`<circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="${(1.3 * k).toFixed(1)}" fill="${C.woodDark}" opacity="${o}"/>`);
      }
    } else if (kind === 'bow') {
      const d = m('M 0 0 C -8 -7 -12 -2 -9 3 C -7 6 -2 4 0 1 C 2 4 7 6 9 3 C 12 -2 8 -7 0 0 Z');
      parts.push(art.fill(d, color, { opacity: Math.min(1, o * 1.2) }), art.outline(d, { w: 1.5 }));
    }
  };
  const spots = [
    [150, 640, 3.6, 'heart', dress], [330, 180, 3.2, 'star'], [720, 320, 3.8, 'boba'], [1070, 165, 3.2, 'spiral'],
    [1510, 290, 3.8, 'heart', dress], [1910, 160, 3.4, 'star'], [2300, 640, 4, 'bow', dress], [2420, 1070, 3.4, 'heart', dress],
    [2090, 1250, 3.5, 'spiral'], [1630, 1300, 3.6, 'star'], [1150, 1270, 3.8, 'boba'], [640, 1240, 3.6, 'bow', dress],
    [285, 960, 3.2, 'star'], [2465, 265, 3.3, 'spiral'], [460, 420, 3, 'heart', dress], [1850, 1120, 3, 'heart', dress],
  ];
  for (const [x, y, k, kind, col] of spots) doodle(x, y, k * (0.9 + rand() * 0.25), kind, col);

  // ---- her name, big, inside the phone-safe middle
  const text = (name || 'grace fu').toLowerCase();
  const nameInk = nameColor || mix(C.woodDark, '#2f1f14', 0.45);
  const size = fitText(text, Math.min(980, safe.w - (side === 'left' ? 660 : 560)), 275);
  const nx = side === 'left' ? safe.x + 475 : safe.x + 55;
  const ny = safe.y + safe.h / 2 + size * 0.33;
  parts.push(`<text x="${nx}" y="${ny.toFixed(1)}" font-family="${FONT}" font-weight="700" font-size="${size.toFixed(1)}" fill="${nameInk}">${escapeXml(text)}</text>`);
  const w = textWidth(text, size);
  parts.push(art.line(`M ${nx - 8} ${ny + size * 0.24} L ${nx + w + 10} ${ny + size * 0.24 + 5}`, { w: 7, color: dress, opacity: 0.75 }));
  // a heart and a boba between her name and herself, in the dress's colour
  doodle(nx + w + 78, ny - size * 0.34, 5.6, 'heart', dress, 1);
  doodle(nx + w + 200, ny - size * 0.1, 4.6, 'boba', dress, 0.95);

  // ---- herself, at one end of the safe middle (or big, legs running off it)
  const k = (big ? safe.h * 1.72 : safe.h - 14) / (SOLES - CROWN);
  const fx = side === 'left' ? safe.x + 230 : safe.x + safe.w - (big ? 265 : 215);
  const fy = big ? safe.y + 8 + (SOLES - CROWN) * k : safe.y + safe.h - 6;
  const fig = character({
    look: 'after',
    gesture,
    seed: seed + 3,
    prefix: 'bn-grace',
    pattern,
    colors: { navy: C.woodDeep, gold: C.honey, hair: '#261c15', hairDark: '#120c08', hairLight: '#5d4430', ...graceColors },
    kit: makeLoose,
    kitOptions: { ink: '#4a3328', lineWidth: 2.4, slip: 2, wobble: 1.5 },
  });
  parts.push(`<ellipse cx="${fx}" cy="${fy}" rx="${110 * k * 2.2}" ry="${9}" fill="${C.woodDark}" opacity="0.13"/>`);
  parts.push(`<g transform="translate(${fx - (BOARD.width / 2) * k} ${fy - SOLES * k}) scale(${k.toFixed(4)})">${fig.svg}</g>`);

  // ---- the paper's grain over everything
  parts.push(`<filter id="bn-grain" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="4" result="n"/>
  <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.32  0 0 0 0 0.22  0 0 0 0.1 0"/>
</filter>
<rect width="${W}" height="${H}" filter="url(#bn-grain)"/>`);

  if (guide) {
    parts.push(`<rect x="${safe.x}" y="${safe.y}" width="${safe.w}" height="${safe.h}" fill="none" stroke="#b5542f" stroke-width="4" stroke-dasharray="18 14" opacity="0.8"/>`);
    parts.push(`<text x="${safe.x + 14}" y="${safe.y - 16}" font-family="${FONT}" font-weight="700" font-size="34" fill="#b5542f" opacity="0.85">safe on every screen</text>`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
${parts.join('\n')}
</svg>`;
}
