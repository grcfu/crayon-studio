// banner.js
// The channel banner: her name and herself, drawn on one wide sheet of paper.
//
// YouTube crops one picture differently on every screen, so everything that
// matters lives inside the phone-safe middle (1546 x 423 at 2560 x 1440), and
// the rest of the sheet gets quiet doodles for the people watching on a TV.

import { mix } from './crayon.js';
import { makeLoose } from './loose.js';
import { makeInk } from './ink.js';
import { character, BOARD } from './character.js';
import { SET_COLORS } from './set.js';
import { FONT } from './type.js';
import { lettering, letteringWidth } from './lettering.js';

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

  // ---- little pencil doodles, drawn on demand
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
        parts.push(`<circle cx="${(x + px * k).toFixed(1)}" cy="${(y + py * k).toFixed(1)}" r="${(1.3 * k).toFixed(1)}" fill="${C.woodDark}" opacity="${o}"/>`);
      }
    } else if (kind === 'bow') {
      const d = m('M 0 0 C -8 -7 -12 -2 -9 3 C -7 6 -2 4 0 1 C 2 4 7 6 9 3 C 12 -2 8 -7 0 0 Z');
      parts.push(art.fill(d, color, { opacity: Math.min(1, o * 1.2) }), art.outline(d, { w: 1.5 }));
    }
  };

  // ---- the sheet is coloured in with marker, the way the room's wall was
  const ink = makeInk({ prefix: 'bni', seed: seed + 11, paper: C.paper, lineWidth: 2 });
  parts.push(ink.defs());
  parts.push(ink.marker('M -30 -30 L 2590 -30 L 2590 1470 L -30 1470 Z', mix(C.butter, C.paper, 0.16), { angle: 86, band: 110, tint: 0.2, opacity: 0.6, deepen: 0.35 }));

  // a painted cream band through the middle, where the name will sit
  const wave = (y, amp) => {
    let d = `M -30 ${y}`;
    for (let x = 130; x <= 2590; x += 160) d += ` L ${x} ${(y + Math.sin(x / 240 + y) * amp).toFixed(1)}`;
    return d;
  };
  const bandD = `${wave(452, 9)} L 2590 988 L -30 992 Z`;
  parts.push(ink.marker(bandD, '#fcf7e8', { angle: 2, band: 72, tint: 0.08, opacity: 0.95, deepen: 0.1 }));
  parts.push(art.line(wave(452, 9), { w: 2.2, opacity: 0.5 }));
  parts.push(art.line(wave(989, 9), { w: 2.2, opacity: 0.5 }));

  // a few little doodles inside the strip that desktop screens show,
  // just outside the phone-safe middle, so the wide view is not bare cream
  const stripSpots = [
    [180, 660, 3, 'heart', dress], [350, 830, 2.8, 'boba'], [80, 560, 2.6, 'star'],
    [2290, 640, 3, 'heart', dress], [2460, 830, 2.8, 'star'], [2210, 880, 2.8, 'bow', dress],
  ];

  // bunting swinging across the top, like the room's pinboard ribbon
  const sag = (x0, x1, dip) => [x0, 130, (x0 + x1) / 2 - 40, 130 + dip, (x0 + x1) / 2 + 40, 130 + dip, x1, 122];
  const flagColours = [C.woodDeep, '#fcf7e8', C.honey, mix(C.butter, C.honey, 0.4)];
  let flag = 0;
  for (const run of [sag(-40, 1280, 100), sag(1280, 2600, 108)]) {
    const [x0, y0, cx1, cy1, cx2, cy2, x1, y1] = run;
    parts.push(art.line(`M ${x0} ${y0} C ${cx1} ${cy1} ${cx2} ${cy2} ${x1} ${y1}`, { w: 2.6, opacity: 0.85 }));
    for (let t = 0.1; t < 0.95; t += 0.158) {
      const u = 1 - t;
      const px = u * u * u * x0 + 3 * u * u * t * cx1 + 3 * u * t * t * cx2 + t * t * t * x1;
      const py = u * u * u * y0 + 3 * u * u * t * cy1 + 3 * u * t * t * cy2 + t * t * t * y1;
      const wobble = (rand() - 0.5) * 10;
      const d = `M ${(px - 44).toFixed(1)} ${py.toFixed(1)} L ${(px + 44).toFixed(1)} ${(py - 2).toFixed(1)} L ${(px + wobble).toFixed(1)} ${(py + 102).toFixed(1)} Z`;
      const col = flagColours[flag++ % flagColours.length];
      parts.push(art.fill(d, col, { opacity: col === C.woodDeep ? 0.9 : 0.96 }), art.outline(d, { w: 1.8 }));
      if (col === C.woodDeep) parts.push(ink.dots(d, '#fcf7e8', { size: 26, r: 3.4 }));
    }
  }

  // big soft dots dabbed along the bottom, and a few little doodles between
  parts.push(ink.dots('M -30 1060 L 2590 1052 L 2590 1470 L -30 1470 Z', '#fcf7e8', { size: 300, r: 34, opacity: 0.75 }));
  const spots = [
    [210, 310, 3.4, 'heart', dress], [700, 280, 3.4, 'boba'], [1560, 300, 3.2, 'star'], [2130, 268, 3.6, 'heart', dress],
    [330, 1140, 3.2, 'star'], [1050, 1180, 3.4, 'heart', dress], [1780, 1150, 3.6, 'boba'], [2400, 1210, 3.2, 'spiral'],
    [2480, 330, 3.2, 'bow', dress], [90, 1300, 3.4, 'bow', dress],
  ];
  for (const [x, y, k, kind, col] of [...spots, ...stripSpots]) doodle(x, y, k * (0.9 + rand() * 0.25), kind, col);

  // ---- her name, hand-lettered, inside the phone-safe middle
  const text = (name || 'grace fu').toLowerCase();
  const nameInk = nameColor || mix(C.woodDark, '#2f1f14', 0.45);
  const em = letteringWidth(text) || 100;
  const size = Math.min(265, (Math.min(1000, safe.w - (side === 'left' ? 660 : 560)) * 100) / em);
  const nx = side === 'left' ? safe.x + 475 : safe.x + 55;
  const ny = safe.y + safe.h / 2 + size * 0.36;
  parts.push(lettering(art, text, nx, ny, size, { color: nameInk, weight: 0.155 }));
  const w = (em * size) / 100;
  const uy = ny + size * 0.24;
  parts.push(art.line(`M ${nx - 8} ${uy} Q ${nx + w * 0.45} ${uy + 14} ${nx + w + 10} ${uy - 2}`, { w: 7, color: dress, opacity: 0.75 }));
  parts.push(art.line(`M ${nx + 30} ${uy + 16} Q ${nx + w * 0.5} ${uy + 26} ${nx + w - 40} ${uy + 14}`, { w: 3.4, color: dress, opacity: 0.5 }));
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
