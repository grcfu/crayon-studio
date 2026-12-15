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

/**
 * What goes round a lifted-out photograph. Named apart from EDGES above,
 * which is about what sits behind a word.
 *
 * `pen` is the studio's own line, traced and inked so it swells and tapers.
 * The other two are bands of colour lying under the picture rather than lines
 * drawn on top of it, which is the only way to get the thick even rim that
 * makes a cut-out read as a sticker.
 */
export const RIMS = {
  none: 'nothing',
  pen: 'pen line',
  sticker: 'sticker',
  scissors: 'scissors',
};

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

/**
 * Paint one layer's photograph, honouring its own pan and zoom.
 *
 * A background photo fills the frame, so it is scaled to cover. A cut-out is a
 * person standing in the picture, so it is scaled to fit inside the height
 * instead: covering would blow a tall portrait up until only a nostril shows.
 */
/**
 * Where a photograph lands on the frame. Worked out on its own because a rim
 * has to be laid down before the picture goes on top of it, and both need to
 * agree about where that is to the pixel.
 */
export function placeOf(layer, width, height) {
  const img = layer.cut && layer.cutImage ? layer.cutImage : layer.image;
  if (!img) return null;
  const base = layer.cut
    ? Math.min(width / img.width, height / img.height)
    : Math.max(width / img.width, height / img.height);
  const k = base * (layer.scale || 1);
  const w = img.width * k;
  const h = img.height * k;
  return {
    img,
    k,
    w,
    h,
    x: width / 2 - w / 2 + (layer.x || 0) * width,
    y: height / 2 - h / 2 + (layer.y || 0) * height,
    natural: img.width / img.height,
  };
}

function drawPhoto(ctx, layer, width, height) {
  const at = placeOf(layer, width, height);
  if (!at) return;
  ctx.drawImage(at.img, at.x, at.y, at.w, at.h);
  layer.placed = at;
}

/**
 * The drawn edge around a cut-out. The contour comes from the alpha channel
 * (see page/cutout.js); here each run of it is inked with the studio's pen so
 * the line swells and tapers instead of sitting at one dead weight.
 */
function drawInkEdge(ctx, layer, colour, thickness, width, height) {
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
      const path = inkStroke(slice, { w: Math.max(4, thickness * height), rand, wander: height * 0.0014 });
      if (path) ctx.fill(path);
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ the rim
// The thick band round a cut-out that makes a person look stuck onto the
// picture rather than floating in front of it.
//
// The obvious way to build it would be to reuse the traced contour the pen
// line follows. That would be wrong. The contour is deliberately simplified
// and keeps only the few longest runs, which is right for a sketched line and
// useless here: hair is the first thing it throws away, and hair is most of
// what the eye uses to read a cut-out as a cut-out. So the band comes from the
// alpha channel instead — the silhouette stamped round a circle, which is
// dilation by hand. Every strand the model kept, the band keeps.

/**
 * How thick a rim is and what colour, as a share of the frame's height.
 *
 * The two kinds want different weights left alone: a band of colour behind
 * the subject reads lighter than a pen line of the same width drawn on top of
 * it. So each has its own starting point, and once a thickness is set by hand
 * that number is used as given, whichever kind is showing.
 */
export function rimLook(layer, style, colours) {
  const pen = style === 'pen';
  return {
    width: layer.rimWidth ?? (pen ? 0.0075 : 0.014),
    colour: layer.rimColor || (pen ? colours.pen : '#ffffff'),
  };
}

/**
 * The shape of a cut-out as one flat colour, cropped to the part that is
 * actually there.
 *
 * The crop is not tidiness. The band is made by drawing this thing dozens of
 * times, so every transparent row carried along is paid for dozens of times
 * over. A person in a portrait usually fills about half the frame, and not
 * carrying the other half is most of the difference between a slider that
 * drags and one that stutters.
 */
function silhouette(img, colour) {
  const box = alphaBox(img);
  const c = document.createElement('canvas');
  c.width = Math.max(1, box.w);
  c.height = Math.max(1, box.h);
  const x = c.getContext('2d');
  x.drawImage(img, -box.x, -box.y);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = colour;
  x.fillRect(0, 0, c.width, c.height);
  return { canvas: c, box };
}

/** Where the opaque pixels start and stop. Measured once per picture. */
function alphaBox(img) {
  if (img.__alphaBox) return img.__alphaBox;
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) {
    for (let px = 0; px < c.width; px++) {
      if (d[(y * c.width + px) * 4 + 3] > 8) {
        if (px < x0) x0 = px;
        if (px > x1) x1 = px;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  const box = x1 < 0
    ? { x: 0, y: 0, w: img.width, h: img.height }
    : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  try { img.__alphaBox = box; } catch { /* a plain Image will take it */ }
  return box;
}

/**
 * How far out the band reaches at a given angle. Even all the way round for a
 * sticker; for scissors, three slow waves over the circle. They have to be
 * whole numbers of cycles or the ring would not close where it started, and
 * they have to be few and slow or the result looks like a star rather than
 * something cut out by someone in a hurry.
 */
function wobbleShape(amount, seed) {
  if (!amount) return () => 1;
  const rand = pen(seed);
  const waves = [2, 3, 5].map((n) => ({ n, phase: rand() * Math.PI * 2, amp: 0.5 + rand() * 0.5 }));
  const total = waves.reduce((s, w) => s + w.amp, 0);
  return (a) => 1 + (amount * waves.reduce((s, w) => s + w.amp * Math.sin(a * w.n + w.phase), 0)) / total;
}

/** Build the band on its own canvas, in the photograph's own pixels. */
export function buildRim(img, { colour = '#ffffff', radius = 18, wobble = 0, seed = 5 } = {}) {
  const r = Math.max(1, radius);
  const pad = Math.ceil(r * (1 + wobble)) + 2;
  const { canvas: sil, box } = silhouette(img, colour);
  const c = document.createElement('canvas');
  c.width = sil.width + pad * 2;
  c.height = sil.height + pad * 2;
  const x = c.getContext('2d');
  // enough stamps that neighbours overlap at the outside of the ring rather
  // than leaving it scalloped; each stamp is the whole shape, so they overlap
  // heavily well before the count gets high
  const steps = Math.max(24, Math.min(160, Math.ceil(r * 2.2)));
  const vary = wobbleShape(wobble, seed);
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rr = r * vary(a);
    x.drawImage(sil, pad + Math.cos(a) * rr, pad + Math.sin(a) * rr);
  }
  // where this sits relative to the picture's own top-left corner
  return { canvas: c, offX: box.x - pad, offY: box.y - pad };
}

/**
 * The band, kept until something about it changes.
 *
 * Moving a photograph does not change its band, and redrawing happens on
 * every mouse move, so building it each time would be paying the whole cost
 * for nothing. A few are kept rather than one, because the preview and the
 * export draw at different sizes and would otherwise evict each other on
 * every save.
 */
function rimCanvas(layer, style, look, at, height) {
  const radius = (look.width * height) / at.k;
  const key = `${style}|${look.colour}|${radius.toFixed(2)}|${at.img.width}x${at.img.height}`;
  const shelf = layer.rimCache && layer.rimCache.img === at.img
    ? layer.rimCache
    : (layer.rimCache = { img: at.img, made: new Map() });
  const had = shelf.made.get(key);
  if (had) return had;
  const built = buildRim(at.img, {
    colour: look.colour,
    radius,
    wobble: style === 'scissors' ? 0.28 : 0,
    seed: layer.seed || 5,
  });
  shelf.made.set(key, built);
  if (shelf.made.size > 3) shelf.made.delete(shelf.made.keys().next().value);
  return built;
}

/** Lay the band down under a photograph. */
function drawRim(ctx, layer, style, colours, width, height) {
  const at = placeOf(layer, width, height);
  if (!at || !layer.cut || !layer.cutImage) return;
  // the thickness is a share of the frame, so it looks the same on the
  // preview and in the export; dividing by k puts it back into image pixels
  const look = rimLook(layer, style, colours);
  const built = rimCanvas(layer, style, look, at, height);
  ctx.drawImage(built.canvas,
    at.x + built.offX * at.k, at.y + built.offY * at.k,
    built.canvas.width * at.k, built.canvas.height * at.k);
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

/** Flatten to grey. If it reads like this, the contrast is real. */
// ------------------------------------------------------------------ blocks
// Everything written on a thumbnail is a block: a headline, a second line in a
// different colour, a little sticker. A sticker is simply a block that has
// something filled in behind it. One idea instead of two means no wrapping, no
// line spacing and no retyping a word to colour it: you make another block and
// put it where you want it.

/** A new block, with sensible things already filled in. */
export function newBlock(kind = 'text', over = {}) {
  const sticker = kind === 'sticker';
  return {
    id: `b${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`,
    text: sticker ? 'new sticker' : 'new text',
    size: sticker ? 0.055 : 0.145,      // share of the frame's height
    color: sticker ? '#3a2a1c' : '#ffffff',
    back: sticker ? '#fffdf6' : null,   // null means no pill behind it
    weight: sticker ? 0 : 0.05,         // how much the letters are thickened
    tilt: sticker ? -3 : 0,             // degrees
    arch: 0,                            // degrees of curve, negative bends down
    edge: 'none',
    at: sticker ? [0.08, 0.76] : [0.07, 0.34],
    locked: false,
    hidden: false,
    ...over,
  };
}

const PILL = { padX: 0.4, padY: 0.28, radius: 0.5 };

/** Where a block sits and how big it is, without drawing anything yet. */
export function layoutBlock(ctx, block, width, height) {
  const size = Math.max(8, block.size * height);
  ctx.font = `700 ${size}px ${FONT}`;
  const textWidth = ctx.measureText(block.text || '').width;
  const padX = block.back ? size * PILL.padX : 0;
  const padY = block.back ? size * PILL.padY : 0;
  const w = textWidth + padX * 2;
  const h = size + padY * 2;
  const box = { x: block.at[0] * width, y: block.at[1] * height, w, h };
  const [dx, dy] = fit(box, width, height);
  box.x += dx;
  box.y += dy;
  return { id: block.id, ...box, size, padX, padY, textWidth, block };
}

/** Lay the letters out around a circle, for a block that arches. */
function archPlacement(ctx, text, size, arch, w) {
  const total = (arch * Math.PI) / 180;
  const radius = w / Math.abs(total);
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  let along = 0;
  return chars.map((ch, i) => {
    const mid = along + widths[i] / 2;
    along += widths[i];
    const angle = (mid / w - 0.5) * total;
    return {
      ch,
      angle,
      x: Math.sin(angle) * radius,
      y: (1 - Math.cos(angle)) * radius * (arch > 0 ? 1 : -1),
    };
  });
}

/** Draw one block: its pill if it has one, then its words. */
function drawBlock(ctx, laid, colours, height) {
  const b = laid.block;
  if (!b.text) return;
  ctx.save();
  if (b.tilt) {
    ctx.translate(laid.x + laid.w / 2, laid.y + laid.h / 2);
    ctx.rotate((b.tilt * Math.PI) / 180);
    ctx.translate(-(laid.x + laid.w / 2), -(laid.y + laid.h / 2));
  }

  if (b.back) {
    ctx.beginPath();
    ctx.roundRect(laid.x, laid.y, laid.w, laid.h, laid.h * PILL.radius);
    ctx.fillStyle = b.back;
    ctx.fill();
    if (b.edge === 'outline') {
      ctx.strokeStyle = colours.outline;
      ctx.lineWidth = Math.max(2, laid.size * 0.1);
      ctx.stroke();
    }
  }

  ctx.font = `700 ${laid.size}px ${FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  const ink = b.back ? inkFor(b.back) : b.color;
  const baseX = laid.x + laid.padX;
  const baseY = laid.y + laid.padY + laid.size * 0.79;

  const lay = (paint) => {
    if (b.arch) {
      const spots = archPlacement(ctx, b.text, laid.size, b.arch, laid.textWidth);
      const cx = baseX + laid.textWidth / 2;
      for (const spot of spots) {
        ctx.save();
        ctx.translate(cx + spot.x, baseY + spot.y);
        ctx.rotate(spot.angle);
        paint(spot.ch, -ctx.measureText(spot.ch).width / 2, 0);
        ctx.restore();
      }
    } else {
      paint(b.text, baseX, baseY);
    }
  };

  if (!b.back && b.edge === 'outline') {
    ctx.strokeStyle = colours.outline;
    ctx.lineWidth = laid.size * (0.17 + (b.weight || 0));
    lay((t, x, y) => ctx.strokeText(t, x, y));
  }
  if (!b.back && b.edge === 'shadow') {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = height * 0.022;
    ctx.shadowOffsetY = height * 0.006;
  }
  if (b.weight > 0) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = laid.size * b.weight;
    lay((t, x, y) => ctx.strokeText(t, x, y));
  }
  ctx.fillStyle = ink;
  lay((t, x, y) => ctx.fillText(t, x, y));
  ctx.restore();
}

/**
 * Compose the whole thing.
 *
 * Pictures from the back forwards, then the darkening, then the blocks, also
 * back to front. Guides are only ever drawn on screen, never into an export.
 */
export function drawThumb(ctx, state, { width = THUMB.width, height = THUMB.height, guides = false } = {}) {
  const colours = PALETTES[state.palette] || PALETTES.punch;
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = colours.paper;
  ctx.fillRect(0, 0, width, height);

  // the list shows the front of the picture at the top, so it is painted from
  // the back forwards: last in the list goes down first
  for (const layer of [...(state.layers || [])].reverse()) {
    if (layer.hidden) continue;
    const rim = layer.cut ? layer.rim || 'none' : 'none';
    // a band goes down before the picture, a drawn line goes on after it
    if (rim === 'sticker' || rim === 'scissors') drawRim(ctx, layer, rim, colours, width, height);
    drawPhoto(ctx, layer, width, height);
    if (rim === 'pen') {
      const look = rimLook(layer, rim, colours);
      drawInkEdge(ctx, layer, look.colour, look.width, width, height);
    }
  }

  const shown = (state.blocks || []).filter((b) => !b.hidden && b.text);
  const laid = shown.map((b) => layoutBlock(ctx, b, width, height));
  // there is nothing to darken against on bare paper, so the wash only makes
  // sense once a photograph is behind the words
  const hasPhoto = (state.layers || []).some((l) => !l.hidden);
  if (state.scrim && hasPhoto) {
    const biggest = laid.filter((l) => !l.block.back).sort((a, b) => b.w * b.h - a.w * a.h)[0];
    drawScrim(ctx, biggest || laid[0] || null, colours, width, height);
  }
  for (const one of [...laid].reverse()) drawBlock(ctx, one, colours, height);

  if (state.grayscale) toGray(ctx, width, height);
  if (guides) drawGuides(ctx, width, height);
  ctx.restore();
  return { blocks: laid };
}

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
