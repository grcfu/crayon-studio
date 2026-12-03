// thumb.js
// The thumbnail composer. Unlike the rest of the studio this one draws onto a
// canvas rather than into SVG, because photographs are the main ingredient and
// they are pixels. The pen is still the studio's own: outlines around a cut-out
// are built with ink.js's `strokeShape`, so a traced edge gets the same swelling,
// tapering line as everything else, and then it is filled as a path on canvas.
//
// Everything composes at 2560x1440 and is sent out at 1280x720. Laying the type
// down at twice the final size and shrinking it is what keeps the letters crisp
// instead of slightly soft.

import { strokeShape, rng } from './ink.js';

export const THUMB = {
  width: 2560,
  height: 1440,
  out: { width: 1280, height: 720 },
};

/**
 * Two sets of the same colours.
 *
 * `brand` is the studio's own palette, the one the intro and banner are drawn
 * in. It is soft on purpose, which is lovely at full size and weak at the
 * 320 pixels most people actually see a thumbnail at.
 *
 * `punch` keeps the same hues and pushes them: the yellow is properly
 * saturated, the navy is deeper, and white does the heavy lifting for the
 * main line. Still recognisably the same channel, but it survives being shrunk.
 */
export const PALETTES = {
  brand: {
    label: 'soft (matches the intro)',
    paper: '#fbf5e6',
    text: '#fbf5e6',
    accent: '#f6e29a',
    outline: '#1f2b4d',
    pen: '#3a2a1c',
    chip: '#fbf5e6',
    chipInk: '#6a4630',
    scrim: '#1f2b4d',
  },
  punch: {
    label: 'punchy (reads small)',
    paper: '#fbf5e6',
    text: '#ffffff',
    accent: '#ffd23f',
    outline: '#15203d',
    pen: '#15203d',
    chip: '#fffdf6',
    chipInk: '#5a3a24',
    scrim: '#0f1830',
  },
};

/**
 * Where the type starts out. These are not cages: the text can be dragged
 * anywhere afterwards. They exist so a new thumbnail begins somewhere sensible
 * instead of in the middle of your face.
 *
 * Coordinates are fractions of the frame, so they survive any canvas size.
 */
export const LAYOUTS = {
  left: { label: 'text left', main: [0.06, 0.34], chip: [0.07, 0.74], align: 'left' },
  right: { label: 'text right', main: [0.94, 0.34], chip: [0.93, 0.74], align: 'right' },
  top: { label: 'text across the top', main: [0.5, 0.17], chip: [0.5, 0.84], align: 'center' },
  bottom: { label: 'text low', main: [0.5, 0.7], chip: [0.5, 0.26], align: 'center' },
};

/**
 * YouTube covers two corners of every thumbnail: the duration badge sits in the
 * bottom right, and on anything part-watched a red progress bar runs along the
 * bottom edge. Keep words out of both.
 */
export const COVERED = {
  duration: { x: 0.78, y: 0.82, w: 0.2, h: 0.14 },
  progress: { x: 0, y: 0.955, w: 1, h: 0.045 },
};

export const FONT = "'DM Sans', 'Helvetica Neue', Helvetica, Arial, sans-serif";

/** A seeded pen, so the same thumbnail redraws with the same wobble. */
export function pen(seed = 7) {
  return rng(seed * 7919 + 13);
}

/**
 * One hand-drawn stroke along a run of points, as a canvas path.
 * `strokeShape` gives back the tapered outline of a pen stroke as SVG path
 * data, which Path2D understands directly, so the line that lands on the
 * canvas is the same line the rest of the studio draws.
 */
export function inkStroke(points, { w = 9, rand = Math.random, wander = 1.6, taper = 'both' } = {}) {
  const d = strokeShape(points, { w, rand, wander, taper });
  return d ? new Path2D(d) : null;
}

// ----------------------------------------------------------------- the type
// The words are the part that never changes. Photographs vary wildly from one
// video to the next; if the lettering also wandered, a channel page would look
// like twelve unrelated videos. So the font, the weights, the colours and the
// outline are fixed here, and only the position and the words themselves move.

const TYPE = {
  main: { size: 0.145, line: 1.04, weight: 700, maxWidth: 0.88 },
  chip: { size: 0.052, padX: 0.4, padY: 0.28, radius: 0.5 },
};

/** Split the main line into "plain words" and the one accent word. */
export function splitAccent(text, accent) {
  const full = (text || '').trim();
  const mark = (accent || '').trim().toLowerCase();
  if (!full) return [];
  if (!mark) return [{ text: full, accent: false }];
  const low = full.toLowerCase();
  const at = low.indexOf(mark);
  if (at < 0) return [{ text: full, accent: false }];
  const parts = [];
  if (at > 0) parts.push({ text: full.slice(0, at), accent: false });
  parts.push({ text: full.slice(at, at + mark.length), accent: true });
  if (at + mark.length < full.length) parts.push({ text: full.slice(at + mark.length), accent: false });
  return parts;
}

/** How wide a run of pieces is, at a given size. */
function runWidth(ctx, pieces, size) {
  ctx.font = `${TYPE.main.weight} ${size}px ${FONT}`;
  return pieces.reduce((w, p) => w + ctx.measureText(p.text).width, 0);
}

/**
 * Lay the main line out: shrink to fit, wrap onto a second line if the words
 * allow it, and hand back the pieces with their positions so the same geometry
 * can be drawn, hit-tested for dragging, and measured for contrast.
 */
export function layoutMain(ctx, { text, accent, at, align, width, height, lines = 1 }) {
  const all = splitAccent(text, accent);
  if (!all.length) return { rows: [], box: null };
  const limit = width * TYPE.main.maxWidth;
  let size = height * TYPE.main.size;

  // break into rows first, then shrink whatever is still too wide
  const rows = lines > 1 ? wrapPieces(ctx, all, lines, size, limit) : [all];
  let widest = Math.max(...rows.map((r) => runWidth(ctx, r, size)));
  if (widest > limit) size *= limit / widest;
  widest = Math.max(...rows.map((r) => runWidth(ctx, r, size)));

  const lineHeight = size * TYPE.main.line;
  const placed = [];
  let top = at[1];
  rows.forEach((row, i) => {
    const w = runWidth(ctx, row, size);
    let x = align === 'right' ? at[0] - w : align === 'center' ? at[0] - w / 2 : at[0];
    const y = top + i * lineHeight;
    for (const piece of row) {
      ctx.font = `${TYPE.main.weight} ${size}px ${FONT}`;
      const pw = ctx.measureText(piece.text).width;
      placed.push({ ...piece, x, y, size, width: pw });
      x += pw;
    }
  });

  const left = align === 'right' ? at[0] - widest : align === 'center' ? at[0] - widest / 2 : at[0];
  return {
    rows: placed,
    size,
    box: { x: left, y: at[1] - size * 0.82, w: widest, h: lineHeight * rows.length + size * 0.2 },
  };
}

/** Break pieces across rows without splitting the accent word in half. */
function wrapPieces(ctx, pieces, lines, size, limit) {
  const words = [];
  for (const piece of pieces) {
    for (const word of piece.text.split(/(\s+)/)) {
      if (word.trim() || words.length) words.push({ text: word, accent: piece.accent });
    }
  }
  const rows = [[]];
  let w = 0;
  ctx.font = `${TYPE.main.weight} ${size}px ${FONT}`;
  for (const word of words) {
    const ww = ctx.measureText(word.text).width;
    if (w + ww > limit && rows.length < lines && word.text.trim()) {
      rows.push([]);
      w = 0;
    }
    rows[rows.length - 1].push(word);
    w += ww;
  }
  // glue neighbouring pieces of the same colour back together
  return rows.map((row) =>
    row.reduce((out, piece) => {
      const last = out[out.length - 1];
      if (last && last.accent === piece.accent) last.text += piece.text;
      else out.push({ ...piece });
      return out;
    }, []),
  );
}
