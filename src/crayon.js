// crayon.js
// Shared helpers that make flat SVG shapes look hand-coloured with wax crayon.
//
// Every shape is drawn in three passes:
//   1. a pale, solid underpaint (so shapes hide whatever is behind them)
//   2. the real colour with grainy holes in it (the crayon texture)
//   3. a wobbly outline, drawn with a different wobble so it never lines up
//      perfectly with the colouring, the way a real drawing doesn't
//
// Changing `seed` redraws the same picture with a slightly different wobble.
// Stepping the seed from frame to frame gives the hand-drawn "boil".

export const PALETTE = {
  navy: '#1f2b4d',
  blue: '#a9c6e8',
  butter: '#f6e29a',
  brown: '#6a4630',
  cream: '#fbf5e6',
  white: '#ffffff',
  blush: '#f2a7a0',
  skin: '#f3c9a4',
  hair: '#33241c',
  tea: '#efdcbb',
  pearl: '#3b2a21',
  gold: '#d8a743',
  rose: '#d9727a',
};

const r1 = (n) => Math.round(n * 10) / 10;

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

/** Blend colour `a` towards colour `b` by `t` (0 = all a, 1 = all b). */
export function mix(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** Colour `a` laid over colour `b` the way two coats of marker build up. */
export function multiply(a, b) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return '#' + A.map((v, i) => Math.round((v * B[i]) / 255).toString(16).padStart(2, '0')).join('');
}

const PAIR = /(-?\d+(?:\.\d+)?)[ ,]+(-?\d+(?:\.\d+)?)/g;

/** Run every "x y" pair of a path through fn(x, y) -> [x, y]. Absolute M/L/C/Q/Z paths only. */
export function warpPath(d, fn) {
  return d.replace(PAIR, (_, x, y) => {
    const [nx, ny] = fn(parseFloat(x), parseFloat(y));
    return `${r1(nx)} ${r1(ny)}`;
  });
}

function boundsOf(paths, pad) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const d of paths) {
    for (const m of d.matchAll(PAIR)) {
      const x = parseFloat(m[1]);
      const y = parseFloat(m[2]);
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 };
}

/** A circle written as a path, so it can be warped and filtered like everything else. */
export function circle(cx, cy, r, ry = r) {
  const k = 0.5523;
  const kx = r * k;
  const ky = ry * k;
  return [
    `M ${r1(cx - r)} ${r1(cy)}`,
    `C ${r1(cx - r)} ${r1(cy - ky)} ${r1(cx - kx)} ${r1(cy - ry)} ${r1(cx)} ${r1(cy - ry)}`,
    `C ${r1(cx + kx)} ${r1(cy - ry)} ${r1(cx + r)} ${r1(cy - ky)} ${r1(cx + r)} ${r1(cy)}`,
    `C ${r1(cx + r)} ${r1(cy + ky)} ${r1(cx + kx)} ${r1(cy + ry)} ${r1(cx)} ${r1(cy + ry)}`,
    `C ${r1(cx - kx)} ${r1(cy + ry)} ${r1(cx - r)} ${r1(cy + ky)} ${r1(cx - r)} ${r1(cy)} Z`,
  ].join(' ');
}

/** A rounded rectangle as a path, centred on (cx, cy) and turned by `deg`. */
export function roundRect(cx, cy, w, h, r, deg = 0) {
  const x0 = -w / 2;
  const x1 = w / 2;
  const y0 = -h / 2;
  const y1 = h / 2;
  const d =
    `M ${x0 + r} ${y0} L ${x1 - r} ${y0} Q ${x1} ${y0} ${x1} ${y0 + r} ` +
    `L ${x1} ${y1 - r} Q ${x1} ${y1} ${x1 - r} ${y1} L ${x0 + r} ${y1} ` +
    `Q ${x0} ${y1} ${x0} ${y1 - r} L ${x0} ${y0 + r} Q ${x0} ${y0} ${x0 + r} ${y0} Z`;
  const a = (deg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return warpPath(d, (x, y) => [cx + x * cos - y * sin, cy + x * sin + y * cos]);
}

/**
 * Build a crayon "pen" for one drawing.
 *   prefix    unique id prefix for this drawing's filters
 *   seed      wobble seed
 *   lineWidth outline thickness (0 or outline:false = no outlines)
 */
export function makeCrayon({
  prefix,
  seed = 1,
  lineWidth = 5,
  outline = true,
  lineColor = PALETTE.brown,
  paper = PALETTE.cream,
  wobble = 3,
  grain = 1,
}) {
  const id = (name) => `${prefix}-${name}`;
  const pad = (paths, extra = 0) => {
    const b = boundsOf(paths, 16 + extra);
    return `<rect x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}" fill="none" stroke="none"/>`;
  };
  const wrap = (filter, paths, body, extra = 0) =>
    `<g filter="url(#${id(filter)})">${pad(paths, extra)}${body}</g>`;

  // Colouring passes run inside a turned copy of the page, so the crayon
  // streaks lie on a slant instead of dead level. `angle` picks the slant.
  const wrapTurned = (filter, paths, body, angle, extra = 0) =>
    `<g transform="rotate(${-angle})"><g filter="url(#${id(filter)})"><g transform="rotate(${angle})">${pad(paths, extra)}${body}</g></g></g>`;

  let strokeCount = 0;
  const slants = [34, 52, 24, 44, 60, 30];
  const nextSlant = () => slants[strokeCount++ % slants.length];

  // Crayon colouring: fine paper grain mixed with long streaks. Where the mix
  // dips below a threshold the paper (or the pale underpaint) shows through.
  const colouring = (name, threshold) => {
    const fillWobble = r1(wobble * 1.6);
    return `<filter id="${id(name)}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="${seed + 5}" result="g1"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.024 0.46" numOctaves="2" seed="${seed + 8}" result="g2"/>
    <feComposite in="g1" in2="g2" operator="arithmetic" k1="0" k2="0.42" k3="0.58" k4="0" result="mixed"/>
    <feColorMatrix in="mixed" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  10 0 0 0 -${r1(threshold * 10)}" result="holes"/>
    <feComposite in="SourceGraphic" in2="holes" operator="in" result="tex"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="2" seed="${seed}" result="w"/>
    <feDisplacementMap in="tex" in2="w" scale="${fillWobble}" xChannelSelector="R" yChannelSelector="G"/>
  </filter>`;
  };

  const pen = {
    lineWidth,
    outline,
    lineColor,
    paper,

    defs() {
      const fillWobble = r1(wobble * 1.6);
      const lineWobble = r1(wobble * 1.25);
      return `<defs>
  <filter id="${id('flat')}" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="2" seed="${seed}" result="w"/>
    <feDisplacementMap in="SourceGraphic" in2="w" scale="${fillWobble}" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  ${colouring('fill', 0.385 + 0.012 * (grain - 1))}
  ${colouring('dense', 0.345)}
  <filter id="${id('line')}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${seed + 9}" result="g"/>
    <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  7 0 0 0 -1.9" result="holes"/>
    <feComposite in="SourceGraphic" in2="holes" operator="in" result="tex"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="${seed + 23}" result="w"/>
    <feDisplacementMap in="tex" in2="w" scale="${lineWobble}" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
</defs>`;
    },

    /**
     * A filled shape. opts:
     *   line     false to skip the outline
     *   under    false to skip the pale underpaint (lets what is behind show through the grain)
     *   overlay  extra svg drawn inside the colouring (polka dots, stripes)
     *   dense    press harder: fewer paper gaps (good for hair and dark colours)
     *   lineD    a different path for the outline (leave an edge open where two
     *            shapes of the same colour join, like an arm meeting a shoulder)
     */
    shape(d, fill, opts = {}) {
      const { line = true, under = true, overlay = '', lw = lineWidth, lineCol = lineColor, tint = 0.42, opacity = 1, dense = false, lineD = d } = opts;
      const slant = nextSlant();
      let s = '';
      if (under) s += wrapTurned('flat', [d], `<path d="${d}" fill="${mix(fill, paper, tint)}"/>`, slant);
      s += wrapTurned(dense ? 'dense' : 'fill', [d], `<g opacity="${opacity}"><path d="${d}" fill="${fill}"/>${overlay}</g>`, slant);
      if (line && outline && lw > 0) {
        s += wrap(
          'line',
          [lineD],
          `<path d="${lineD}" fill="none" stroke="${lineCol}" stroke-width="${lw}" stroke-linecap="round" stroke-linejoin="round"/>`,
          lw,
        );
      }
      return s;
    },

    /** A small solid shape with no texture (eyes, highlights, buttons). */
    solid(d, fill) {
      return wrap('flat', [d], `<path d="${d}" fill="${fill}"/>`);
    },

    /** A drawn line (no fill). */
    stroke(d, opts = {}) {
      const { color = lineColor, w = lineWidth, always = false } = opts;
      const width = w > 0 ? w : 3;
      if (!outline && !always) return '';
      return wrap(
        'line',
        [d],
        `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`,
        width,
      );
    },

    /** A tube (arm, straw, strap): a thick coloured line with an outline around it. */
    limb(d, color, width, opts = {}) {
      const { lw = lineWidth, tint = 0.42 } = opts;
      const attrs = `fill="none" stroke-linecap="round" stroke-linejoin="round"`;
      const slant = nextSlant();
      let s = '';
      if (outline && lw > 0) {
        s += wrap('line', [d], `<path d="${d}" ${attrs} stroke="${lineColor}" stroke-width="${width + lw * 2}"/>`, width + lw * 2);
      }
      s += wrapTurned('flat', [d], `<path d="${d}" ${attrs} stroke="${mix(color, paper, tint)}" stroke-width="${width}"/>`, slant, width);
      s += wrapTurned('fill', [d], `<path d="${d}" ${attrs} stroke="${color}" stroke-width="${width}"/>`, slant, width);
      return s;
    },

    /** Colour only, no outline: covers the seam where two tubes meet (an elbow). */
    patch(d, color, opts = {}) {
      const { tint = 0.42 } = opts;
      const slant = nextSlant();
      return (
        wrapTurned('flat', [d], `<path d="${d}" fill="${mix(color, paper, tint)}"/>`, slant) +
        wrapTurned('fill', [d], `<path d="${d}" fill="${color}"/>`, slant)
      );
    },
  };
  return pen;
}

/** Polka dots or stripes to lay over a shape. Returns { def, overlay(d) }. */
export function pattern(id, kind, color, { size = 26, weight = 3.6 } = {}) {
  const wrap = (body) => ({
    def: `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse">${body}</pattern>`,
    overlay: (d) => `<path d="${d}" fill="url(#${id})"/>`,
  });
  const h = size / 2;
  if (kind === 'dots') {
    return wrap(
      `<circle cx="${h / 2}" cy="${h / 2}" r="${weight}" fill="${color}"/>` +
        `<circle cx="${h * 1.5}" cy="${h * 1.5}" r="${weight}" fill="${color}"/>`,
    );
  }
  if (kind === 'hearts') {
    const heart = (cx, cy, k) =>
      `<path d="M ${cx} ${cy + 3.4 * k} C ${cx - 4.4 * k} ${cy + 0.4 * k} ${cx - 3.8 * k} ${cy - 3.6 * k} ${cx - 1.6 * k} ${cy - 3.6 * k} ` +
      `C ${cx - 0.6 * k} ${cy - 3.6 * k} ${cx} ${cy - 2.6 * k} ${cx} ${cy - 2 * k} ` +
      `C ${cx} ${cy - 2.6 * k} ${cx + 0.6 * k} ${cy - 3.6 * k} ${cx + 1.6 * k} ${cy - 3.6 * k} ` +
      `C ${cx + 3.8 * k} ${cy - 3.6 * k} ${cx + 4.4 * k} ${cy + 0.4 * k} ${cx} ${cy + 3.4 * k} Z" fill="${color}"/>`;
    const k = weight / 2.6;
    return wrap(heart(h / 2, h / 2, k) + heart(h * 1.5, h * 1.5, k));
  }
  if (kind === 'flowers') {
    const flower = (cx, cy, k) => {
      let s = '';
      for (let p = 0; p < 5; p++) {
        const a = (p * 2 * Math.PI) / 5 - Math.PI / 2;
        s += `<circle cx="${(cx + Math.cos(a) * 2.5 * k).toFixed(1)}" cy="${(cy + Math.sin(a) * 2.5 * k).toFixed(1)}" r="${(1.6 * k).toFixed(1)}" fill="${color}"/>`;
      }
      return s + `<circle cx="${cx}" cy="${cy}" r="${(1.2 * k).toFixed(1)}" fill="${color}" opacity="0.55"/>`;
    };
    const k = weight / 2.3;
    return wrap(flower(h / 2, h / 2, k) + flower(h * 1.5, h * 1.5, k));
  }
  if (kind === 'gingham') {
    const w = weight * 2.4;
    return wrap(
      `<rect x="${size / 2 - w / 2}" y="0" width="${w}" height="${size}" fill="${color}" opacity="0.45"/>` +
        `<rect x="0" y="${size / 2 - w / 2}" width="${size}" height="${w}" fill="${color}" opacity="0.45"/>` +
        `<rect x="${size / 2 - w / 2}" y="${size / 2 - w / 2}" width="${w}" height="${w}" fill="${color}" opacity="0.8"/>`,
    );
  }
  // vertical stripes
  return wrap(`<rect x="${size / 2 - weight / 2}" y="0" width="${weight}" height="${size}" fill="${color}"/>`);
}
