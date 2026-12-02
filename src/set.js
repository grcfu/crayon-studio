// set.js
// The room again, seen from an angle and drawn with a looser hand.
//
// Measured in centimetres (see stage.js): X along the window wall, Y up from
// the floor, Z out into the room. Only a few things carry colour; the rest is
// left as paper with a pencil line around it. Nothing here is navy: the dress
// is the only navy in the picture.

import { mix, circle, warpPath } from './crayon.js';
import { makeLoose } from './loose.js';
import { stage } from './stage.js';

export const SET = {
  corner: 270, // where the window wall meets the side wall
  wallLeft: -90,
  wallTop: 250,
  skirting: 9,
  floorFront: 230, // how far the floor is drawn towards us
  desk: { x0: 28, x1: 202, top: 74, thick: 4, z0: 0, z1: 60 },
  window: { x0: 36, x1: 194, y0: 79, y1: 168, sill: 75 },
  rod: 181,
  shelf: { y: 176, z0: 70, z1: 122 },
};

export const SET_COLORS = {
  paper: '#fbf5e6',
  pencil: '#b09277', // every line in the room
  pencilDark: '#8a6e56',
  butter: '#f7e6ae',
  butterDeep: '#eed48a',
  honey: '#e6c47c',
  wood: '#c79a6d',
  woodDeep: '#a9774a',
  woodDark: '#8a5c38',
  sky: '#eceadd',
  leaf: '#d9cfa4',
  glow: '#fffdf4',
};

/** A straight run between two points on a plane, broken up so it can bow. */
const run = (a0, b0, a1, b1, n = 7) => {
  let d = `M ${a0} ${b0}`;
  for (let i = 1; i <= n; i++) d += ` L ${(a0 + ((a1 - a0) * i) / n).toFixed(1)} ${(b0 + ((b1 - b0) * i) / n).toFixed(1)}`;
  return d;
};
/** A four-cornered patch on a plane, with its edges broken up the same way. */
const quad = (a0, b0, a1, b1, n = 6) =>
  run(a0, b0, a1, b0, n) + run(a1, b0, a1, b1, n).replace('M', 'L') + run(a1, b1, a0, b1, n).replace('M', 'L') + run(a0, b1, a0, b0, n).replace('M', 'L') + ' Z';
/** The same patch wound the other way, which punches a hole. */
const hole = (a0, b0, a1, b1) => quad(a0, b1, a1, b0, 4);

export function set({ seed = 21, prefix = 'set', view = {}, colors = {}, frame = { width: 1920, height: 1080 }, fills = true } = {}) {
  const C = { ...SET_COLORS, ...colors };
  const S = SET;
  const cam = stage({ corner: S.corner, seed, ...view });
  const art = makeLoose({ prefix, seed, paper: C.paper, ink: C.pencil, lineWidth: 2.2, frame, slip: 3.4, wobble: 2.4, fills });
  const { rand } = art;
  const out = [art.defs()];
  const put = (...p) => out.push(...p);

  const W = cam.wallA; // the window wall  (X, Y)
  const B = cam.side(S.corner); // the side wall   (Z, Y)
  const F = cam.level(0); // the floor       (X, Z)
  const D = cam.level(S.desk.top); // the desk top   (X, Z)

  const pen = (p, d, o = {}) => art.line(p(d), o);
  const edge = (p, d, o = {}) => art.outline(p(d), o);

  // ---------------------------------------------------------------- the two walls
  // drawn well past the frame, so there is no paper border anywhere
  put(art.fill(W(quad(S.wallLeft, -20, S.corner, S.wallTop)), C.paper));
  put(art.fill(B(quad(-10, -20, S.floorFront + 80, S.wallTop)), mix(C.paper, C.honey, 0.1)));
  // the corner itself, and the line where each wall meets the floor
  put(pen(W, run(S.corner, 0, S.corner, S.wallTop, 9), { w: 1.7 }));
  put(pen(W, run(S.wallLeft, S.skirting, S.corner, S.skirting, 10), { w: 2 }));
  put(pen(B, run(0, S.skirting, S.floorFront + 60, S.skirting, 9), { w: 2 }));
  put(pen(W, run(S.wallLeft, 0, S.corner, 0, 10), { w: 1.4 }));
  put(pen(B, run(0, 0, S.floorFront + 60, 0, 9), { w: 1.4 }));

  // ---------------------------------------------------------------- the floor
  put(art.fill(F(quad(S.wallLeft - 60, -4, S.corner + 60, S.floorFront + 90)), mix(C.wood, C.paper, 0.52)));
  // boards running out from the window wall
  for (let x = S.wallLeft; x < S.corner + 50; x += 23 + rand() * 7) {
    put(pen(F, run(x, 0, x + 1.5, S.floorFront + 70, 6), { w: 1.1, opacity: 0.55 }));
  }
  for (let i = 0; i < 7; i++) {
    const z = 18 + rand() * (S.floorFront - 10);
    const x = S.wallLeft + rand() * (S.corner - S.wallLeft);
    put(pen(F, run(x, z, x + 24 + rand() * 20, z + 0.6, 3), { w: 1, opacity: 0.45 }));
  }

  // ---------------------------------------------------------------- the rug
  {
    const rug = warpPath(circle(150, 124, 118, 66), (a, b) => [a, b]);
    put(art.fill(F(rug), mix(C.butter, C.paper, 0.5), { opacity: 0.8 }));
    put(edge(F, rug, { w: 1.6, maxLen: 300 }));
    put(art.dashed(F(warpPath(circle(150, 124, 104, 56), (a, b) => [a, b])), { w: 1.3, on: 11, off: 9 }));
  }

  // ---------------------------------------------------------------- the window
  {
    const w = S.window;
    const midX = (w.x0 + w.x1) / 2;
    const midY = (w.y0 + w.y1) / 2;
    // daylight: the only thing in the room that is brighter than the paper
    put(art.fill(W(quad(w.x0, w.y0, w.x1, w.y1)), C.sky));
    put(art.fill(W(quad(w.x0 + 2, midY + 2, midX - 4, w.y1 - 3)), mix(C.sky, C.glow, 0.5), { opacity: 0.9 }));
    put(art.fill(W(quad(midX + 4, midY + 8, w.x1 - 2, w.y1 - 3)), mix(C.sky, C.glow, 0.3), { opacity: 0.8 }));
    // the light that falls across the wall under the sill
    put(art.hatch(W(quad(w.x0 - 14, w.y0 - 30, w.x1 + 14, w.y0 - 4)), { angle: 72, gap: 9, w: 1, opacity: 0.25 }));
    // a hedge and a tree top outside, pale enough to stay in the background
    const hedge = `M ${w.x0} ${w.y0} L ${w.x0} ${w.y0 + 22} C ${w.x0 + 18} ${w.y0 + 34} ${w.x0 + 34} ${w.y0 + 20} ${w.x0 + 46} ${w.y0 + 26} ` +
      `C ${w.x0 + 62} ${w.y0 + 14} ${w.x0 + 86} ${w.y0 + 30} ${w.x1 - 34} ${w.y0 + 22} C ${w.x1 - 18} ${w.y0 + 28} ${w.x1 - 6} ${w.y0 + 18} ${w.x1} ${w.y0 + 24} L ${w.x1} ${w.y0} Z`;
    put(art.fill(W(hedge), C.leaf, { opacity: 0.75 }), edge(W, hedge, { w: 1.2 }));
    const tree = `M ${w.x1 - 40} ${w.y1} C ${w.x1 - 46} ${w.y1 - 26} ${w.x1 - 28} ${w.y1 - 36} ${w.x1 - 14} ${w.y1 - 28} C ${w.x1 - 2} ${w.y1 - 34} ${w.x1 + 2} ${w.y1 - 10} ${w.x1} ${w.y1} Z`;
    put(art.fill(W(tree), mix(C.leaf, C.honey, 0.25), { opacity: 0.6 }), edge(W, tree, { w: 1.2 }));
    // the frame, as one shape with four panes cut out of it
    const pad = 5;
    const frameD =
      quad(w.x0 - pad, w.y0 - pad, w.x1 + pad, w.y1 + pad) +
      hole(w.x0 + 2, w.y0 + 2, midX - 3, midY - 2) +
      hole(midX + 3, w.y0 + 2, w.x1 - 2, midY - 2) +
      hole(w.x0 + 2, midY + 2, midX - 3, w.y1 - 2) +
      hole(midX + 3, midY + 2, w.x1 - 2, w.y1 - 2);
    put(art.fill(W(frameD), C.paper));
    put(art.hatch(W(quad(w.x0 + 2, midY - 2, w.x1 - 2, midY - 9)), { angle: 100, gap: 6, w: 0.9, opacity: 0.3 }));
    put(art.hatch(W(quad(w.x0 + 2, w.y1 - 3, w.x1 - 2, w.y1 - 11)), { angle: 100, gap: 6, w: 0.9, opacity: 0.3 }));
    put(edge(W, frameD, { w: 2.5, maxLen: 200 }));
    // the sill, a slab sticking out into the room
    const sillTop = cam.level(w.y0 - 2);
    put(art.fill(sillTop(quad(w.x0 - 9, 0, w.x1 + 9, 7)), C.paper));
    put(edge(sillTop, quad(w.x0 - 9, 0, w.x1 + 9, 7), { w: 1.8 }));
    put(pen(cam.facing(7), run(w.x0 - 9, w.y0 - 2, w.x1 + 9, w.y0 - 2, 8), { w: 1.8 }));
    put(pen(cam.facing(7), run(w.x0 - 9, w.y0 - 6, w.x1 + 9, w.y0 - 6, 8), { w: 1.6 }));
  }

  // ---------------------------------------------------------------- curtains
  {
    const w = S.window;
    put(pen(W, run(w.x0 - 22, S.rod, w.x1 + 22, S.rod, 8), { w: 2.4 }));
    for (const x of [w.x0 - 24, w.x1 + 24]) put(edge(W, warpPath(circle(x, S.rod, 3.4), (a, b) => [a, b]), { w: 1.6 }));
    const panel = (x, dir) => {
      const top = S.rod - 3;
      const hem = w.y0 - 16;
      const outer = x;
      const inner = x + dir * 31;
      const d =
        `M ${outer} ${top} L ${inner} ${top} C ${inner + dir * 5} ${top - 44} ${inner - dir * 13} ${top - 92} ${inner - dir * 6} ${hem} ` +
        `C ${inner - dir * 18} ${hem - 7} ${outer + dir * 8} ${hem - 4} ${outer} ${hem + 3} Z`;
      put(art.fill(W(d), mix(C.butter, C.paper, 0.5), { opacity: 0.92 }));
      put(edge(W, d, { w: 1.7, maxLen: 190 }));
      // gathered where it hangs from the rod
      for (let i = 0; i <= 5; i++) {
        const a = outer + dir * (3 + i * 5.6);
        put(pen(W, `M ${a} ${top} C ${a + dir * 2} ${top - 7} ${a - dir * 2} ${top - 12} ${a} ${top - 17}`, { w: 1.3, opacity: 0.8 }));
      }
      // a few folds, and the honey tie-back
      for (let i = 1; i <= 4; i++) {
        const a = outer + dir * (5 + i * 4.8);
        put(pen(W, `M ${a} ${top - 4} C ${a + dir * 3} ${top - 50} ${a - dir * 6} ${top - 96} ${a - dir * 2} ${hem + 6}`, { w: 1.2, opacity: 0.6 }));
      }
      const tieY = w.y0 + 52;
      const tie = `M ${outer - dir * 3} ${tieY + 9} L ${outer + dir * 32} ${tieY + 6} L ${outer + dir * 32} ${tieY - 6} L ${outer - dir * 3} ${tieY - 4} Z`;
      put(art.fill(W(tie), C.honey, { opacity: 0.9 }), edge(W, tie, { w: 1.5 }));
    };
    panel(w.x0 - 20, 1);
    panel(w.x1 + 20, -1);
  }

  // ---------------------------------------------------------------- the desk
  {
    const k = S.desk;
    const under = k.top - k.thick;
    const Front = cam.facing(k.z1);
    // the shadow it throws on the floor, as a few pencil strokes
    put(art.hatch(F(quad(k.x0 - 4, k.z1 - 2, k.x1 + 10, k.z1 + 26)), { angle: 24, gap: 7, w: 1.2, opacity: 0.4 }));
    // legs at the left, a drawer unit at the right
    for (const [x, z] of [[k.x0 + 3, k.z1 - 7], [k.x0 + 3, k.z0 + 7]]) {
      const leg = cam.side(x);
      put(art.fill(leg(quad(z - 4, 0, z + 4, under)), C.woodDeep), edge(leg, quad(z - 4, 0, z + 4, under), { w: 1.7 }));
    }
    const unitX = k.x1 - 48;
    const unitFront = cam.facing(k.z1 - 3);
    const unitSide = cam.side(unitX);
    put(art.fill(unitSide(quad(k.z0 + 3, 0, k.z1 - 3, under)), mix(C.paper, C.honey, 0.14)));
    put(edge(unitSide, quad(k.z0 + 3, 0, k.z1 - 3, under), { w: 1.7 }));
    put(art.fill(unitFront(quad(unitX, 0, k.x1 - 2, under)), C.paper));
    put(edge(unitFront, quad(unitX, 0, k.x1 - 2, under), { w: 1.8 }));
    for (let i = 0; i < 3; i++) {
      const y0 = 5 + i * ((under - 8) / 3);
      const y1 = y0 + (under - 8) / 3 - 3;
      put(edge(unitFront, quad(unitX + 3, y0, k.x1 - 5, y1), { w: 1.4 }));
      const knob = warpPath(circle((unitX + k.x1) / 2 - 1, (y0 + y1) / 2, 2.6), (a, b) => [a, b]);
      put(art.fill(unitFront(knob), C.honey), edge(unitFront, knob, { w: 1.3 }));
    }
    // a rail between the legs and the unit
    put(art.fill(cam.facing(k.z0 + 8)(quad(k.x0 + 5, under - 9, unitX, under)), mix(C.wood, C.paper, 0.3)));
    put(edge(cam.facing(k.z0 + 8), quad(k.x0 + 5, under - 9, unitX, under), { w: 1.4 }));
    // the top, then its front edge
    put(art.fill(D(quad(k.x0, k.z0, k.x1, k.z1)), C.wood));
    for (let i = 0; i < 5; i++) {
      const z = k.z0 + 7 + rand() * (k.z1 - 14);
      const x = k.x0 + rand() * 50;
      put(pen(D, run(x, z, x + 40 + rand() * 60, z + 1.5, 4), { w: 1, color: mix(C.woodDeep, C.wood, 0.3), opacity: 0.5 }));
    }
    put(edge(D, quad(k.x0, k.z0, k.x1, k.z1), { w: 2 }));
    put(art.fill(Front(quad(k.x0, under, k.x1, k.top)), C.woodDeep));
    put(edge(Front, quad(k.x0, under, k.x1, k.top), { w: 2 }));
  }

  // ---------------------------------------------------------------- the chair
  {
    const cx = 88; // across
    const cz = 88; // out from the wall
    const seatY = 46;
    const seat = cam.level(seatY);
    const pad = quad(cx - 18, cz - 18, cx + 18, cz + 18, 4);
    for (const [dx, dz] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) {
      const legSide = cam.side(cx + dx);
      put(art.fill(legSide(quad(cz + dz - 3, 0, cz + dz + 3, seatY)), C.woodDeep));
      put(edge(legSide, quad(cz + dz - 3, 0, cz + dz + 3, seatY), { w: 1.6 }));
    }
    put(art.fill(seat(pad), mix(C.butter, C.paper, 0.4)));
    put(edge(seat, pad, { w: 1.6 }));
    put(art.fill(cam.facing(cz + 18)(quad(cx - 18, seatY - 4, cx + 18, seatY)), mix(C.butter, C.honey, 0.3)));
    put(edge(cam.facing(cz + 18), quad(cx - 18, seatY - 4, cx + 18, seatY), { w: 1.4 }));
    // a low back, leaning towards the desk
    const back = cam.facing(cz + 16);
    const backD = `M ${cx - 16} ${seatY} L ${cx - 14} ${seatY + 25} C ${cx} ${seatY + 29} ${cx + 7} ${seatY + 28} ${cx + 14} ${seatY + 25} L ${cx + 16} ${seatY} Z`;
    put(art.fill(back(backD), mix(C.butter, C.paper, 0.4)), edge(back, backD, { w: 1.6 }));
    put(art.hatch(back(backD), { angle: 70, gap: 9, w: 1, opacity: 0.3 }));
  }

  // ---------------------------------------- the shelf on the side wall, and a plant
  {
    const sh = S.shelf;
    const top = cam.level(sh.y);
    const plank = `M ${S.corner} ${sh.z0} L ${S.corner} ${sh.z1} L ${S.corner - 25} ${sh.z1 - 2} L ${S.corner - 25} ${sh.z0 + 2} Z`;
    put(art.fill(top(plank), C.wood), edge(top, plank, { w: 1.8 }));
    put(art.fill(cam.side(S.corner - 25)(quad(sh.z0 + 2, sh.y - 4, sh.z1 - 2, sh.y)), C.woodDeep));
    put(edge(cam.side(S.corner - 25), quad(sh.z0 + 2, sh.y - 4, sh.z1 - 2, sh.y), { w: 1.6 }));
    // books leaning against each other
    let z = sh.z0 + 7;
    for (const [h, lean, col] of [[26, 0, C.honey], [30, 0, C.paper], [24, 11, mix(C.butter, C.honey, 0.4)]]) {
      const bk = `M ${z} ${sh.y} L ${z + 5} ${sh.y} L ${z + 5 + lean * 0.1} ${sh.y + h} L ${z + lean * 0.1} ${sh.y + h} Z`;
      put(art.fill(B(bk), col), edge(B, bk, { w: 1.4 }));
      z += 6.5;
    }
    // the pot, and vines that fall in front of the shelf
    const potZ = sh.z1 - 16;
    const pot = `M ${potZ - 9} ${sh.y} L ${potZ + 9} ${sh.y} L ${potZ + 7} ${sh.y + 15} L ${potZ - 7} ${sh.y + 15} Z`;
    const rim = quad(potZ - 10.5, sh.y + 15, potZ + 10.5, sh.y + 19);
    const vines = [
      [potZ + 6, sh.y - 2, potZ + 13, sh.y - 20, potZ + 8, sh.y - 48, potZ + 12, sh.y - 74],
      [potZ - 4, sh.y - 2, potZ - 11, sh.y - 16, potZ - 7, sh.y - 38, potZ - 12, sh.y - 56],
      [potZ + 1, sh.y + 14, potZ + 2, sh.y + 26, potZ - 4, sh.y + 33, potZ - 12, sh.y + 35],
    ];
    const leaf = (zc, yc, deg, size) => {
      const a = (deg * Math.PI) / 180;
      const k = size / 10;
      const m = (d) => warpPath(d, (u, v) => [zc + (u * Math.cos(a) - v * Math.sin(a)) * k, yc + (u * Math.sin(a) + v * Math.cos(a)) * k]);
      const body = m('M 0 0 C 0 -3 3.5 -4.5 7 -2.5 C 8.6 -1.2 9.6 0 11 0.6 C 9 1.8 6.6 4 3.4 3.8 C 0.8 3.6 0 2 0 0 Z');
      put(art.fill(B(body), mix(C.leaf, C.honey, rand() * 0.4), { opacity: 0.9 }), edge(B, body, { w: 1.1 }));
    };
    for (const v of vines) {
      put(pen(B, `M ${v[0]} ${v[1]} C ${v[2]} ${v[3]} ${v[4]} ${v[5]} ${v[6]} ${v[7]}`, { w: 1.3 }));
      for (let i = 1; i <= 5; i++) {
        const t = i / 5.6;
        const u = 1 - t;
        const zc = u * u * u * v[0] + 3 * u * u * t * v[2] + 3 * u * t * t * v[4] + t * t * t * v[6];
        const yc = u * u * u * v[1] + 3 * u * u * t * v[3] + 3 * u * t * t * v[5] + t * t * t * v[7];
        leaf(zc, yc, (i % 2 ? 1 : -1) * (40 + rand() * 40) + 180, 7 + rand() * 4);
      }
    }
    put(art.fill(B(pot), C.paper), edge(B, pot, { w: 1.5 }));
    put(art.fill(B(rim), mix(C.paper, C.honey, 0.2)), edge(B, rim, { w: 1.5 }));
  }

  return { svg: out.join('\n'), cam, colors: C };
}
