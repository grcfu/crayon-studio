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

/**
 * How the words are held against the photo behind them.
 *   none     nothing at all, so the picture has to do the work
 *   shadow   a soft darkness under the letters, readable without a hard edge
 *   outline  a drawn edge, for a photo too busy for anything else
 */
export const EDGES = {
  none: 'nothing',
  shadow: 'soft shadow',
  outline: 'outline',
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
export function layoutMain(ctx, { text, accent, at, align, width, height, lines = 1, leading = TYPE.main.line }) {
  const all = splitAccent(text, accent);
  if (!all.length) return { rows: [], box: null };
  const limit = width * TYPE.main.maxWidth;
  let size = height * TYPE.main.size;

  // break into rows first, then shrink whatever is still too wide
  const rows = lines > 1 ? wrapPieces(ctx, all, lines, size, limit) : [all];
  let widest = Math.max(...rows.map((r) => runWidth(ctx, r, size)));
  if (widest > limit) size *= limit / widest;
  widest = Math.max(...rows.map((r) => runWidth(ctx, r, size)));

  const lineHeight = size * leading;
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

// -------------------------------------------------------------- the drawing

/**
 * Shove a laid-out box back inside the frame.
 *
 * Positions are kept as offsets from whichever starting point is chosen, which
 * means changing that starting point can fling something that was dragged a
 * long way clean off the picture. Catching it here, at the moment of drawing,
 * fixes it however it got out of range.
 */
function fit(box, width, height, edge = 0.012) {
  if (!box) return [0, 0];
  const mx = width * edge;
  const my = height * edge;
  // clamp the box between the two margins, then report how far it had to move.
  // the shift has to be free to go negative, or anything flung off the right
  // or the bottom stays there
  const hold = (v, lo, hi) => (hi < lo ? lo : Math.min(Math.max(v, lo), hi));
  return [
    hold(box.x, mx, width - mx - box.w) - box.x,
    hold(box.y, my, height - my - box.h) - box.y,
  ];
}

/** The rounded sticker that carries the honest aside. */
export function layoutChip(ctx, { text, at, align, height }) {
  const line = (text || '').trim();
  if (!line) return null;
  const size = height * TYPE.chip.size;
  ctx.font = `${TYPE.main.weight} ${size}px ${FONT}`;
  const w = ctx.measureText(line).width + size * TYPE.chip.padX * 2;
  const h = size * (1 + TYPE.chip.padY * 2);
  const x = align === 'right' ? at[0] - w : align === 'center' ? at[0] - w / 2 : at[0];
  return { text: line, size, x, y: at[1], w, h, r: h * TYPE.chip.radius };
}

/**
 * Paint one layer's photograph, honouring its own pan and zoom.
 *
 * A background photo fills the frame, so it is scaled to cover. A cut-out is a
 * person standing in the picture, so it is scaled to fit inside the height
 * instead: covering would blow a tall portrait up until only a nostril shows.
 */
function drawPhoto(ctx, layer, width, height) {
  const img = layer.cut && layer.cutImage ? layer.cutImage : layer.image;
  if (!img) return;
  const natural = img.width / img.height;
  const base = layer.cut
    ? Math.min(width / img.width, height / img.height)
    : Math.max(width / img.width, height / img.height);
  const k = base * (layer.scale || 1);
  const w = img.width * k;
  const h = img.height * k;
  const x = width / 2 - w / 2 + (layer.x || 0) * width;
  const y = height / 2 - h / 2 + (layer.y || 0) * height;
  ctx.drawImage(img, x, y, w, h);
  layer.placed = { x, y, w, h, k, natural };
}

/**
 * The drawn edge around a cut-out. The contour comes from the alpha channel
 * (see page/cutout.js); here each run of it is inked with the studio's pen so
 * the line swells and tapers instead of sitting at one dead weight.
 */
function drawInkEdge(ctx, layer, colour, width, height) {
  if (!layer.contour || !layer.placed) return;
  const { x, y, k } = layer.placed;
  const rand = pen(layer.seed || 5);
  ctx.save();
  ctx.fillStyle = colour;
  for (const run of layer.contour) {
    const pts = run.map((p) => [x + p[0] * k, y + p[1] * k]);
    if (pts.length < 4) continue;
    // a closed contour is drawn as a few overlapping passes, the way a pen
    // goes round a shape without lifting cleanly
    const step = Math.max(24, Math.floor(pts.length / 5));
    for (let i = 0; i < pts.length; i += step) {
      const slice = pts.slice(i, Math.min(pts.length, i + step + 6));
      const path = inkStroke(slice, { w: Math.max(6, height * 0.0075), rand, wander: height * 0.0014 });
      if (path) ctx.fill(path);
    }
  }
  ctx.restore();
}

/**
 * A soft darkening behind the words, so white type survives a busy photo.
 * It follows wherever the words have been dragged to rather than sitting where
 * the preset first put them, which is the whole point of being able to move
 * them in the first place.
 */
function drawScrim(ctx, box, colours, width, height) {
  // which edge the words sit nearest decides which way the shadow falls
  const cx = box ? (box.x + box.w / 2) / width : 0.25;
  const cy = box ? (box.y + box.h / 2) / height : 0.4;
  const side =
    cx < 0.38 ? 'left' : cx > 0.62 ? 'right' : cy < 0.42 ? 'top' : 'bottom';
  const g =
    side === 'top' || side === 'bottom'
      ? ctx.createLinearGradient(0, side === 'top' ? 0 : height, 0, side === 'top' ? height * 0.78 : height * 0.22)
      : ctx.createLinearGradient(side === 'left' ? 0 : width, 0, side === 'left' ? width * 0.82 : width * 0.18, 0);
  const deep = colours.scrim;
  g.addColorStop(0, `${deep}d9`);
  g.addColorStop(0.55, `${deep}70`);
  g.addColorStop(1, `${deep}00`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}

/**
 * The main line.
 *
 * `weight` thickens the letters by stroking them in their own colour, which
 * turns the bold we have into something closer to a black without needing a
 * second font file. `edge` decides what holds the words against the photo.
 */
function drawMain(ctx, placed, colours, height, { edge = 'none', weight = 0 } = {}) {
  if (!placed.rows.length) return;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  if (edge === 'outline') {
    for (const piece of placed.rows) {
      ctx.font = `${TYPE.main.weight} ${piece.size}px ${FONT}`;
      ctx.strokeStyle = colours.outline;
      ctx.lineWidth = piece.size * (0.17 + weight);
      ctx.strokeText(piece.text, piece.x, piece.y);
    }
  }
  if (edge === 'shadow') {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = height * 0.022;
    ctx.shadowOffsetY = height * 0.006;
  }
  for (const piece of placed.rows) {
    const colour = piece.accent ? colours.accent : colours.text;
    ctx.font = `${TYPE.main.weight} ${piece.size}px ${FONT}`;
    if (weight > 0) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = piece.size * weight;
      ctx.strokeText(piece.text, piece.x, piece.y);
    }
    ctx.fillStyle = colour;
    ctx.fillText(piece.text, piece.x, piece.y);
    ctx.shadowColor = 'transparent';   // only the first pass carries it
  }
  ctx.restore();
}

/** Black or white on top, whichever can actually be read on this colour. */
export function inkFor(background) {
  try {
    const n = parseInt(String(background).replace('#', ''), 16);
    const l = luminance((n >> 16) & 255, (n >> 8) & 255, n & 255);
    return l > 0.42 ? '#3a2a1c' : '#fffdf6';
  } catch {
    return '#3a2a1c';
  }
}

function drawChip(ctx, chip, colours) {
  if (!chip) return;
  const back = chip.color || colours.chip;
  ctx.save();
  if (chip.angle) {
    ctx.translate(chip.x + chip.w / 2, chip.y + chip.h / 2);
    ctx.rotate((chip.angle * Math.PI) / 180);
    ctx.translate(-(chip.x + chip.w / 2), -(chip.y + chip.h / 2));
  }
  ctx.beginPath();
  ctx.roundRect(chip.x, chip.y, chip.w, chip.h, chip.r);
  ctx.fillStyle = back;
  ctx.fill();
  if (chip.edged) {
    ctx.strokeStyle = colours.outline;
    ctx.lineWidth = Math.max(2, chip.size * 0.1);
    ctx.stroke();
  }
  ctx.fillStyle = inkFor(back);
  ctx.font = `${TYPE.main.weight} ${chip.size}px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(chip.text, chip.x + chip.size * TYPE.chip.padX, chip.y + chip.h / 2 + chip.size * 0.04);
  ctx.restore();
}

/**
 * Compose the whole thing.
 *
 * Draw order matters: paper, then each layer bottom to top with its own drawn
 * edge, then the scrim, then the words on top of everything. The guides are
 * only ever drawn on screen, never into an export.
 */
export function drawThumb(ctx, state, { width = THUMB.width, height = THUMB.height, guides = false } = {}) {
  const colours = PALETTES[state.palette] || PALETTES.punch;
  const spot = LAYOUTS[state.layout] || LAYOUTS.left;

  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = colours.paper;
  ctx.fillRect(0, 0, width, height);

  // the list shows the front of the picture at the top, so it is painted from
  // the back forwards: last in the list goes down first
  for (const layer of [...(state.layers || [])].reverse()) {
    if (layer.hidden) continue;
    drawPhoto(ctx, layer, width, height);
    if (layer.cut && layer.outline) drawInkEdge(ctx, layer, colours.pen, width, height);
  }

  const at = (key) => {
    const nudge = (state.nudge && state.nudge[key]) || [0, 0];
    return [(spot[key][0] + nudge[0]) * width, (spot[key][1] + nudge[1]) * height];
  };
  const mainArgs = {
    text: state.main,
    accent: state.accent,
    at: at('main'),
    align: spot.align,
    width,
    height,
    lines: state.mainLines || 1,
    leading: state.leading || undefined,
  };
  let main = layoutMain(ctx, mainArgs);
  const [mdx, mdy] = fit(main.box, width, height);
  if (mdx || mdy) {
    mainArgs.at = [mainArgs.at[0] + mdx, mainArgs.at[1] + mdy];
    main = layoutMain(ctx, mainArgs);
  }
  // every sticker carries its own offset, so they can be scattered about the
  // picture the way the ones on real thumbnails are
  const stickers = (state.stickers || []).map((sticker, i) => {
    const nudge = (state.nudge && state.nudge[`sticker:${sticker.id}`]) || [0, 0];
    const stack = [spot.chip[0] + nudge[0], spot.chip[1] + nudge[1] - i * 0.105];
    const laid = layoutChip(ctx, {
      text: sticker.text,
      at: [stack[0] * width, stack[1] * height],
      align: spot.align,
      height,
    });
    if (!laid) return null;
    const [dx, dy] = fit(laid, width, height);
    return {
      id: sticker.id,
      ...laid,
      x: laid.x + dx,
      y: laid.y + dy,
      color: sticker.color,
      edged: !!state.stickerEdge,
      // each one leans a different way, so a row of them looks placed by hand
      // rather than stamped down the side
      angle: (state.tilt || 0) * (i % 2 ? 1 : -1) * (0.6 + ((i * 37) % 7) / 10),
    };
  }).filter(Boolean);

  if (state.scrim) drawScrim(ctx, main.box, colours, width, height);
  drawMain(ctx, main, colours, height, { edge: state.edge, weight: state.weight || 0 });
  for (const sticker of stickers) drawChip(ctx, sticker, colours);

  if (state.grayscale) toGray(ctx, width, height);
  if (guides) drawGuides(ctx, width, height);
  ctx.restore();
  return { main, stickers };
}

/** Flatten to grey. If it reads like this, the contrast is real. */
function toGray(ctx, width, height) {
  const data = ctx.getImageData(0, 0, width, height);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const g = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    d[i] = d[i + 1] = d[i + 2] = g;
  }
  ctx.putImageData(data, 0, 0);
}

/** What YouTube covers up, shown only on screen. */
function drawGuides(ctx, width, height) {
  ctx.save();
  ctx.setLineDash([width * 0.012, width * 0.009]);
  ctx.lineWidth = Math.max(2, width * 0.0025);
  ctx.strokeStyle = '#b5542f';
  ctx.fillStyle = 'rgba(181, 84, 47, 0.16)';
  for (const area of Object.values(COVERED)) {
    const x = area.x * width;
    const y = area.y * height;
    const w = area.w * width;
    const h = area.h * height;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
  }
  ctx.restore();
}

// --------------------------------------------------------- the contrast check
// Your eye is a bad judge of this at one in the morning, and low contrast is
// the most common reason a thumbnail dies on a phone. So measure it: sample the
// pixels actually sitting behind each piece of type and work out the real
// contrast ratio, the same one the web accessibility guidelines use.

function luminance(r, g, b) {
  const f = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function ratio(a, b) {
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return (hi + 0.05) / (lo + 0.05);
}

function hexLuminance(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return luminance((n >> 16) & 255, (n >> 8) & 255, n & 255);
}

/**
 * Sample behind a box and report the worst contrast found there. Thumbnails are
 * read at a glance, so the worst patch is what matters, not the average.
 */
export function contrastBehind(ctx, box, colour, { samples = 40 } = {}) {
  if (!box || box.w <= 0 || box.h <= 0) return null;
  const want = hexLuminance(colour);
  const cols = Math.ceil(Math.sqrt(samples));
  let worst = Infinity;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < cols; j++) {
      const x = Math.round(box.x + (box.w * (i + 0.5)) / cols);
      const y = Math.round(box.y + (box.h * (j + 0.5)) / cols);
      let px;
      try {
        px = ctx.getImageData(x, y, 1, 1).data;
      } catch {
        return null;
      }
      const here = ratio(want, luminance(px[0], px[1], px[2]));
      if (here < worst) worst = here;
    }
  }
  return worst === Infinity ? null : worst;
}

/**
 * Judge a measured ratio. 4.5 is the usual readability floor for body text;
 * thumbnail type is enormous, so the bar for "fine" sits lower, but anything
 * under 3 will disappear at 320 pixels wide.
 */
export function readContrast(value) {
  if (value == null) return { level: 'unknown', note: 'could not measure' };
  if (value >= 4.5) return { level: 'good', note: `contrast ${value.toFixed(1)}:1, reads anywhere` };
  if (value >= 3) return { level: 'ok', note: `contrast ${value.toFixed(1)}:1, fine at size but tight on a phone` };
  return { level: 'poor', note: `contrast ${value.toFixed(1)}:1, this will vanish on a phone` };
}

/** Does any of the type stray under the duration badge or the progress bar? */
export function coveredWarnings(boxes, width, height) {
  const out = [];
  for (const [name, area] of Object.entries(COVERED)) {
    const a = { x: area.x * width, y: area.y * height, w: area.w * width, h: area.h * height };
    for (const [what, box] of Object.entries(boxes)) {
      if (!box) continue;
      const hit = box.x < a.x + a.w && box.x + box.w > a.x && box.y < a.y + a.h && box.y + box.h > a.y;
      if (hit) out.push(`the ${what} runs under ${name === 'duration' ? "the duration badge" : 'the progress bar'}`);
    }
  }
  return out;
}

// -------------------------------------------------------------- sending it out
// YouTube wants 1280x720 and refuses anything over 2MB. We compose at twice
// that and shrink on the way out, which is what keeps the lettering crisp:
// type drawn straight at 1280 wide always looks slightly soft by comparison.

/** Shrink the working canvas to delivery size, with good resampling. */
export function toOutput(canvas, { width = THUMB.out.width, height = THUMB.out.height } = {}) {
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, width, height);
  return out;
}

export const MAX_BYTES = 2 * 1024 * 1024;

/**
 * Encode, stepping the quality down only as far as it takes to fit under
 * YouTube's limit. PNG first when asked for, since it is lossless; if that is
 * too heavy we fall back to JPEG rather than handing over a file that will be
 * rejected.
 */
export async function encode(canvas, { format = 'jpeg', limit = MAX_BYTES } = {}) {
  const blobOf = (type, q) => new Promise((done) => canvas.toBlob(done, type, q));
  if (format === 'png') {
    const png = await blobOf('image/png');
    if (png && png.size <= limit) return { blob: png, type: 'png', quality: 1, bytes: png.size };
  }
  for (const q of [0.95, 0.92, 0.88, 0.84, 0.8, 0.74, 0.68]) {
    const jpg = await blobOf('image/jpeg', q);
    if (jpg && jpg.size <= limit) return { blob: jpg, type: 'jpg', quality: q, bytes: jpg.size };
  }
  const last = await blobOf('image/jpeg', 0.6);
  return { blob: last, type: 'jpg', quality: 0.6, bytes: last ? last.size : 0 };
}
