// loose.js
// A looser hand for the same drawings: thin, pale, wobbly pencil-brown lines
// that overshoot their corners and never quite close, with flat colour that
// lands a little off its lines. Only a few things get colour; the rest is paper.
//
// makeLoose() answers to the same calls as makeInk(), so anything drawn for
// one can be redrawn with the other.

import { mix } from './crayon.js';
import { rng, flatten, strokeShape, splitRuns, hatchLines, linePts } from './ink.js';

const r1 = (n) => Math.round(n * 10) / 10;

export function makeLoose({
  prefix,
  seed = 1,
  paper = '#fbf5e6',
  ink = '#a98f7a', // the pencil-brown everything is sketched in
  lineWidth = 1.6,
  frame = null,
  slip = 3,
  wobble = 2.2,
  fills = true, // false draws the pencil lines only, before the colour goes in
} = {}) {
  const rand = rng(seed * 6007 + 5);
  const id = (name) => `${prefix}-${name}`;

  const box = (paths) => {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const d of paths) {
      for (const m of d.matchAll(/(-?\d+(?:\.\d+)?)[ ,]+(-?\d+(?:\.\d+)?)/g)) {
        const x = parseFloat(m[1]);
        const y = parseFloat(m[2]);
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    return { x0, y0, x1, y1 };
  };
  const bounds = (paths, pad) => {
    const b = box(paths);
    return `<rect x="${r1(b.x0 - pad)}" y="${r1(b.y0 - pad)}" width="${r1(b.x1 - b.x0 + pad * 2)}" height="${r1(b.y1 - b.y0 + pad * 2)}" fill="none"/>`;
  };
  let clips = 0;
  const hidden = (d) => {
    if (!frame) return false;
    const b = box([d]);
    const m = 40;
    return b.x1 < -m || b.y1 < -m || b.x0 > frame.width + m || b.y0 > frame.height + m;
  };
  const size = (d) => {
    const b = box([d]);
    return Math.max(b.x1 - b.x0, b.y1 - b.y0);
  };
  // small things slip and wobble less than big ones, or they would fall apart
  const slipped = (d, body, amount = slip) => {
    const by = Math.min(amount, size(d) / 22) * (0.4 + rand() * 0.6);
    const a = rand() * Math.PI * 2;
    return `<g transform="translate(${r1(Math.cos(a) * by)} ${r1(Math.sin(a) * by)})">${body}</g>`;
  };

  // one sketched stroke: it wavers, and its ends land wherever the hand stopped
  const stroke = (pts, { w, taper = 'soft', sway = wobble, reach = 5 }) => {
    if (pts.length < 2) return '';
    let run = pts;
    const len = pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
    const by = Math.min(reach, len / 9);
    if (by > 0.8 && run.length >= 4) {
      const ext = (a, b, k) => {
        const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
        return [a[0] + ((a[0] - b[0]) / l) * k, a[1] + ((a[1] - b[1]) / l) * k];
      };
      const head = (rand() * 1.5 - 0.35) * by;
      const tail = (rand() * 1.5 - 0.35) * by;
      run = [...(head > 0 ? [ext(run[0], run[2], head)] : []), ...run, ...(tail > 0 ? [ext(run[run.length - 1], run[run.length - 3], tail)] : [])];
    }
    return strokeShape(run, { w, taper, rand, wander: Math.min(sway, 0.35 + len / 70) });
  };

  const art = {
    ink,
    paper,
    rand,

    defs() {
      return `<defs>
  <filter id="${id('edge')}" x="-6%" y="-6%" width="112%" height="112%">
    <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="2" seed="${seed}" result="w"/>
    <feDisplacementMap in="SourceGraphic" in2="w" scale="6" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
</defs>`;
    },

    /** Flat colour with a wavering edge, sitting a little off its outline. */
    fill(d, color, { under = true, opacity = 1, overlay = '' } = {}) {
      if (!fills || hidden(d)) return '';
      const o = under ? opacity : opacity * 0.9;
      return slipped(d, `<g filter="url(#${id('edge')})"${o < 1 ? ` opacity="${o.toFixed(2)}"` : ''}>${bounds([d], 14)}<path d="${d}" fill="${color}"/>${overlay}</g>`);
    },

    marker(d, color, opts) {
      return art.fill(d, color, opts);
    },

    /** Shadows are a few quick pencil strokes rather than tone. */
    hatch(d, { angle = 40, gap = 7, w = 1, opacity = 1 } = {}) {
      if (hidden(d)) return '';
      const shapes = hatchLines(d, { angle, gap: gap * 1.7, rand, inset: 2 })
        .map(([p, q]) => stroke(linePts(p, q, (rand() - 0.5) * 2.4), { w: w * (0.7 + rand() * 0.5), taper: 'both', sway: 1 }))
        .join(' ');
      return shapes ? `<path d="${shapes}" fill="${ink}" opacity="${Math.min(0.75, opacity).toFixed(2)}"/>` : '';
    },

    crayon() {
      return '';
    },

    /** Hand-dabbed dots across a shape, no two quite the same. */
    dots(d, color, { size = 22, r = 3.2, opacity = 1 } = {}) {
      if (!fills || hidden(d)) return '';
      const b = box([d]);
      let body = '';
      let row = 0;
      for (let y = b.y0 - size; y < b.y1 + size; y += size / 2, row++) {
        for (let x = b.x0 - size + (row % 2 ? size / 2 : 0); x < b.x1 + size; x += size) {
          const rx = r * (0.8 + rand() * 0.4);
          body += `<ellipse cx="${r1(x + (rand() - 0.5) * size * 0.22)}" cy="${r1(y + (rand() - 0.5) * size * 0.22)}" rx="${r1(rx)}" ry="${r1(rx * (0.8 + rand() * 0.4))}"/>`;
        }
      }
      const clip = id(`dots${clips++}`);
      return `<clipPath id="${clip}"><path d="${d}"/></clipPath><g clip-path="url(#${clip})" fill="${color}"${opacity < 1 ? ` opacity="${opacity}"` : ''}>${body}</g>`;
    },

    dashed(d, { w = 1.3, on = 9, off = 7, color = ink } = {}) {
      if (hidden(d)) return '';
      const out = [];
      for (const sub of flatten(d, 2)) {
        let run = [];
        let left = on * (0.6 + rand() * 0.8);
        let drawing = true;
        for (let i = 1; i < sub.pts.length; i++) {
          const a = sub.pts[i - 1];
          const b = sub.pts[i];
          if (drawing) run.push(...(run.length ? [b] : [a, b]));
          left -= Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (left <= 0) {
            if (drawing && run.length > 1) out.push(strokeShape(run, { w, taper: 'soft', rand, wander: 0.6 }));
            run = [];
            drawing = !drawing;
            left = (drawing ? on : off) * (0.6 + rand() * 0.8);
          }
        }
      }
      return out.length ? `<path d="${out.join(' ')}" fill="${color}"/>` : '';
    },

    flat(d, color, opacity = 1) {
      if (!fills) return '';
      return `<path d="${d}" fill="${color}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
    },

    /** A single line. Pen-black lines become pencil-brown; coloured strokes keep their colour. */
    line(d, { w = lineWidth, taper = 'both', color, opacity = 1, strong = false } = {}) {
      if (hidden(d)) return '';
      const col = color || (strong ? mix(ink, '#3b2a21', 0.45) : ink);
      const width = color ? w : Math.max(0.9, Math.min(w, lineWidth * 2.2));
      const shapes = flatten(d)
        .map((sub) => stroke(sub.pts, { w: width, taper, reach: color ? 0 : 3 }))
        .join(' ');
      return `<path d="${shapes}" fill="${col}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
    },

    /**
     * The edge of a shape as separate sketched strokes. Each one starts and
     * stops on its own, so corners cross or leave a gap, and now and then a
     * line is gone over twice.
     */
    outline(d, { w = lineWidth, maxLen = 260, strong = false, color } = {}) {
      if (hidden(d)) return '';
      const width = Math.max(0.9, Math.min(w, lineWidth * 1.2)) * (strong ? 1.15 : 1);
      const out = [];
      for (const sub of flatten(d)) {
        for (const run of splitRuns(sub.pts, sub.closed, rand, maxLen)) {
          out.push(stroke(run, { w: width * (0.8 + rand() * 0.4) }));
          if (rand() < 0.16 && run.length > 12) {
            // a second pass, slightly off the first
            const dx = (rand() - 0.5) * 3;
            const dy = (rand() - 0.5) * 3;
            const part = run.slice(Math.floor(run.length * rand() * 0.3), Math.ceil(run.length * (0.6 + rand() * 0.4))).map((p) => [p[0] + dx, p[1] + dy]);
            out.push(stroke(part, { w: width * 0.7, taper: 'both' }));
          }
        }
      }
      return `<path d="${out.join(' ')}" fill="${color || (strong ? mix(ink, '#3b2a21', 0.45) : ink)}"/>`;
    },

    shape(d, color, opts = {}) {
      const { line = true, lineD = d, lw = lineWidth, strong = false } = opts;
      return art.fill(d, color, opts) + (line ? art.outline(lineD, { w: lw, strong }) : '');
    },
  };
  return art;
}
