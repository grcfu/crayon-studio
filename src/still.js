// still.js
// One finished still: the room, Grace's things, Grace, and the episode title.
//
// The room and the props are drawn with the loose pencil hand and kept pale.
// Grace is the only thing drawn in full ink and the only thing wearing navy,
// so the eye goes to her.

import { warpPath, mix, circle } from './crayon.js';
import { makeInk } from './ink.js';
import { makeLoose } from './loose.js';
import { set, SET, SET_COLORS } from './set.js';
import { DRAW, PROP_COLORS } from './props.js';
import { character, BOARD } from './character.js';
import { hand as drawHand, inHand, hangingDress, smallDress } from './hand.js';
import { FONT, fitText, escapeXml, textWidth } from './type.js';
import { lettering, letteringWidth } from './lettering.js';

/**
 * Where the end screen leaves room for YouTube's own clickable things.
 * Three arrangements, because a first video has nothing to link to yet:
 *   two        two taped frames and the subscribe circle
 *   one        one frame and the subscribe circle
 *   subscribe  no frames at all, just a bigger circle
 */
export const SLOT_LAYOUTS = {
  two: {
    videos: [
      { x: 150, y: 272, w: 640, h: 360 },
      { x: 150, y: 668, w: 640, h: 360 },
    ],
    subscribe: { x: 952, y: 806, r: 86 },
  },
  one: {
    videos: [{ x: 150, y: 272, w: 640, h: 360 }],
    subscribe: { x: 952, y: 806, r: 86 },
  },
  subscribe: {
    videos: [],
    subscribe: { x: 398, y: 468, r: 142 },
  },
};

/** The old name, kept so anything that imported it still works. */
export const SLOTS = SLOT_LAYOUTS.two;

export const FRAME = { width: 1920, height: 1080 };

// Grace is 165 cm tall; on her board that is the span from her crown to her feet.
const CROWN = 8;
const SOLES = 838;

/** Where each thing sits in the room, and how big one unit of its drawing is in cm. */
export const VIEW = { eye: [14, 118, 395], yaw: 27, pitch: 3, focal: 1550 };

export const PLACE = {
  pinboard: { X: SET.corner, Y: 128, Z: 116, cm: 0.28, on: 'sideWall' },
  camera: { X: 46, Y: SET.desk.top, Z: 26, cm: 0.15 },
  boba: { X: 72, Y: SET.desk.top, Z: 44, cm: 0.16 },
  laptop: { X: 112, Y: SET.desk.top, Z: 28, cm: 0.155 },
  polish: { X: 150, Y: SET.desk.top, Z: 46, cm: 0.17 },
  gloss: { X: 161, Y: SET.desk.top, Z: 43, cm: 0.17 },
  whisk: { X: 182, Y: SET.desk.top, Z: 30, cm: 0.165 },
  bag: { X: 256, Y: 0, Z: 160, cm: 0.2 },
  volleyball: { X: 140, Y: 0, Z: 134, cm: 0.18 },   // clear of the chair legs
};

/** The room's colours, carried onto Grace's things so the picture stays one family. */
function propColors(C, dressColor) {
  return {
    ...PROP_COLORS,
    cream: C.paper,
    paper: C.paper,
    paintShade: mix(C.paper, C.honey, 0.18),
    navy: C.woodDeep,
    blue: mix(C.butter, C.paper, 0.4),
    butter: C.butter,
    rose: C.honey,
    blush: mix(C.butter, C.honey, 0.35),
    tea: mix(C.butter, C.paper, 0.3),
    pearl: C.woodDark,
    brass: C.honey,
    gold: C.honey,
    wood: C.wood,
    woodDark: C.woodDeep,
    woodLight: C.wood,
    silver: mix(C.paper, C.honey, 0.12),
    silverDark: mix(C.paper, C.honey, 0.3),
    black: '#6a4630',
    blackLight: '#8a6448',
    bezel: '#6a4630',
    cork: mix(C.honey, C.paper, 0.3),
    corkDark: C.woodDeep,
    screen: C.butter,
    tabBar: mix(C.honey, C.butter, 0.5),
    screenText: mix(C.woodDark, '#2f1f14', 0.4),
    butterBtn: C.honey,
    honey: C.honey,
    dressNavy: dressColor || '#1f2b4d',
    pickRing: C.woodDark,
    leaf: C.leaf,
    leafDark: mix(C.leaf, C.woodDeep, 0.3),
    glass: C.glow,
    sky: C.sky,
    steel: mix(C.paper, C.woodDeep, 0.3),
    batter: mix(C.butter, C.paper, 0.25),
    brown: C.woodDark,
  };
}

/** The paper, and the grain laid back over the finished drawing. */
function paper(prefix, C) {
  const { width: w, height: h } = FRAME;
  return {
    under: `<rect width="${w}" height="${h}" fill="${C.paper}"/>`,
    over: `<filter id="${prefix}-grain" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="4" result="n"/>
  <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.32  0 0 0 0 0.22  0 0 0 0.1 0"/>
</filter>
<rect width="${w}" height="${h}" filter="url(#${prefix}-grain)"/>`,
  };
}

/**
 * The title across the top, typed one letter at a time.
 *   typed  how many letters are showing (leave out for all of them)
 */
/** Split a line into up to `n` rows at word boundaries, keeping them balanced. */
function splitRows(full, n, measure) {
  if (n <= 1 || !full.includes(' ')) return [{ text: full, start: 0 }];
  const words = full.split(' ');
  const starts = [];
  let at = 0;
  for (const word of words) {
    starts.push(at);
    at += word.length + 1;
  }
  const row = (a, b) => words.slice(a, b).join(' ');
  let best = null;
  const consider = (cuts) => {
    const edges = [0, ...cuts, words.length];
    const rows = [];
    for (let k = 0; k + 1 < edges.length; k++) rows.push({ text: row(edges[k], edges[k + 1]), start: starts[edges[k]] });
    const widest = Math.max(...rows.map((r) => measure(r.text)));
    if (!best || widest < best.widest) best = { rows, widest };
  };
  if (n === 2 || words.length < 3) {
    for (let c = 1; c < words.length; c++) consider([c]);
  } else {
    for (let c1 = 1; c1 < words.length - 1; c1++) for (let c2 = c1 + 1; c2 < words.length; c2++) consider([c1, c2]);
  }
  return best.rows;
}

/**
 * The title across the top, typed one letter at a time.
 *   typed  how many letters are showing (leave out for all of them)
 *   lines  how many rows it may wrap onto (1 to 3)
 *   scale  the size dial: 1 is the usual size, smaller or bigger to taste
 */
export function title(text, { typed, prefix = 't', colors = SET_COLORS, color, hand = false, lines = 1, scale = 1 } = {}) {
  if (!text) return '';
  const full = text.toLowerCase();
  const ink = color || mix(colors.woodDark, '#2f1f14', 0.45);
  const art = makeLoose({ prefix: `${prefix}-rule`, seed: 9, ink, lineWidth: 3 });
  // measure in ems, whichever lettering is in use
  const em = hand ? (t) => letteringWidth(t) / 100 || 0.01 : (t) => textWidth(t, 1) || 0.01;
  const rows = splitRows(full, Math.max(1, Math.min(3, lines)), em);
  const widest = Math.max(...rows.map((r) => em(r.text)));
  const cap = (rows.length > 2 ? 100 : rows.length > 1 ? 138 : 168) * scale;
  const size = Math.min(cap, 1460 / widest);
  const lineHeight = size * (rows.length > 2 ? 1.1 : 1.16);
  const firstBase = Math.max(26, 24 * scale) + size * 0.82;
  let s = art.defs();
  let lastX = 0;
  let lastW = 0;
  rows.forEach((r, i) => {
    const w = em(r.text) * size;
    const x = FRAME.width / 2 - w / 2;
    const y = firstBase + i * lineHeight;
    const visible = typed === undefined ? r.text.length : Math.max(0, Math.min(r.text.length, typed - r.start));
    const shown = r.text.slice(0, visible);
    if (shown) {
      s += hand
        ? lettering(art, shown, x, y, size, { color: ink, weight: 0.15 })
        : `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-family="${FONT}" font-weight="700" font-size="${size.toFixed(1)}" fill="${ink}" letter-spacing="${(size * 0.005).toFixed(2)}">${escapeXml(shown)}</text>`;
    }
    // the caret sits wherever the typing has got to
    const here = typed !== undefined && typed >= r.start && (typed <= r.start + r.text.length || i === rows.length - 1);
    if (here && typed <= full.length) {
      const cx = x + (hand ? (letteringWidth(shown) * size) / 100 + size * 0.1 : textWidth(shown, size) + size * 0.06);
      s += `<rect x="${cx.toFixed(1)}" y="${(y - size * 0.76).toFixed(1)}" width="${(size * 0.07).toFixed(1)}" height="${(size * 0.88).toFixed(1)}" fill="${ink}" opacity="0.85"/>`;
    }
    lastX = x;
    lastW = w;
  });
  // a quick underline under the last row, drawn as if swept in by hand
  const uy = firstBase + (rows.length - 1) * lineHeight + size * 0.26;
  s += art.line(`M ${(lastX - 6).toFixed(1)} ${uy.toFixed(1)} L ${(lastX + lastW + 6).toFixed(1)} ${(uy + 3).toFixed(1)}`, { w: 3.4, opacity: 0.35 });
  return s;
}

/**
 * One still.
 *   look    'before' (pajamas), 'after' (dress) or 'none'
 *   show    which things are out, for example { boba: false }
 *   episode the title across the top; typed limits how much of it has arrived
 *   hand    'loose' draws Grace with the same sketchy hand as the room, 'ink' with the firmer pen
 *   reach   her hand coming into the frame: { pose, at, size, angle, holding }
 *   draft   what has not been coloured in yet: { set, grace, props: [names] }
 */
export function still({
  look = 'after',
  show = {},
  episode = 'a day in my life',
  typed,
  seed = 21,
  prefix = 's',
  view = {},
  grace = { X: 224, Z: 118 },
  hand = 'loose',
  graceColors = null,
  colors = {},
  titleColor = null,
  screen = {},
  reach = null,
  draft = {},
  bare = false,
  slots = false,
  slotLayout = 'two',
  stage = 0,
  curl = false,
  pattern = 'dots',
  lettered = false,
  titleLines = 1,
  titleScale = 1,
} = {}) {
  const C = { ...SET_COLORS, ...colors };
  if (bare) {
    const page = paper(prefix, C);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FRAME.width} ${FRAME.height}" width="${FRAME.width}" height="${FRAME.height}">
${page.under}
${page.over}
</svg>`;
  }
  // whatever the dress is wearing, the outfit card and the held dress wear too
  const dressColor = (graceColors && graceColors.dress) || '#1f2b4d';
  const markColor = (graceColors && graceColors.markings) || '#fbf5e6';
  const PC = propColors(C, dressColor);
  const world = set({ seed, prefix: `${prefix}-set`, view: { ...VIEW, ...view }, colors, frame: FRAME, fills: !draft.set });
  const cam = world.cam;
  const page = paper(prefix, C);
  const parts = [page.under, world.svg];

  // ---- Grace's things, each standing at its own spot in the room
  const out = look === 'after' ? { ...show, boba: false } : show;
  const behind = [];
  const infront = [];
  let laptopPoint = null;
  Object.keys(PLACE).forEach((name, i) => {
    if (out[name] === false) return;
    const spot = PLACE[name];
    const fills = !(draft.props || []).includes(name);
    // a thing still in pencil is drawn a shade darker, so it reads before the colour arrives
    const art = makeLoose({
      prefix: `${prefix}-${name}`,
      seed: seed + i * 17,
      paper: C.paper,
      ink: fills ? C.pencil : mix(C.pencil, '#51391f', 0.45),
      lineWidth: fills ? 2 : 2.2,
      frame: FRAME,
      slip: 2.2,
      fills,
    });
    const plane = spot.on === 'sideWall' ? cam.side(spot.X) : cam.facing(spot.Z);
    const toPlane = spot.on === 'sideWall' ? (x, y) => [spot.Z + x * spot.cm, spot.Y - y * spot.cm] : (x, y) => [spot.X + x * spot.cm, spot.Y - y * spot.cm];
    const P = (d) => plane(warpPath(d, toPlane));
    const pt = (x, y) => {
      const [a, b] = toPlane(x, y);
      return plane(`M ${a} ${b}`).match(/-?\d+(\.\d+)?/g).map(Number);
    };
    const S = spot.cm * cam.scale(spot.X, spot.Y, spot.Z);
    if (name === 'laptop') laptopPoint = pt;
    const drawn = [art.defs(), ...DRAW[name]({ art, P, pt, C: PC, S, text: '', ...(name === 'laptop' ? screen : {}) })].join('\n');
    (spot.Z > grace.Z ? infront : behind).push(drawn);
  });
  parts.push(behind.join('\n'));

  // ---- Grace: the only thing in full ink, and the only navy in the picture
  if (look !== 'none') {
    const feet = cam.project(grace.X, 0, grace.Z);
    const head = cam.project(grace.X, 165, grace.Z);
    const k = Math.hypot(head[0] - feet[0], head[1] - feet[1]) / (SOLES - CROWN);
    const dressed = look === 'after' ? {} : { pajama: mix(C.honey, C.butter, 0.5), pajamaTrim: C.woodDeep, roller: C.woodDeep };
    const fig = character({
      look,
      stage,
      curl,
      pattern,
      seed: seed + 3,
      prefix: `${prefix}-grace`,
      // her straw and her necklace follow the room; the dress keeps its navy
      colors: {
        navy: C.woodDeep,
        gold: C.honey,
        ...(hand === 'loose' ? { hair: '#261c15', hairDark: '#120c08', hairLight: '#5d4430' } : {}),
        ...dressed,
        ...(graceColors || {}),
      },
      ...(hand === 'loose'
        ? { kit: makeLoose, kitOptions: { ink: '#4a3328', lineWidth: 2.4, slip: 2, wobble: 1.5, fills: !draft.grace } }
        : {}),
    });
    parts.push(
      `<ellipse cx="${feet[0].toFixed(1)}" cy="${(feet[1] + 4).toFixed(1)}" rx="${(46 * cam.scale(grace.X, 0, grace.Z)).toFixed(1)}" ry="${(7 * cam.scale(grace.X, 0, grace.Z)).toFixed(1)}" fill="${C.woodDark}" opacity="0.14"/>`,
      `<g transform="translate(${feet[0].toFixed(1)} ${feet[1].toFixed(1)}) scale(${k.toFixed(4)}) translate(${-BOARD.width / 2} ${-SOLES})">${fig.svg}</g>`,
    );
  }
  parts.push(infront.join('\n'));

  // ---- her hand, reaching into the frame
  if (reach) {
    const { pose = 'pinch', at = 'card', size = 900, angle = -18, holding = null, seed: hs = 7 } = reach;
    // 'card' is the navy outfit on the laptop screen
    const spot = at === 'card' && laptopPoint ? laptopPoint(-12, -68) : Array.isArray(at) ? at : [1500, 560];
    const art = makeLoose({ prefix: `${prefix}-hand`, seed: hs, paper: C.paper, ink: '#4a3328', lineWidth: 2.4, frame: FRAME, slip: 2, wobble: 1.4 });
    const P = inHand({ at: spot, size, angle });
    const flat = inHand({ at: spot, size, angle: 0 });
    const held =
      holding === 'dress'
        ? hangingDress({ art, P: flat, wood: C.wood, dress: dressColor, dots: markColor, pattern, prefix: `${prefix}-held` })
        : holding === 'card'
          ? smallDress({ art, P: flat, dress: dressColor, dots: markColor, pattern, prefix: `${prefix}-held` })
          : '';
    parts.push(art.defs(), drawHand({ art, at: spot, size, angle, pose, held }));
  }
  // ---- the end screen's empty frames, where her next videos will sit
  if (slots) {
    const plan = SLOT_LAYOUTS[slotLayout] || SLOT_LAYOUTS.two;
    const art = makeLoose({ prefix: `${prefix}-slots`, seed: seed + 99, paper: C.paper, ink: C.pencil, lineWidth: 2.6, slip: 2.5, wobble: 2 });
    parts.push(art.defs());
    const tape = (x, y, deg) => {
      const a = (deg * Math.PI) / 180;
      const m = (px, py) => `${(x + px * Math.cos(a) - py * Math.sin(a)).toFixed(1)} ${(y + px * Math.sin(a) + py * Math.cos(a)).toFixed(1)}`;
      const d = `M ${m(-34, -13)} L ${m(34, -13)} L ${m(34, 13)} L ${m(-34, 13)} Z`;
      parts.push(art.fill(d, C.butter, { opacity: 0.75 }), art.outline(d, { w: 1.4 }));
    };
    for (const { x, y, w, h } of plan.videos) {
      const d = `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} L ${x} ${y + h} Z`;
      parts.push(art.fill(`M ${x - 14} ${y - 14} L ${x + w + 14} ${y - 14} L ${x + w + 14} ${y + h + 14} L ${x - 14} ${y + h + 14} Z`, '#fffdf6', { opacity: 0.96 }));
      parts.push(art.outline(`M ${x - 14} ${y - 14} L ${x + w + 14} ${y - 14} L ${x + w + 14} ${y + h + 14} L ${x - 14} ${y + h + 14} Z`, { w: 2.6 }));
      parts.push(art.fill(d, mix(C.paper, C.honey, 0.14), { opacity: 0.9 }), art.outline(d, { w: 1.6 }));
      const cx = x + w / 2;
      const cy = y + h / 2;
      parts.push(art.fill(`M ${cx - 26} ${cy - 34} L ${cx + 34} ${cy} L ${cx - 26} ${cy + 34} Z`, mix(C.pencil, C.paper, 0.25), { opacity: 0.8 }));
      parts.push(art.outline(`M ${cx - 26} ${cy - 34} L ${cx + 34} ${cy} L ${cx - 26} ${cy + 34} Z`, { w: 1.8 }));
      tape(x + 26, y - 12, -24);
      tape(x + w - 26, y + h + 10, -18);
    }
    const s = plan.subscribe;
    const ring = circle(s.x, s.y, s.r);
    if (!plan.videos.length) {
      // a paper disc behind it, so it sits on the drawing instead of in it
      parts.push(art.fill(circle(s.x, s.y, s.r + 16), '#fffdf6', { opacity: 0.97 }));
      parts.push(art.outline(circle(s.x, s.y, s.r + 16), { w: 2.2, maxLen: 200 }));
    }
    parts.push(art.fill(ring, '#fffdf6', { opacity: 0.97 }));
    parts.push(art.outline(ring, { w: 2.4, maxLen: 200 }));
    parts.push(art.outline(circle(s.x, s.y, s.r - 12), { w: 1.3, maxLen: 200 }));
    // the labels follow the title's colour, so the whole screen matches
    const ink = titleColor || mix(C.woodDark, '#2f1f14', 0.4);
    if (!plan.videos.length) {
      tape(s.x - s.r * 0.72, s.y - s.r * 0.78, -38);
      tape(s.x + s.r * 0.74, s.y + s.r * 0.76, -32);
    }
    const size = plan.videos.length ? 34 : 44;
    const first = plan.videos[0];
    // with frames the word sits under the circle; on its own it goes above,
    // where the wall is clear instead of across the desk
    const subY = first ? s.y + s.r + size + 12 : s.y - s.r - 34;
    if (lettered) {
      const label = (line, cx, baseY, px) => lettering(art, line, cx - (letteringWidth(line) * px) / 200, baseY, px, { color: ink, weight: 0.15 });
      if (first) parts.push(label('watch this next', first.x + first.w / 2, first.y - 28, 38));
      parts.push(label('subscribe', s.x, first ? subY + 6 : subY, size + 4));
    } else {
      const label = (line, cx, baseY, px) => `<text x="${cx}" y="${baseY}" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${px}" fill="${ink}" opacity="0.85">${line}</text>`;
      if (first) parts.push(label('watch this next', first.x + first.w / 2, first.y - 34, 34));
      parts.push(label('subscribe', s.x, subY, size));
    }
  }

  parts.push(title(episode, { typed, prefix: `${prefix}-title`, colors: C, color: titleColor, hand: lettered, lines: titleLines, scale: titleScale }));
  parts.push(page.over);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FRAME.width} ${FRAME.height}" width="${FRAME.width}" height="${FRAME.height}">
${parts.join('\n')}
</svg>`;
}
