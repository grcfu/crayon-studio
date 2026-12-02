// type.js
// DM Sans Bold, measured, so text can be laid out without a browser.
// Widths are in ems (multiply by the font size).

export const FONT = 'DM Sans, Helvetica, Arial, sans-serif';

const WIDTHS = {
  a: 0.582, b: 0.656, c: 0.605, d: 0.656, e: 0.602, f: 0.363, g: 0.596, h: 0.614, i: 0.272, j: 0.272, k: 0.578, l: 0.265, m: 0.943,
  n: 0.614, o: 0.608, p: 0.656, q: 0.656, r: 0.401, s: 0.529, t: 0.426, u: 0.614, v: 0.559, w: 0.81, x: 0.571, y: 0.603, z: 0.483,
  0: 0.712, 1: 0.351, 2: 0.571, 3: 0.598, 4: 0.647, 5: 0.621, 6: 0.634, 7: 0.534, 8: 0.632, 9: 0.634,
  ' ': 0.234, '.': 0.247, ',': 0.24, '!': 0.302, '?': 0.529, "'": 0.195, '&': 0.778, '-': 0.576, ':': 0.249, '+': 0.579, '#': 0.867,
  '@': 1.052, '/': 0.426, '(': 0.403, ')': 0.403,
};

/** How wide a piece of lowercase text is at a given size. */
export function textWidth(text, size) {
  let w = 0;
  for (const ch of text.toLowerCase()) w += WIDTHS[ch] ?? 0.6;
  return w * size;
}

/** The largest size (up to `max`) at which the text still fits in `width`. */
export function fitText(text, width, max) {
  const natural = textWidth(text, 1) || 1;
  return Math.min(max, width / natural);
}

export function escapeXml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Text drawn on a surface that is lying at an angle to the camera.
 * `pt(x, y)` turns a point on that surface into a point on the frame; three
 * of them give the matrix that puts the letters on the same slant.
 */
export function textAt(pt, x, y, size, text, { fill = '#2f1f14', anchor = 'middle', weight = 700, opacity = 1 } = {}) {
  if (!text) return '';
  const u = Math.max(1, size);
  const o = pt(x, y);
  const a = pt(x + u, y);
  const b = pt(x, y + u);
  const m = [(a[0] - o[0]) / u, (a[1] - o[1]) / u, (b[0] - o[0]) / u, (b[1] - o[1]) / u, o[0], o[1]];
  return `<g transform="matrix(${m.map((n) => n.toFixed(4)).join(' ')})"><text x="0" y="0" text-anchor="${anchor}" font-family="${FONT}" font-weight="${weight}" font-size="${size}" fill="${fill}"${opacity < 1 ? ` opacity="${opacity}"` : ''}>${escapeXml(text)}</text></g>`;
}
