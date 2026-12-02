// ink.js
// An ink-and-marker drawing style for SVG.
//
//   ink     pen strokes that swell and taper, built as filled shapes
//   outline a shape's edge drawn as several separate strokes, the way a hand
//           lifts the pen at corners, heavier on the shadow side
//   wash    marker / watercolour fill: uneven coverage, faint streaks and a
//           darker rim where the pigment pools. No gradients.
//
// Everything is driven by `seed`, so the same drawing can be redrawn slightly
// differently for each frame of an animation.

import { mix } from './crayon.js';

const r1 = (n) => Math.round(n * 10) / 10;

/** Small seeded random number generator (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth 1-D noise in [-1, 1] made from a few sine waves with random phases. */
function wave(rand) {
  const parts = [1, 2.3, 4.1].map((f) => [f, rand() * Math.PI * 2]);
  return (s) => parts.reduce((sum, [f, ph], i) => sum + Math.sin(s * f + ph) / (i + 1), 0) / 1.83;
}

/** Turn an absolute M/L/C/Q/Z path into lists of evenly spaced points. */
export function flatten(d, step = 2.5) {
  const tokens = d.match(/[MLCQZ]|-?\d*\.?\d+/gi) || [];
  const subs = [];
  let cur = null;
  let cmd = null;
  let p = [0, 0];
  let i = 0;
  const num = () => parseFloat(tokens[i++]);
  const curveTo = (fn, approxLen) => {
    const n = Math.max(4, Math.ceil(approxLen / step));
    for (let k = 1; k <= n; k++) cur.pts.push(fn(k / n));
  };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  while (i < tokens.length) {
    if (/[MLCQZ]/i.test(tokens[i])) {
      cmd = tokens[i++].toUpperCase();
      if (cmd === 'Z') {
        if (cur) {
          const first = cur.pts[0];
          if (dist(p, first) > step) curveTo((t) => [p[0] + (first[0] - p[0]) * t, p[1] + (first[1] - p[1]) * t], dist(p, first));
          cur.closed = true;
          p = first;
        }
        continue;
      }
    }
    if (cmd === 'M') {
      p = [num(), num()];
      cur = { pts: [p], closed: false };
      subs.push(cur);
      cmd = 'L';
    } else if (cmd === 'L') {
      const q = [num(), num()];
      const a = p;
      curveTo((t) => [a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t], dist(a, q));
      p = q;
    } else if (cmd === 'C') {
      const a = p;
      const b = [num(), num()];
      const c = [num(), num()];
      const e = [num(), num()];
      curveTo((t) => {
        const u = 1 - t;
        return [
          u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * e[0],
          u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * e[1],
        ];
      }, dist(a, b) + dist(b, c) + dist(c, e));
      p = e;
    } else if (cmd === 'Q') {
      const a = p;
      const b = [num(), num()];
      const e = [num(), num()];
      curveTo((t) => {
        const u = 1 - t;
        return [u * u * a[0] + 2 * u * t * b[0] + t * t * e[0], u * u * a[1] + 2 * u * t * b[1] + t * t * e[1]];
      }, dist(a, b) + dist(b, e));
      p = e;
    } else {
      i++;
    }
  }
  return subs;
}

function lengths(pts) {
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return L;
}

function normals(pts) {
  return pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const len = Math.hypot(tx, ty) || 1;
    return [-ty / len, tx / len];
  });
}

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// how a stroke's width behaves along its length: [start taper length, start width, end taper length, end width]
const TAPERS = {
  both: [0.4, 0.08, 0.45, 0.06],
  end: [0.1, 0.55, 0.65, 0.05],
  start: [0.65, 0.05, 0.1, 0.55],
  soft: [0.18, 0.45, 0.18, 0.45],
  none: [0.05, 0.8, 0.05, 0.8],
};

/**
 * One pen stroke along a list of points, returned as a closed path to fill.
 * The stroke wanders very slightly and its width breathes, like a real line.
 */
export function strokeShape(pts, { w = 2, taper = 'both', rand = Math.random, wander = 0.5, weight } = {}) {
  if (pts.length < 2) return '';
  const L = lengths(pts);
  const total = L[L.length - 1] || 1;
  const nrm = normals(pts);
  const [ts, ms, te, me] = TAPERS[taper] || TAPERS.both;
  const breathe = wave(rand);
  const drift = wave(rand);
  const left = [];
  const right = [];
  pts.forEach((p, i) => {
    const t = L[i] / total;
    const profile = (ms + (1 - ms) * smooth(t / ts)) * (me + (1 - me) * smooth((1 - t) / te));
    let width = w * profile * (1 + 0.16 * breathe(L[i] / 26));
    if (weight) width *= weight(nrm[i], p);
    const off = wander * drift(L[i] / 34);
    const cx = p[0] + nrm[i][0] * off;
    const cy = p[1] + nrm[i][1] * off;
    left.push([cx + (nrm[i][0] * width) / 2, cy + (nrm[i][1] * width) / 2]);
    right.push([cx - (nrm[i][0] * width) / 2, cy - (nrm[i][1] * width) / 2]);
  });
  const all = left.concat(right.reverse());
  return 'M ' + all.map((p) => `${r1(p[0])} ${r1(p[1])}`).join(' L ') + ' Z';
}

/** Split a point list where the direction turns sharply, and where a run gets long. */
function splitRuns(pts, closed, rand, maxLen) {
  const L = lengths(pts);
  const cuts = [0];
  let lastCut = 0;
  let limit = maxLen * (0.7 + rand() * 0.6);
  const span = 4;
  for (let i = span; i < pts.length - span; i++) {
    const a = pts[i - span];
    const b = pts[i];
    const c = pts[i + span];
    const ang = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]));
    const turn = Math.min(ang, Math.PI * 2 - ang);
    const corner = turn > 0.75 && L[i] - L[lastCut] > 14;
    if (corner || L[i] - L[lastCut] > limit) {
      cuts.push(i);
      lastCut = i;
      limit = maxLen * (0.7 + rand() * 0.6);
      i += span;
    }
  }
  cuts.push(pts.length - 1);
  const runs = [];
  for (let k = 0; k < cuts.length - 1; k++) {
    // neighbouring strokes overlap by a couple of points so the line stays joined
    const from = Math.max(0, cuts[k] - (k === 0 ? 0 : 2));
    const to = Math.min(pts.length - 1, cuts[k + 1] + 2);
    if (to - from >= 2) runs.push(pts.slice(from, to + 1));
  }
  return runs;
}

/** Build one drawing "kit". */
export function makeInk({ prefix, seed = 1, paper = '#fbf5e6', ink = '#1f1613', lineWidth = 2.1 } = {}) {
  const rand = rng(seed * 7919 + 13);
  const id = (name) => `${prefix}-${name}`;
  const slants = [38, 52, 28, 46, 60, 34];
  let count = 0;
  const light = [0.45, 0.89]; // lines get heavier where the edge faces down and to the right

  const bounds = (paths, pad) => {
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
    return `<rect x="${r1(x0 - pad)}" y="${r1(y0 - pad)}" width="${r1(x1 - x0 + pad * 2)}" height="${r1(y1 - y0 + pad * 2)}" fill="none"/>`;
  };
  // fills are filtered inside a turned copy of the page, so the marker streaks slant
  const washed = (filter, d, body) => {
    const angle = slants[count++ % slants.length];
    return `<g transform="rotate(${-angle})"><g filter="url(#${id(filter)})"><g transform="rotate(${angle})">${bounds([d], 14)}${body}</g></g></g>`;
  };

  const art = {
    ink,
    paper,
    rand,

    defs() {
      return `<defs>
  <filter id="${id('under')}" x="-6%" y="-6%" width="112%" height="112%">
    <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="${seed}" result="w"/>
    <feDisplacementMap in="SourceGraphic" in2="w" scale="3.4" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <filter id="${id('wash')}" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="3" seed="${seed + 2}" result="blot"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.03 0.42" numOctaves="2" seed="${seed + 6}" result="streak"/>
    <feComposite in="blot" in2="streak" operator="arithmetic" k1="0" k2="0.55" k3="0.45" k4="0" result="mixed"/>
    <feColorMatrix in="mixed" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.4 0 0 0 -0.95" result="cover"/>
    <feComposite in="SourceGraphic" in2="cover" operator="in" result="washed"/>
    <feMorphology in="SourceAlpha" operator="erode" radius="1.4" result="inner"/>
    <feGaussianBlur in="inner" stdDeviation="1.7" result="innerSoft"/>
    <feComposite in="SourceGraphic" in2="innerSoft" operator="out" result="rim"/>
    <feColorMatrix in="rim" type="matrix" values="0.72 0 0 0 0  0 0.72 0 0 0  0 0 0.72 0 0  0 0 0 0.5 0" result="rimDark"/>
    <feMerge result="both"><feMergeNode in="washed"/><feMergeNode in="rimDark"/></feMerge>
    <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="${seed}" result="w"/>
    <feDisplacementMap in="both" in2="w" scale="3.4" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
</defs>`;
    },

    /**
     * A marker / watercolour fill with no outline.
     *   under    false lets what is behind show through the uneven wash
     *   overlay  extra svg inside the wash (dots, stripes)
     *   tint     how pale the underpaint is (0 = same colour, 1 = paper)
     */
    fill(d, color, { under = true, overlay = '', tint = 0.32, opacity = 1 } = {}) {
      let s = '';
      if (under) s += `<g filter="url(#${id('under')})">${bounds([d], 14)}<path d="${d}" fill="${mix(color, paper, tint)}"/></g>`;
      s += washed('wash', d, `<g opacity="${opacity}"><path d="${d}" fill="${color}"/>${overlay}</g>`);
      return s;
    },

    /** A flat patch with no texture (eyes, small highlights). */
    flat(d, color, opacity = 1) {
      return `<path d="${d}" fill="${color}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
    },

    /** One pen stroke along a path. taper: both | end | start | soft | none */
    line(d, { w = lineWidth, taper = 'both', color = ink, wander = 0.5, opacity = 1 } = {}) {
      const shapes = flatten(d)
        .map((sub) => strokeShape(sub.pts, { w, taper, rand, wander }))
        .join(' ');
      return `<path d="${shapes}" fill="${color}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
    },

    /** The edge of a shape, drawn as several strokes with a lift of the pen at each corner. */
    outline(d, { w = lineWidth, color = ink, maxLen = 150 } = {}) {
      const out = [];
      for (const sub of flatten(d)) {
        const pts = sub.pts;
        // rough centre, to tell which way "outwards" is
        const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
        const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        const weight = (n, p) => {
          const outward = n[0] * (p[0] - cx) + n[1] * (p[1] - cy) >= 0 ? 1 : -1;
          const facing = outward * (n[0] * light[0] + n[1] * light[1]);
          return 0.82 + 0.5 * Math.max(0, facing);
        };
        for (const run of splitRuns(pts, sub.closed, rand, maxLen)) {
          out.push(strokeShape(run, { w: w * (0.85 + rand() * 0.35), taper: 'soft', rand, wander: 0.45, weight: sub.closed ? weight : undefined }));
        }
      }
      return `<path d="${out.join(' ')}" fill="${color}"/>`;
    },

    /** Fill plus outline. `lineD` lets the outline follow a different (for example open) path. */
    shape(d, color, opts = {}) {
      const { line = true, lineD = d, lw = lineWidth } = opts;
      return art.fill(d, color, opts) + (line ? art.outline(lineD, { w: lw }) : '');
    },
  };
  return art;
}

/** Part of a cubic curve between t0 and t1, as [x0,y0,x1,y1,x2,y2,x3,y3]. */
export function subCurve(c, t0, t1) {
  const at = (t) => {
    const u = 1 - t;
    return [
      u * u * u * c[0] + 3 * u * u * t * c[2] + 3 * u * t * t * c[4] + t * t * t * c[6],
      u * u * u * c[1] + 3 * u * u * t * c[3] + 3 * u * t * t * c[5] + t * t * t * c[7],
    ];
  };
  const tan = (t) => {
    const u = 1 - t;
    return [
      3 * u * u * (c[2] - c[0]) + 6 * u * t * (c[4] - c[2]) + 3 * t * t * (c[6] - c[4]),
      3 * u * u * (c[3] - c[1]) + 6 * u * t * (c[5] - c[3]) + 3 * t * t * (c[7] - c[5]),
    ];
  };
  const k = (t1 - t0) / 3;
  const a = at(t0);
  const b = at(t1);
  const ta = tan(t0);
  const tb = tan(t1);
  return [a[0], a[1], a[0] + ta[0] * k, a[1] + ta[1] * k, b[0] - tb[0] * k, b[1] - tb[1] * k, b[0], b[1]];
}

export const curvePath = (c) => `M ${r1(c[0])} ${r1(c[1])} C ${r1(c[2])} ${r1(c[3])} ${r1(c[4])} ${r1(c[5])} ${r1(c[6])} ${r1(c[7])}`;
