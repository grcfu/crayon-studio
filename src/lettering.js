// lettering.js
// Hand lettering: each lowercase letter is a few pen strokes, drawn with the
// loose pen so no two are quite alike. The shapes sit close to DM Sans —
// round bowls, simple stems — but they are drawn, not typed.
//
// Letters live in a 100-unit box: baseline at 100, x-height at 30,
// ascenders from 0, descenders to 135. Each entry: strokes + advance width.

const A = {
  a: { s: ['M 70 65 C 70 45 55 30 35 30 C 15 30 0 45 0 65 C 0 85 15 100 35 100 C 55 100 70 85 70 65', 'M 70 32 L 70 100'], w: 82 },
  b: { s: ['M 0 0 L 0 100', 'M 0 65 C 0 45 15 30 35 30 C 55 30 70 45 70 65 C 70 85 55 100 35 100 C 15 100 0 85 0 65'], w: 82 },
  c: { s: ['M 64 46 C 57 36 47 30 35 30 C 15 30 0 45 0 65 C 0 85 15 100 35 100 C 47 100 57 94 64 84'], w: 74 },
  d: { s: ['M 70 0 L 70 100', 'M 70 65 C 70 45 55 30 35 30 C 15 30 0 45 0 65 C 0 85 15 100 35 100 C 55 100 70 85 70 65'], w: 82 },
  e: { s: ['M 2 62 L 67 62 C 67 43 54 30 35 30 C 15 30 0 45 0 65 C 0 85 15 100 35 100 C 47 100 57 95 63 87'], w: 78 },
  f: { s: ['M 46 2 C 31 2 23 12 23 28 L 23 100', 'M 2 38 L 50 38'], w: 56 },
  g: { s: ['M 70 65 C 70 45 55 30 35 30 C 15 30 0 45 0 65 C 0 85 15 100 35 100 C 55 100 70 85 70 65', 'M 70 32 L 70 110 C 70 129 57 137 40 134'], w: 82 },
  h: { s: ['M 0 0 L 0 100', 'M 0 46 C 8 34 19 30 31 30 C 51 30 61 42 61 59 L 61 100'], w: 73 },
  i: { s: ['M 9 32 L 9 100'], dot: [9, 8], w: 30 },
  j: { s: ['M 19 32 L 19 112 C 19 129 8 137 -6 133'], dot: [19, 8], w: 36 },
  k: { s: ['M 0 0 L 0 100', 'M 50 32 L 4 73', 'M 19 60 L 54 100'], w: 66 },
  l: { s: ['M 9 0 L 9 100'], w: 30 },
  m: { s: ['M 0 32 L 0 100', 'M 0 47 C 6 36 15 30 25 30 C 40 30 46 40 46 55 L 46 100', 'M 46 51 C 51 39 60 30 71 30 C 86 30 93 41 93 56 L 93 100'], w: 105 },
  n: { s: ['M 0 32 L 0 100', 'M 0 47 C 7 35 18 30 30 30 C 50 30 60 42 60 58 L 60 100'], w: 72 },
  o: { s: ['M 70 65 C 70 45 55 30 35 30 C 15 30 0 45 0 65 C 0 85 15 100 35 100 C 55 100 70 85 70 65 Z'], w: 82 },
  p: { s: ['M 0 32 L 0 135', 'M 0 65 C 0 45 15 30 35 30 C 55 30 70 45 70 65 C 70 85 55 100 35 100 C 15 100 0 85 0 65'], w: 82 },
  q: { s: ['M 70 65 C 70 45 55 30 35 30 C 15 30 0 45 0 65 C 0 85 15 100 35 100 C 55 100 70 85 70 65', 'M 70 32 L 70 135'], w: 82 },
  r: { s: ['M 0 32 L 0 100', 'M 0 51 C 6 38 20 30 38 31'], w: 48 },
  s: { s: ['M 59 43 C 54 35 45 30 33 30 C 19 30 9 36 9 46 C 9 56 20 60 33 63 C 48 66 59 70 59 82 C 59 92 48 100 33 100 C 19 100 9 95 3 87'], w: 70 },
  t: { s: ['M 21 6 L 21 84 C 21 96 29 101 44 99', 'M 2 36 L 46 36'], w: 54 },
  u: { s: ['M 0 32 L 0 71 C 0 89 12 100 30 100 C 44 100 55 92 60 80', 'M 61 32 L 61 100'], w: 73 },
  v: { s: ['M 0 32 L 30 100 L 60 32'], w: 68 },
  w: { s: ['M 0 32 L 22 100 L 45 38 L 68 100 L 90 32'], w: 98 },
  x: { s: ['M 2 32 L 60 100', 'M 60 32 L 2 100'], w: 70 },
  y: { s: ['M 0 32 L 32 100', 'M 64 32 L 30 108 C 22 127 11 135 -2 132'], w: 70 },
  z: { s: ['M 5 32 L 60 32 L 4 100 L 62 100'], w: 72 },
  ' ': { s: [], w: 42 },
  '.': { dot: [10, 93], s: [], w: 28 },
  '!': { s: ['M 9 2 L 9 64'], dot: [9, 93], w: 28 },
};

/** How wide a piece of lettering is, in its own 100-unit terms. */
export function letteringWidth(text) {
  let w = 0;
  for (const ch of text.toLowerCase()) w += (A[ch]?.w ?? 0) + 12;
  return Math.max(0, w - 12);
}

/**
 * Draw `text` with the given pen.
 *   x, baseline  where the first letter starts
 *   size         the letter box height (ascender to baseline) in pixels
 * Unknown characters are skipped. Returns the SVG, width via letteringWidth.
 */
export function lettering(art, text, x, baseline, size, { color = '#3a2a1c', weight = 0.15 } = {}) {
  const k = size / 100;
  const out = [];
  let ax = x;
  for (const ch of text.toLowerCase()) {
    const glyph = A[ch];
    if (!glyph) continue;
    const move = (d) =>
      d.replace(/(-?\d+(?:\.\d+)?)[ ,]+(-?\d+(?:\.\d+)?)/g, (_, a, b) => `${(ax + parseFloat(a) * k).toFixed(1)} ${(baseline - 100 * k + parseFloat(b) * k).toFixed(1)}`);
    for (const strokePath of glyph.s) {
      out.push(art.line(move(strokePath), { w: size * weight, color, taper: 'none', opacity: 1 }));
    }
    if (glyph.dot) {
      const [dx, dy] = glyph.dot;
      const r = size * weight * 0.62;
      out.push(`<circle cx="${(ax + dx * k).toFixed(1)}" cy="${(baseline - 100 * k + dy * k).toFixed(1)}" r="${r.toFixed(1)}" fill="${color}"/>`);
    }
    ax += (glyph.w + 12) * k;
  }
  return out.join('\n');
}
