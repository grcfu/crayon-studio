// props.js
// Grace's things. Each one is drawn around its own origin (the middle of
// its base), so it can be moved, resized or switched off on its own.
// Nothing here carries a brand name, logo or real packaging.

import { PALETTE, mix, circle, roundRect, warpPath } from './crayon.js';
import { makeInk } from './ink.js';
import { textAt, textWidth } from './type.js';
import { rect, ROOM_COLORS } from './room.js';

export const PROP_COLORS = {
  ...ROOM_COLORS,
  silver: '#d6dade',
  silverDark: '#a4abb5',
  bezel: '#20263a',
  black: '#24262c',
  blackLight: '#4a4e58',
  cork: '#d8b48a',
  corkDark: '#b98f63',
  batter: '#f3e3ae',
  steel: '#8e959e',
};

/** Where each thing sits in the room by default, back to front. */
export const PROPS = {
  pinboard: { x: 1566, y: 448, scale: 1, on: 'wall' },
  camera: { x: 724, y: 489, scale: 1, on: 'desk' },
  boba: { x: 822, y: 496, scale: 1, on: 'desk' },
  laptop: { x: 1000, y: 497, scale: 1, on: 'desk' },
  whisk: { x: 1270, y: 493, scale: 1, on: 'desk' },
  gloss: { x: 1178, y: 494, scale: 1, on: 'desk' },
  polish: { x: 1142, y: 499, scale: 1, on: 'desk' },
  bag: { x: 1540, y: 886, scale: 1, on: 'floor' },
  volleyball: { x: 1742, y: 934, scale: 1, on: 'floor' },
};

/** The little garments on the outfit row, drawn around the middle of a card. */
const OUTFITS = [
  (C) => [['M -4.4 -5.6 L 4.4 -5.6 L 5.6 1 L 3.2 1 L 3.2 7 L -3.2 7 L -3.2 1 L -5.6 1 Z', C.butter]],
  (C) => [['M -3 -6.2 L 3 -6.2 L 4.2 0 L 5.4 7.4 L -5.4 7.4 L -4.2 0 Z', C.dressNavy || '#1f2b4d']],
  (C) => [['M -2.8 -6 L 2.8 -6 L 5 7.2 L -5 7.2 Z', C.honey]],
  (C) => [
    ['M -3.4 -6.2 L 3.4 -6.2 L 3.4 -0.6 L -3.4 -0.6 Z', C.cream],
    ['M -3.6 -0.4 L 3.6 -0.4 L 5.4 7.4 L -5.4 7.4 Z', C.wood],
  ],
];

/** How each thing is drawn, around its own origin. */
export const DRAW = {
  // ------------------------------------------------------------------ laptop
  laptop({ art, P, C, S, pt, name = 'withgracefu', subscribed = false, cursor = null, squish = 0, caret = false, picked = null, taken = false }) {
    const out = [];
    const pen = (d, o) => art.line(P(d), o);
    out.push(art.marker(P('M -132 2 L 150 2 L 162 11 L -124 11 Z'), C.woodDark, { under: false, opacity: 0.4, angle: 2, band: 8 }));
    const lid = roundRect(0, -100, 238, 158, 10);
    const screen = rect(-109, -169, 218, 136);
    out.push(art.fill(P(lid), C.bezel, { tint: 0.15 }));
    out.push(art.marker(P(screen), C.screen || C.navy, { angle: 32, band: 20, tint: 0.2, opacity: 0.85 }));
    // a plain wash, no dots: the polka dots belong to the dress alone
    out.push(art.hatch(P(screen), { angle: 64, gap: 13, w: 0.9, opacity: 0.18 }));
    // the channel page on the screen
    const win = roundRect(0, -103, 134, 84, 6);
    out.push(art.flat(P(win), C.cream));
    out.push(art.flat(P('M -61 -145 L 61 -145 Q 67 -145 67 -139 L 67 -128 L -67 -128 L -67 -139 Q -67 -145 -61 -145 Z'), C.tabBar || C.blue));
    for (const [x, col] of [[-57, C.rose], [-48, C.butter], [-39, C.paint]]) out.push(art.flat(P(circle(x, -136.5, 2.6)), col));
    // the channel name, and the subscribe button under it
    if (pt) {
      out.push(textAt(pt, 0, -106, 19, name, { fill: C.screenText || C.woodDark }));
      if (caret || (name === '' && caret !== false)) {
        const half = textWidth(name, 19) / 2;
        out.push(art.flat(P(rect(half + 2, -121, 2.4, 17)), C.screenText || C.woodDark));
      }
      const bw = subscribed ? 76 : 54;
      const btn = roundRect(0, -86, bw * (1 - squish * 0.1), 17 * (1 - squish * 0.3), 8);
      out.push(art.fill(P(btn), subscribed ? C.paint : C.butterBtn || C.butter, { tint: 0.12 }), art.outline(P(btn), { w: 1.3 }));
      out.push(textAt(pt, subscribed ? 7 : 0, -82, 9.5, subscribed ? 'subscribed' : 'subscribe', { fill: C.screenText || C.woodDark }));
      if (subscribed) {
        const heart = 'M -26 -82 C -32 -87 -31 -93 -27 -93 C -25.5 -93 -25 -91.5 -25 -90.5 C -25 -91.5 -24.5 -93 -23 -93 C -19 -93 -18 -87 -24 -82 Z';
        out.push(art.fill(P(heart), C.rose, { tint: 0.15 }), art.outline(P(heart), { w: 1 }));
      }
    }
    // the row of outfits to choose from, the navy polka-dot one second
    OUTFITS.forEach((kit, i) => {
      const x = -36 + i * 24;
      const card = roundRect(x, -68, 21, 19, 3);
      out.push(art.fill(P(card), C.cream, { tint: 0 }), art.outline(P(card), { w: 1.1 }));
      if (!(taken && i === 1)) {
        for (const [d, col] of kit(C)) {
          const put = (dd) => dd.replace(/(-?\d+(?:\.\d+)?)[ ,]+(-?\d+(?:\.\d+)?)/g, (_, a, b) => `${(x + parseFloat(a)).toFixed(1)} ${(-68 + parseFloat(b)).toFixed(1)}`);
          out.push(art.fill(P(put(d)), col), art.outline(P(put(d)), { w: 0.9 }));
        }
      }
      if (picked === i) {
        const ring = roundRect(x, -68, 25, 23, 4);
        out.push(art.outline(P(ring), { w: 1.8, color: C.pickRing || C.woodDark }));
        const heart = `M ${x + 9} -79 C ${x + 5} -82 ${x + 5.6} -86 ${x + 8.2} -86 C ${x + 9.2} -86 ${x + 9.5} -85 ${x + 9.5} -84.4 C ${x + 9.5} -85 ${x + 9.8} -86 ${x + 10.8} -86 C ${x + 13.4} -86 ${x + 14} -82 ${x + 9} -79 Z`;
        out.push(art.fill(P(heart), C.rose), art.outline(P(heart), { w: 0.9 }));
      }
    });
    out.push(art.outline(P(win), { w: 1.3 }), pen('M -67 -128 L 67 -128', { w: 1, taper: 'soft' }));
    if (cursor) {
      const [cx, cy] = cursor;
      const arrow = `M ${cx} ${cy} L ${cx} ${cy + 13} L ${cx + 3.4} ${cy + 9.6} L ${cx + 5.6} ${cy + 14.4} L ${cx + 8.2} ${cy + 13.2} L ${cx + 6} ${cy + 8.6} L ${cx + 10.4} ${cy + 8.2} Z`;
      out.push(art.flat(P(arrow), '#fdfaf2'), art.outline(P(arrow), { w: 1.2 }));
    }
    out.push(pen('M -100 -160 L -70 -160', { w: 2, color: C.paint, opacity: 0.5 }));
    out.push(art.outline(P(lid), { w: 2 }));
    // the keyboard half, seen from just above
    const deck = 'M -119 -21 L 119 -21 L 139 0 L -139 0 Z';
    const lip = 'M -139 0 L 139 0 L 136 6.5 L -136 6.5 Z';
    out.push(art.fill(P(deck), C.silver, { tint: 0.15 }));
    out.push(art.flat(P('M -100 -18 L 100 -18 L 108 -7.5 L -108 -7.5 Z'), C.silverDark, 0.75));
    for (const y of [-14.6, -11.2]) out.push(pen(`M ${-103 - (18 + y) * 0.7} ${y} L ${103 + (18 + y) * 0.7} ${y}`, { w: 0.9, color: C.silver, taper: 'none' }));
    for (let x = -90; x <= 90; x += 15) out.push(pen(`M ${x} -18 L ${x * 1.08} -7.5`, { w: 0.9, color: C.silver, taper: 'none' }));
    out.push(art.flat(P('M -22 -5.5 L 22 -5.5 L 24 -1.5 L -24 -1.5 Z'), C.silverDark, 0.6));
    out.push(art.fill(P(lip), C.silverDark, { tint: 0.15 }), art.outline(P(deck), { w: 1.8 }), art.outline(P(lip), { w: 1.6 }));
    return out;
  },

  // -------------------------------------------------------------------- boba
  boba({ art, P, C }) {
    const out = [];
    const pen = (d, o) => art.line(P(d), o);
    out.push(art.marker(P('M -24 2 L 30 2 L 40 8 L -20 8 Z'), C.woodDark, { under: false, opacity: 0.4, angle: 2, band: 8 }));
    const cup = 'M -28 -98 L 28 -98 L 21 -7 Q 0 3 -21 -7 Z';
    const glass = mix(C.blue, C.cream, 0.72);
    out.push(pen('M 5 -76 L 13 -158', { w: 6.5, taper: 'none', color: C.navy }));
    out.push(art.fill(P(cup), glass, { tint: 0.2 }));
    out.push(art.fill(P('M -26.5 -76 L 26.5 -76 L 21 -7 Q 0 3 -21 -7 Z'), C.tea, { tint: 0.15 }));
    for (const [x, y] of [[-12, -9], [0, -6.5], [12, -9], [-6, -17], [6, -17], [-16.5, -19], [16.5, -19], [0, -25], [-11, -27], [11, -28]]) {
      out.push(art.flat(P(circle(x, y, 4.3)), C.pearl));
    }
    out.push(pen('M -18 -70 C -19 -50 -17 -34 -15 -24', { w: 2.6, color: '#ffffff', opacity: 0.75 }));
    out.push(art.outline(P(cup), { w: 1.9 }));
    const lid = 'M -30 -98 C -29 -121 29 -121 30 -98 Z';
    out.push(art.fill(P(lid), mix(C.blue, C.cream, 0.6), { tint: 0.2 }), art.outline(P(lid), { w: 1.9 }));
    out.push(pen('M 10.8 -117 L 13 -158', { w: 6.5, taper: 'none', color: C.navy }));
    out.push(pen('M -16 -106 Q -6 -113 6 -113', { w: 1.6, color: '#ffffff', opacity: 0.8 }));
    return out;
  },

  // ----------------------------------------------------------- whisk in bowl
  whisk({ art, P, C }) {
    const out = [];
    const pen = (d, o) => art.line(P(d), o);
    out.push(art.marker(P('M -44 2 L 56 2 L 70 9 L -38 9 Z'), C.woodDark, { under: false, opacity: 0.4, angle: 2, band: 8 }));
    // the inside of the bowl and the batter
    const mouth = circle(0, -60, 68, 11);
    out.push(art.fill(P(mouth), C.paintShade, { tint: 0.1 }));
    out.push(art.fill(P(circle(0, -58, 58, 7.5)), C.batter, { tint: 0.15 }));
    // whisk: wires fan out from the handle and dip into the batter
    for (const x of [-22, -8, 6, 20, 34, 48]) {
      out.push(pen(`M 30 -112 C ${30 + (x - 30) * 0.9} -100 ${x} -84 ${x - (x - 13) * 0.12} -58`, { w: 1.5, taper: 'none', color: C.steel }));
    }
    const handle = roundRect(43, -146, 15, 66, 6, 21);
    out.push(art.fill(P(handle), C.woodLight, { tint: 0.2 }), art.outline(P(handle), { w: 1.6 }));
    out.push(art.fill(P(roundRect(31, -113, 13, 10, 2, 21)), C.steel, { tint: 0.2 }), art.outline(P(roundRect(31, -113, 13, 10, 2, 21)), { w: 1.3 }));
    // the outside of the bowl goes on last, over the wires
    const bowl = 'M -68 -60 C -40 -48 40 -48 68 -60 C 64 -24 42 0 0 0 C -42 0 -64 -24 -68 -60 Z';
    out.push(art.fill(P(bowl), C.paint, { tint: 0.1 }));
    out.push(art.fill(P('M -66 -46 C -38 -34 38 -34 66 -46 C 65 -40 64 -36 62 -32 C 36 -20 -36 -20 -62 -32 C -64 -36 -65 -40 -66 -46 Z'), C.blue, { tint: 0.2 }));
    out.push(art.hatch(P('M 20 -16 C 40 -22 54 -36 62 -52 C 60 -24 42 -4 8 -1 Z'), { angle: 130, gap: 5, w: 0.9, color: mix(C.paintShade, C.brown, 0.5), opacity: 0.7, inset: 0.5 }));
    out.push(art.outline(P(bowl), { w: 2 }), art.outline(P(mouth), { w: 1.7 }));
    return out;
  },

  // ------------------------------------------------------------- nail polish
  polish({ art, P, C }) {
    const out = [];
    out.push(art.marker(P('M -12 1 L 18 1 L 24 5 L -10 5 Z'), C.woodDark, { under: false, opacity: 0.4, angle: 2, band: 6 }));
    const bottle = roundRect(0, -17, 31, 34, 8);
    const cap = 'M -8 -36 L -8 -60 Q -8 -66 -2 -66 L 2 -66 Q 8 -66 8 -60 L 8 -36 Z';
    out.push(art.fill(P(rect(-6, -39, 12, 7)), C.paintShade, { tint: 0.1 }), art.outline(P(rect(-6, -39, 12, 7)), { w: 1.2 }));
    out.push(art.fill(P(bottle), C.rose, { tint: 0.2 }));
    out.push(art.line(P('M -9 -27 L -9 -10'), { w: 2.4, color: '#ffffff', opacity: 0.75 }));
    out.push(art.outline(P(bottle), { w: 1.6 }));
    out.push(art.fill(P(cap), C.black, { tint: 0.15 }), art.line(P('M -4 -60 L -4 -40'), { w: 1.6, color: C.blackLight, opacity: 0.9 }), art.outline(P(cap), { w: 1.5 }));
    return out;
  },

  // --------------------------------------------------------------- lip gloss
  gloss({ art, P, C }) {
    const out = [];
    out.push(art.marker(P('M -9 1 L 14 1 L 20 5 L -7 5 Z'), C.woodDark, { under: false, opacity: 0.4, angle: 2, band: 6 }));
    // a squeeze tube standing on its cap
    const cap = 'M -9 0 L -9 -15 L 9 -15 L 9 0 Z';
    const tube = 'M -10 -15 L 10 -15 C 12 -40 15 -60 16.5 -78 L -16.5 -78 C -15 -60 -12 -40 -10 -15 Z';
    const crimp = rect(-17, -85, 34, 7);
    out.push(art.fill(P(tube), C.blush, { tint: 0.2 }));
    out.push(art.flat(P('M -11.6 -34 L 11.6 -34 L 13.6 -56 L -13.6 -56 Z'), C.cream, 0.85));
    out.push(art.line(P('M -8 -24 C -9 -40 -11 -58 -12 -72'), { w: 2.2, color: '#ffffff', opacity: 0.7 }));
    out.push(art.outline(P(tube), { w: 1.5 }));
    out.push(art.fill(P(crimp), mix(C.blush, C.rose, 0.4), { tint: 0.2 }), art.outline(P(crimp), { w: 1.3 }));
    for (const x of [-11, -5.5, 0, 5.5, 11]) out.push(art.line(P(`M ${x} -84 L ${x} -79`), { w: 0.8, taper: 'none' }));
    out.push(art.fill(P(cap), C.paint, { tint: 0.1 }), art.outline(P(cap), { w: 1.5 }));
    return out;
  },

  // ---------------------------------------------- compact camera on a tripod
  camera({ art, P, C }) {
    const out = [];
    const pen = (d, o) => art.line(P(d), o);
    out.push(art.marker(P('M -34 1 L 40 1 L 50 7 L -30 7 Z'), C.woodDark, { under: false, opacity: 0.4, angle: 2, band: 6 }));
    // tripod: a short stem and three splayed legs
    out.push(pen('M 0 -50 L 2 -8', { w: 5.5, taper: 'none', color: C.blackLight }));
    out.push(pen('M 0 -50 L -34 -2', { w: 6.5, taper: 'none', color: C.black }), pen('M 0 -50 L 36 -2', { w: 6.5, taper: 'none', color: C.black }));
    for (const x of [-35, 37]) out.push(art.flat(P(circle(x, -1.5, 4.2, 3.4)), C.black));
    out.push(art.flat(P(circle(2, -6, 3.6, 3)), C.blackLight));
    out.push(art.fill(P(rect(-7, -64, 14, 13)), C.blackLight, { tint: 0.15 }), art.outline(P(rect(-7, -64, 14, 13)), { w: 1.3 }));
    // the camera
    const body = roundRect(0, -96, 98, 60, 9);
    out.push(art.fill(P(rect(-36, -131, 16, 6)), C.blackLight, { tint: 0.15 }), art.outline(P(rect(-36, -131, 16, 6)), { w: 1.2 }));
    out.push(art.fill(P(rect(16, -132, 20, 7)), C.blackLight, { tint: 0.15 }), art.outline(P(rect(16, -132, 20, 7)), { w: 1.2 }));
    out.push(art.fill(P(body), C.black, { tint: 0.15 }));
    out.push(pen('M -42 -118 L 42 -118', { w: 1.4, color: C.blackLight, taper: 'soft' }));
    out.push(art.hatch(P(rect(-46, -112, 13, 40)), { angle: 60, gap: 3.4, w: 0.8, color: C.blackLight, inset: 0.5 }));
    out.push(art.flat(P(roundRect(-25, -115, 13, 7, 2)), C.paintShade));
    out.push(art.outline(P(body), { w: 1.9 }));
    // lens
    out.push(art.flat(P(circle(10, -94, 23.5)), C.silverDark), art.outline(P(circle(10, -94, 23.5)), { w: 1.6 }));
    out.push(art.flat(P(circle(10, -94, 18.5)), C.black), art.flat(P(circle(10, -94, 12)), C.navy), art.outline(P(circle(10, -94, 12)), { w: 1.1, color: C.blackLight }));
    out.push(art.flat(P(circle(5.5, -98.5, 3.4)), '#ffffff', 0.9), art.flat(P(circle(13.5, -90, 1.5)), '#ffffff', 0.7));
    return out;
  },

  // -------------------------------------------------------------- volleyball
  volleyball({ art, P, C }) {
    const out = [];
    const pen = (d, o) => art.line(P(d), o);
    out.push(art.marker(P(circle(8, 1, 56, 9)), mix(C.floor, C.woodDark, 0.5), { under: false, opacity: 0.5, angle: 2, band: 8 }));
    const ball = circle(0, -60, 60);
    out.push(art.fill(P(ball), C.paint, { tint: 0.1 }));
    // shade on the underside, as flat marker and a little hatching
    const shade = 'M -44 -19 C -10 2 40 -6 57 -42 C 62 -12 30 4 0 0 C -18 0 -34 -8 -44 -19 Z';
    out.push(art.marker(P(shade), C.paintShade, { under: false, opacity: 0.85, angle: 20, band: 10 }));
    out.push(art.hatch(P(shade), { angle: 128, gap: 5, w: 0.9, color: mix(C.paintShade, C.brown, 0.5), opacity: 0.7, inset: 0.5 }));
    const seams = [
      'M -10 -72 C 6 -96 30 -110 46 -98',
      'M -10 -72 C -4 -44 6 -20 22 -5',
      'M -10 -72 C -30 -70 -48 -60 -58 -46',
      'M -6 -56 C 12 -78 40 -88 57 -76',
      'M -1 -38 C 16 -58 44 -64 60 -56',
      'M -26 -70 C -22 -44 -12 -20 2 -0.5',
      'M -42 -64 C -40 -42 -32 -24 -20 -4',
      'M 4 -86 C -14 -90 -34 -90 -46 -98',
      'M 18 -100 C 4 -106 -14 -108 -28 -113',
    ];
    seams.forEach((d, i) => out.push(pen(d, { w: i < 3 ? 1.9 : 1.4, taper: 'soft' })));
    out.push(art.outline(P(ball), { w: 2.2, maxLen: 120 }));
    return out;
  },

  // ------------------------------------------------------------ shopping bag
  bag({ art, P, C, S }) {
    const out = [];
    const pen = (d, o) => art.line(P(d), o);
    out.push(art.marker(P('M -76 0 L 84 -6 L 110 12 L -66 16 Z'), mix(C.floor, C.woodDark, 0.5), { under: false, opacity: 0.5, angle: 2, band: 8 }));
    const front = 'M -72 0 L -76 -152 L 46 -152 L 50 0 Z';
    const side = 'M 50 0 L 46 -152 L 78 -164 L 80 -12 Z';
    // tissue paper poking out of the top
    const tissue = 'M -62 -150 L -54 -182 L -40 -166 L -26 -192 L -12 -168 L 4 -188 L 18 -166 L 34 -184 L 44 -162 L 70 -172 L 74 -160 L 44 -150 Z';
    out.push(pen('M -40 -150 C -42 -214 20 -214 16 -150', { w: 4.2, taper: 'none', color: C.navy }));
    out.push(art.fill(P(tissue), C.butter, { tint: 0.25 }), art.outline(P(tissue), { w: 1.4 }));
    out.push(art.marker(P(side), mix(C.blue, C.navy, 0.3), { angle: 86, band: 14, tint: 0.2, opacity: 0.85 }));
    out.push(pen('M 63 -158 L 66 -6', { w: 1.1, color: mix(C.blue, C.navy, 0.7), taper: 'soft' }));
    out.push(art.marker(P(front), C.blue, { angle: 84, band: 22, tint: 0.2, opacity: 0.8 }));
    out.push(art.dots(P(front), C.paint, { size: 30 * S, r: 3.6 * S }));
    out.push(art.outline(P(front), { w: 2, over: 2 }), art.outline(P(side), { w: 1.8 }));
    // rope handle in front, and a bow
    out.push(pen('M -48 -144 C -52 -206 12 -210 8 -144', { w: 4.2, taper: 'none', color: C.navy }));
    for (const x of [-48, 8]) out.push(art.flat(P(circle(x, -142, 3.6)), C.paint), art.outline(P(circle(x, -142, 3.6)), { w: 1.1 }));
    const loopL = 'M -13 -96 C -34 -116 -48 -104 -42 -90 C -38 -80 -24 -84 -13 -92 Z';
    const loopR = 'M -13 -96 C 8 -116 22 -104 16 -90 C 12 -80 -2 -84 -13 -92 Z';
    const tails = 'M -15 -92 L -30 -62 L -22 -64 L -18 -56 L -10 -88 L -4 -56 L 0 -64 L 8 -62 L -9 -92 Z';
    for (const d of [tails, loopL, loopR]) out.push(art.fill(P(d), C.navy, { tint: 0.2 }), art.outline(P(d), { w: 1.4 }));
    out.push(art.fill(P(circle(-13, -94, 5.5)), C.navy, { tint: 0.2 }), art.outline(P(circle(-13, -94, 5.5)), { w: 1.3 }));
    return out;
  },

  // ---------------------------------------------------------------- pinboard
  pinboard({ art, P, C, S, text }) {
    const out = [];
    const pen = (d, o) => art.line(P(d), o);
    const W = 264;
    const H = 204;
    const frame = rect(-W / 2, -H, W, H);
    const cork = rect(-W / 2 + 11, -H + 11, W - 22, H - 22);
    out.push(art.marker(P(`M ${-W / 2 + 6} 0 L ${W / 2} 0 L ${W / 2 + 12} 14 L ${-W / 2 + 18} 14 Z`), C.wallShade, { under: false, opacity: 0.6, angle: 4, band: 12 }));
    out.push(art.fill(P(frame), C.woodLight, { tint: 0.2 }));
    out.push(art.marker(P(cork), C.cork, { angle: 12, band: 26, tint: 0.2, opacity: 0.8 }));
    out.push(art.crayon(P(cork), C.corkDark, { angle: 64, gap: 9, w: 2.4, opacity: 0.35 }));
    out.push(art.outline(P(frame), { w: 2, over: 2.5 }), art.outline(P(cork), { w: 1.5, over: 2 }));

    const turned = (cx, cy, deg) => {
      const a = (deg * Math.PI) / 180;
      return (d) => warpPath(d, (x, y) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]);
    };
    const pin = (x, y, col) => out.push(art.flat(P(circle(x, y, 4.2)), col), art.outline(P(circle(x, y, 4.2)), { w: 1.1 }), art.flat(P(circle(x - 1.2, y - 1.3, 1.2)), '#ffffff', 0.8));

    // two snapshots
    const photo = (cx, cy, deg, tone, drawing) => {
      const m = turned(cx, cy, deg);
      const card = m(rect(-31, -38, 62, 76));
      const picture = m(rect(-25, -32, 50, 48));
      out.push(art.fill(P(card), C.paint, { tint: 0.1 }), art.marker(P(picture), tone, { angle: 30, band: 12, tint: 0.25, opacity: 0.8 }));
      for (const [d, col, o] of drawing) out.push(col === 'line' ? pen(m(d), o) : art.flat(P(m(d)), col, o));
      out.push(art.outline(P(picture), { w: 1 }), art.outline(P(card), { w: 1.5 }));
      return m;
    };
    photo(46, -150, 5, C.sky, [
      [circle(10, -20, 7), C.butter, 1],
      ['M -25 16 L -25 2 C -14 -8 -4 -4 2 4 C 10 -6 20 -4 25 4 L 25 16 Z', C.leaf, 1],
      ['M -25 2 C -14 -8 -4 -4 2 4 C 10 -6 20 -4 25 4', 'line', { w: 1 }],
    ]);
    pin(48, -183, C.navy);
    photo(92, -70, -7, C.butter, [
      ['M 0 6 C -17 -6 -15 -22 -6 -22 C -2 -22 0 -18 0 -15 C 0 -18 2 -22 6 -22 C 15 -22 17 -6 0 6 Z', C.rose, 1],
      ['M 0 6 C -17 -6 -15 -22 -6 -22 C -2 -22 0 -18 0 -15 C 0 -18 2 -22 6 -22 C 15 -22 17 -6 0 6 Z', 'line', { w: 1, taper: 'none' }],
    ]);
    pin(88, -104, C.rose);

    // a ribbon bow
    {
      const m = turned(-28, -52, -4);
      const loopL = m('M 0 0 C -18 -20 -36 -12 -32 2 C -30 12 -14 10 0 2 Z');
      const loopR = m('M 0 0 C 18 -20 36 -12 32 2 C 30 12 14 10 0 2 Z');
      const tails = m('M -3 2 L -20 34 L -12 31 L -8 39 L 0 6 L 8 39 L 12 31 L 20 34 L 3 2 Z');
      for (const d of [tails, loopL, loopR]) out.push(art.fill(P(d), C.navy, { tint: 0.2 }), art.outline(P(d), { w: 1.3 }));
      out.push(art.dots(P(loopL), C.paint, { size: 11 * S, r: 1.4 * S }), art.dots(P(loopR), C.paint, { size: 11 * S, r: 1.4 * S }));
      out.push(art.fill(P(m(circle(0, 1, 5))), C.navy, { tint: 0.2 }), art.outline(P(m(circle(0, 1, 5))), { w: 1.2 }));
    }

    // the sticky note with this episode's title
    {
      const m = turned(-66, -138, -4);
      const note = m('M -42 -38 L 42 -38 L 42 30 C 30 34 18 40 8 40 L -42 40 Z');
      const curl = m('M 42 30 C 30 34 18 40 8 40 C 16 30 26 30 42 30 Z');
      out.push(art.marker(P(m('M -38 40 L 12 40 L 46 34 L 50 40 L 14 47 L -34 46 Z')), C.corkDark, { under: false, opacity: 0.6, angle: 4, band: 8 }));
      out.push(art.fill(P(note), C.butter, { tint: 0.15 }), art.outline(P(note), { w: 1.5 }));
      out.push(art.fill(P(curl), mix(C.butter, C.brown, 0.25), { tint: 0.1 }), art.outline(P(curl), { w: 1.1 }));
      pin(-64, -171, C.blue);
      if (!text) {
        // no title on the note: a little heart instead
        const heart = m('M 0 16 C -22 0 -19 -20 -8 -20 C -3 -20 0 -15 0 -11 C 0 -15 3 -20 8 -20 C 19 -20 22 0 0 16 Z');
        out.push(art.fill(P(heart), C.rose, { tint: 0.2 }), art.outline(P(heart), { w: 1.2 }));
      }
      const lines = wrapText(text || '', 11).slice(0, 3);
      const size = 12.5;
      lines.forEach((line, i) => {
        const [x, y] = P(m(`M 0 ${4 + (i - (lines.length - 1) / 2) * (size + 2.5)}`)).match(/-?\d+(\.\d+)?/g).map(Number);
        out.push(
          `<text x="${x}" y="${y}" transform="rotate(-4 ${x} ${y})" text-anchor="middle" dominant-baseline="middle" font-family="DM Sans, Helvetica, Arial, sans-serif" font-weight="700" font-size="${(size * S).toFixed(1)}" fill="${C.navy}">${escapeXml(line)}</text>`,
        );
      });
    }
    return out;
  },
};

function escapeXml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Break a title into short lines for the sticky note. */
export function wrapText(text, max) {
  const lines = [];
  let line = '';
  for (const word of text.trim().split(/\s+/)) {
    if (line && (line + ' ' + word).length > max) {
      lines.push(line);
      line = word;
    } else {
      line = line ? line + ' ' + word : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Draw the props that are switched on.
 *   show    { laptop: true, boba: false, ... }  (missing = shown)
 *   moved   { boba: { x, y, scale } } to override where something sits
 *   kit     which hand draws them: makeInk (ink and marker) or makeLoose (pale sketch)
 * Returns { wall, desk, floor } so the scene can layer them around Grace.
 */
export function props({ cam, seed = 31, prefix = 'prop', show = {}, moved = {}, colors = {}, text = '', kit = makeInk, kitOptions = {} } = {}) {
  const C = { ...PROP_COLORS, ...colors };
  const layers = { wall: [], desk: [], floor: [] };
  Object.keys(PROPS).forEach((name, i) => {
    if (show[name] === false) return;
    const spot = { ...PROPS[name], ...(moved[name] || {}) };
    const art = kit({ prefix: `${prefix}-${name}`, seed: seed + i * 17, paper: C.cream, lineWidth: 2, frame: cam, slip: 1.3, ...kitOptions });
    const P = (d) => cam.T(warpPath(d, (x, y) => [spot.x + x * spot.scale, spot.y + y * spot.scale]));
    const drawn = DRAW[name]({ art, P, C, S: spot.scale * cam.zoom, text });
    layers[spot.on].push(art.defs(), ...drawn);
  });
  return { wall: layers.wall.join('\n'), desk: layers.desk.join('\n'), floor: layers.floor.join('\n') };
}
