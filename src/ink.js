// ink.js
// An ink-and-marker drawing style for SVG.
//
//   ink     pen strokes that swell and taper, built as filled shapes
//   outline a shape's edge drawn as several separate strokes, the way a hand
//           lifts the pen at corners, heavier on the shadow side
//   wash    marker / watercolour fill: uneven coverage, faint streaks and a
//           darker rim where the pigment pools. No gradients.
//   marker  broad marker strokes laid side by side, darker where two overlap
//   hatch   parallel pen strokes for shadows
//   crayon  waxy scribbled strokes with paper grain showing through
//
// Everything is driven by `seed`, so the same drawing can be redrawn slightly
// differently for each frame of an animation.

import { mix, multiply } from './crayon.js';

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
export function splitRuns(pts, closed, rand, maxLen) {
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


/** A straight run of points from p to q with a very slight bow, ready for strokeShape. */
export function linePts(p, q, bow = 0) {
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
  const n = Math.max(3, Math.ceil(len / 5));
  const nx = -(q[1] - p[1]) / len;
  const ny = (q[0] - p[0]) / len;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const b = Math.sin(Math.PI * t) * bow;
    pts.push([p[0] + (q[0] - p[0]) * t + nx * b, p[1] + (q[1] - p[1]) * t + ny * b]);
  }
  return pts;
}

/**
 * Parallel lines across a closed shape, cut to the parts that lie inside it.
 * Returns [[x1, y1], [x2, y2]] pieces. Lines are unevenly spaced and never quite parallel.
 */
export function hatchLines(d, { angle = 40, gap = 7, rand = Math.random, jitter = 0.35, inset = 2 } = {}) {
  const a = (angle * Math.PI) / 180;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const vx = -uy;
  const vy = ux;
  let lo = Infinity;
  let hi = -Infinity;
  const polys = flatten(d, 4).map((sub) =>
    sub.pts.map(([x, y]) => {
      const v = x * vx + y * vy;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
      return [x * ux + y * uy, v];
    }),
  );
  const out = [];
  for (let c = lo + gap * (0.3 + rand() * 0.5); c < hi; c += gap * (1 - jitter + rand() * 2 * jitter)) {
    const hits = [];
    for (const pts of polys) {
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const q = pts[(i + 1) % pts.length];
        if (p[1] < c !== q[1] < c) hits.push(p[0] + ((c - p[1]) / (q[1] - p[1])) * (q[0] - p[0]));
      }
    }
    hits.sort((m, n) => m - n);
    for (let i = 0; i + 1 < hits.length; i += 2) {
      const u0 = hits[i] + inset * (rand() * 1.6 - 0.3);
      const u1 = hits[i + 1] - inset * (rand() * 1.6 - 0.3);
      if (u1 - u0 < 3) continue;
      const lean = (rand() - 0.5) * gap * 0.45;
      out.push([
        [u0 * ux + c * vx, u0 * uy + c * vy],
        [u1 * ux + (c + lean) * vx, u1 * uy + (c + lean) * vy],
      ]);
    }
  }
  return out;
}

/**
 * A camera: maps "room" coordinates onto the 1920 x 1080 frame.
 * Shapes are moved and scaled as path data, so the pen and the marker keep
 * their real width however close the camera is, the way a close-up would be
 * redrawn by hand rather than enlarged.
 */
export function camera({ cx = 960, cy = 540, zoom = 1, width = 1920, height = 1080 } = {}) {
  const px = (x) => width / 2 + (x - cx) * zoom;
  const py = (y) => height / 2 + (y - cy) * zoom;
  const PAIR = /(-?\d+(?:\.\d+)?)[ ,]+(-?\d+(?:\.\d+)?)/g;
  return {
    zoom,
    width,
    height,
    x: px,
    y: py,
    len: (n) => n * zoom,
    T: (d) => d.replace(PAIR, (_, x, y) => `${r1(px(parseFloat(x)))} ${r1(py(parseFloat(y)))}`),
  };
}

/** Build one drawing "kit". */
export function makeInk({ prefix, seed = 1, paper = '#fbf5e6', ink = '#1f1613', lineWidth = 2.1, frame = null, slip = 0 } = {}) {
  const rand = rng(seed * 7919 + 13);
  const id = (name) => `${prefix}-${name}`;
  const slants = [38, 52, 28, 46, 60, 34];
  let count = 0;
  const light = [0.45, 0.89]; // lines get heavier where the edge faces down and to the right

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
  // with a `frame`, anything that falls completely outside the picture is skipped
  const hidden = (d) => {
    if (!frame) return false;
    const b = box([d]);
    const m = 30;
    return b.x1 < -m || b.y1 < -m || b.x0 > frame.width + m || b.y0 > frame.height + m;
  };
  let clips = 0;
  // `slip` lets the colour sit a touch off its outline, as hand colouring does
  const slipped = (body) => {
    if (!slip || !body) return body;
    const a = rand() * Math.PI * 2;
    const by = slip * (0.35 + rand() * 0.65);
    return `<g transform="translate(${r1(Math.cos(a) * by)} ${r1(Math.sin(a) * by)})">${body}</g>`;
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
  <filter id="${id('crayon')}" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${seed + 9}" result="g"/>
    <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  6 0 0 0 -2.35" result="holes"/>
    <feComposite in="SourceGraphic" in2="holes" operator="in" result="tex"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="${seed + 23}" result="w"/>
    <feDisplacementMap in="tex" in2="w" scale="2.6" xChannelSelector="R" yChannelSelector="G"/>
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
      if (hidden(d)) return '';
      let s = '';
      if (under) s += `<g filter="url(#${id('under')})">${bounds([d], 14)}<path d="${d}" fill="${mix(color, paper, tint)}"/></g>`;
      s += washed('wash', d, `<g opacity="${opacity}"><path d="${d}" fill="${color}"/>${overlay}</g>`);
      return slipped(s);
    },

    /**
     * Broad marker strokes laid side by side across a shape. Where two strokes
     * overlap the colour is deeper; where they miss, the pale first coat shows.
     *   angle  direction of the strokes, in degrees
     *   band   width of the marker tip
     *   loose  how often a stroke misses its neighbour (0 to 1)
     *   deepen how much richer the colour gets where the coats build up
     */
    marker(d, color, { angle = 82, band = 46, opacity = 0.8, under = true, tint = 0.3, loose = 0.12, overlay = '', deepen = 0.3 } = {}) {
      if (hidden(d)) return '';
      const b = box([d]);
      const cx = (b.x0 + b.x1) / 2;
      const cy = (b.y0 + b.y1) / 2;
      const R = Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 2 + 12;
      const a = (angle * Math.PI) / 180;
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      const P = (along, across) => `${r1(cx + ux * along - uy * across)} ${r1(cy + uy * along + ux * across)}`;
      let bands = '';
      let off = -R;
      while (off < R) {
        const w = band * (0.8 + rand() * 0.45);
        const n = 5;
        const left = [];
        const right = [];
        for (let i = 0; i <= n; i++) {
          const t = -R + (2 * R * i) / n;
          left.push(P(t, off + (rand() - 0.5) * band * 0.08));
          right.push(P(t, off + w + (rand() - 0.5) * band * 0.08));
        }
        bands += `<path d="M ${left.join(' L ')} L ${right.reverse().join(' L ')} Z" opacity="${(opacity * (0.86 + rand() * 0.2)).toFixed(2)}"/>`;
        off += w + band * (rand() < loose ? 0.03 + rand() * 0.05 : -(0.05 + rand() * 0.13));
      }
      const clip = id(`clip${clips++}`);
      return slipped(
        `<clipPath id="${clip}"><path d="${d}"/></clipPath>` +
          `<g filter="url(#${id('under')})">${bounds([d], 14)}` +
          (under ? `<path d="${d}" fill="${mix(color, paper, tint)}"/>` : '') +
          `<g clip-path="url(#${clip})"><g fill="${mix(color, multiply(color, color), deepen)}">${bands}</g>${overlay}</g></g>`,
      );
    },

    /** Parallel pen strokes inside a shape, for shadows. */
    hatch(d, { angle = 40, gap = 7, w = 1.1, color = ink, opacity = 1, taper = 'both', inset = 2 } = {}) {
      if (hidden(d)) return '';
      const shapes = hatchLines(d, { angle, gap, rand, inset })
        .map(([p, q]) => strokeShape(linePts(p, q, (rand() - 0.5) * 1.6), { w: w * (0.75 + rand() * 0.5), taper, rand, wander: 0.35 }))
        .join(' ');
      return shapes ? `<path d="${shapes}" fill="${color}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>` : '';
    },

    /** Waxy crayon scribbled across a shape, with the paper grain showing through. */
    crayon(d, color, { angle = 40, gap = 5, w = 3.4, opacity = 0.8 } = {}) {
      if (hidden(d)) return '';
      const lines = hatchLines(d, { angle, gap, rand, inset: 1.5 })
        .map(([p, q]) => `M ${r1(p[0])} ${r1(p[1])} L ${r1(q[0])} ${r1(q[1])}`)
        .join(' ');
      if (!lines) return '';
      return `<g filter="url(#${id('crayon')})" opacity="${opacity}">${bounds([d], 14)}<path d="${lines}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/></g>`;
    },

    /** Hand-dabbed polka dots across a shape: a loose staggered grid, no two dots the same. */
    dots(d, color, { size = 22, r = 3.2, opacity = 1, waxy = false } = {}) {
      if (hidden(d)) return '';
      const b = box([d]);
      let s = '';
      let row = 0;
      for (let y = b.y0 - size; y < b.y1 + size; y += size / 2, row++) {
        for (let x = b.x0 - size + (row % 2 ? size / 2 : 0); x < b.x1 + size; x += size) {
          const rx = r * (0.82 + rand() * 0.36);
          const ry = rx * (0.8 + rand() * 0.4);
          s += `<ellipse cx="${r1(x + (rand() - 0.5) * size * 0.2)}" cy="${r1(y + (rand() - 0.5) * size * 0.2)}" rx="${r1(rx)}" ry="${r1(ry)}"/>`;
        }
      }
      const clip = id(`clip${clips++}`);
      const body = waxy ? `<g filter="url(#${id('crayon')})">${bounds([d], 14)}${s}</g>` : s;
      return `<clipPath id="${clip}"><path d="${d}"/></clipPath><g clip-path="url(#${clip})" fill="${color}"${opacity < 1 ? ` opacity="${opacity}"` : ''}>${body}</g>`;
    },

    /** A broken line of short pen dashes along a path (stitching, dotted borders). */
    dashed(d, { w = 1.4, on = 9, off = 7, color = ink, opacity = 1 } = {}) {
      if (hidden(d)) return '';
      const out = [];
      for (const sub of flatten(d, 2)) {
        let run = [];
        let left = on * (0.6 + rand() * 0.8);
        let drawing = true;
        for (let i = 1; i < sub.pts.length; i++) {
          const a = sub.pts[i - 1];
          const b = sub.pts[i];
          if (drawing) run.push(run.length ? b : a, ...(run.length ? [] : [b]));
          left -= Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (left <= 0) {
            if (drawing && run.length > 1) out.push(strokeShape(run, { w: w * (0.8 + rand() * 0.4), taper: 'soft', rand, wander: 0.3 }));
            run = [];
            drawing = !drawing;
            left = (drawing ? on : off) * (0.6 + rand() * 0.8);
          }
        }
        if (drawing && run.length > 1) out.push(strokeShape(run, { w, taper: 'soft', rand, wander: 0.3 }));
      }
      return out.length ? `<path d="${out.join(' ')}" fill="${color}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>` : '';
    },

    /** A flat patch with no texture (eyes, small highlights). */
    flat(d, color, opacity = 1) {
      return `<path d="${d}" fill="${color}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
    },

    /** One pen stroke along a path. taper: both | end | start | soft | none */
    line(d, { w = lineWidth, taper = 'both', color = ink, wander = 0.5, opacity = 1 } = {}) {
      if (hidden(d)) return '';
      const shapes = flatten(d)
        .map((sub) => strokeShape(sub.pts, { w, taper, rand, wander }))
        .join(' ');
      return `<path d="${shapes}" fill="${color}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
    },

    /**
     * The edge of a shape, drawn as several strokes with a lift of the pen at each corner.
     *   over  how far each stroke runs past its corner, the way quick ruled lines cross
     */
    outline(d, { w = lineWidth, color = ink, maxLen = 150, wander = 0.45, over = 0 } = {}) {
      if (hidden(d)) return '';
      const stretch = (run) => {
        if (!over || run.length < 4) return run;
        const ext = (a, b) => {
          const len = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
          const by = over * (0.4 + rand() * 0.9);
          return [a[0] + ((a[0] - b[0]) / len) * by, a[1] + ((a[1] - b[1]) / len) * by];
        };
        return [ext(run[0], run[2]), ...run, ext(run[run.length - 1], run[run.length - 3])];
      };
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
          out.push(strokeShape(stretch(run), { w: w * (0.85 + rand() * 0.35), taper: 'soft', rand, wander, weight: sub.closed ? weight : undefined }));
        }
      }
      return `<path d="${out.join(' ')}" fill="${color}"/>`;
    },

    /** Fill plus outline. `lineD` lets the outline follow a different (for example open) path. */
    shape(d, color, opts = {}) {
      const { line = true, lineD = d, lw = lineWidth, over = 0, marker = false } = opts;
      return (marker ? art.marker(d, color, opts) : art.fill(d, color, opts)) + (line ? art.outline(lineD, { w: lw, over }) : '');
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
