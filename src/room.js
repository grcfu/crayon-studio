// room.js
// The window desk, drawn in ink and marker.
//
// Everything is placed in "room" coordinates (1920 x 1080 for the wide view)
// and passed through a camera, so a close-up is redrawn with the same pen
// rather than blown up.

import { PALETTE, mix, circle, roundRect, warpPath } from './crayon.js';
import { makeInk, camera, subCurve } from './ink.js';

export const rect = (x, y, w, h) => `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} L ${x} ${y + h} Z`;
// the same rectangle wound the other way, which punches a hole in a shape
const hole = (x, y, w, h) => `M ${x} ${y} L ${x} ${y + h} L ${x + w} ${y + h} L ${x + w} ${y} Z`;
const flipX = (d, about = 1000) => warpPath(d, (x, y) => [about * 2 - x, y]);

/** Where things stand, for anything placed in the room later. */
export const ROOM = {
  floorLine: 792, // where the wall meets the floor
  deskBack: 468, // far edge of the desk top
  deskFront: 502, // near edge of the desk top
  deskLeft: 650,
  deskRight: 1350,
  vanish: [960, 330],
};

export const ROOM_COLORS = {
  ...PALETTE,
  wall: PALETTE.butter,
  wallShade: '#d9bd73',
  floor: '#d2ab7c',
  floorLine: '#8f6845',
  wood: '#8b5a3c',
  woodDark: '#5d3b27',
  woodLight: '#b98a63',
  paint: '#fffdf8',
  paintShade: '#e4dccb',
  sky: '#cfe2f3',
  glass: '#dce9f3',
  leaf: '#86a372',
  leafDark: '#54744a',
  brass: '#d8a743',
  curtain: PALETTE.navy,
  rug: PALETTE.blue,
};

export function room({ seed = 21, prefix = 'room', cam = camera(), colors = {} } = {}) {
  const C = { ...ROOM_COLORS, ...colors };
  const art = makeInk({ prefix, seed, paper: C.cream, lineWidth: 2.2, frame: cam, slip: 1.7 });
  const { rand } = art;
  const T = cam.T;
  const z = cam.zoom;
  const out = [art.defs()];
  const put = (...parts) => out.push(...parts);
  const pen = (d, opts) => art.line(T(d), opts);
  const edge = (d, opts) => art.outline(T(d), { over: 2.5, ...opts });
  const softInk = mix(C.wood, art.ink, 0.5);

  // an edge that wavers the way the end of a row of marker strokes does
  const ragged = (x0, x1, y, amp) => {
    let s = '';
    const dir = Math.sign(x1 - x0);
    for (let x = x0; dir * (x1 - x) > 0; x += dir * (38 + rand() * 40)) s += ` L ${Math.round(x)} ${Math.round(y + (rand() - 0.5) * amp)}`;
    return s + ` L ${x1} ${Math.round(y + (rand() - 0.5) * amp)}`;
  };

  // ---------- wall ----------
  const wall = `M 36 40${ragged(36, 1884, 38, 16)} L 1886 764 L 34 764 Z`;
  put(art.marker(T(wall), C.wall, { angle: 85, band: 58, tint: 0.2, opacity: 0.62, loose: 0, deepen: 0.42 }));

  // ---------- floor ----------
  const floorTop = ROOM.floorLine;
  const floor = `M 34 ${floorTop} L 1886 ${floorTop} L 1884 1046${ragged(1884, 36, 1048, 14)} Z`;
  put(art.marker(T(floor), C.floor, { angle: 3, band: 34, tint: 0.3, opacity: 0.72 }));
  // boards running away from us, towards one vanishing point
  const [vx, vy] = ROOM.vanish;
  const boards = [];
  for (let xt = 60 + rand() * 30; xt < 1870; xt += 74 + rand() * 22) boards.push(xt);
  const at = (xt, y) => vx + (xt - vx) * ((y - vy) / (floorTop - vy));
  for (const xt of boards) {
    let y1 = 1046;
    let xb = at(xt, y1);
    if (xb < 40 || xb > 1880) {
      const lim = xb < 40 ? 40 : 1880;
      y1 = floorTop + ((lim - xt) / (xb - xt)) * (y1 - floorTop);
      xb = lim;
    }
    put(pen(`M ${xt.toFixed(1)} ${floorTop + 2} L ${xb.toFixed(1)} ${y1.toFixed(1)}`, { w: 1.3, taper: 'soft', color: C.floorLine, opacity: 0.75 }));
  }
  // a few board ends
  for (let i = 0; i + 1 < boards.length; i += 2 + Math.floor(rand() * 3)) {
    const y = floorTop + 24 + rand() * 220;
    const a = at(boards[i], y);
    const b = at(boards[i + 1], y);
    if (a > 44 && b < 1876) put(pen(`M ${a.toFixed(1)} ${y.toFixed(1)} L ${b.toFixed(1)} ${(y + 1).toFixed(1)}`, { w: 1.2, taper: 'soft', color: C.floorLine, opacity: 0.7 }));
  }

  // ---------- skirting board ----------
  const skirting = rect(34, 760, 1852, 32);
  put(art.fill(T(skirting), C.paint, { tint: 0.1 }));
  put(pen('M 34 760 L 1886 761', { w: 1.9, taper: 'soft', wander: 1.1 }), pen('M 34 792 L 1886 791', { w: 2.3, taper: 'soft', wander: 1.1 }));
  put(pen('M 40 768 L 1880 768', { w: 1, taper: 'soft', color: softInk, opacity: 0.5, wander: 0.9 }));

  // ---------- a mirror leaning on the wall ----------
  {
    const frame = 'M 76 806 L 78 330 C 78 264 108 238 144 238 C 180 238 210 264 210 330 L 212 806 Z';
    const glass = 'M 91 794 L 92 332 C 92 276 114 253 144 253 C 174 253 196 276 196 332 L 197 794 Z';
    put(art.marker(T('M 212 440 L 232 470 L 232 760 L 212 760 Z'), C.wallShade, { angle: 80, band: 20, under: false, opacity: 0.55 }));
    put(art.fill(T(frame), C.woodLight, { tint: 0.2 }));
    put(art.marker(T(glass), C.glass, { angle: 58, band: 26, tint: 0.5, opacity: 0.7 }));
    put(pen('M 108 470 L 168 300', { w: 7, color: C.paint, opacity: 0.85, taper: 'both' }), pen('M 126 520 L 176 380', { w: 3, color: C.paint, opacity: 0.8, taper: 'both' }));
    put(edge(frame), edge(glass, { w: 1.6 }));
  }

  // ---------- window ----------
  {
    const sky = rect(812, 112, 376, 296);
    put(art.marker(T(sky), C.sky, { angle: 28, band: 30, tint: 0.45, opacity: 0.7 }));
    // clouds are just the paper left bare, with a pen line under them
    const cloudA = 'M 846 196 C 838 180 858 168 872 178 C 878 158 912 158 916 180 C 936 174 948 196 932 206 L 854 207 C 844 207 840 201 846 196 Z';
    const cloudB = 'M 1066 316 C 1058 302 1076 292 1088 300 C 1094 282 1124 284 1126 302 C 1142 298 1150 314 1138 322 L 1072 323 C 1064 323 1060 320 1066 316 Z';
    put(art.flat(T(cloudA), C.paint), art.flat(T(cloudB), C.paint));
    put(pen('M 850 207 L 934 206', { w: 1.1, color: mix(C.sky, C.navy, 0.45), taper: 'both' }), pen('M 1070 323 L 1140 322', { w: 1.1, color: mix(C.sky, C.navy, 0.45), taper: 'both' }));
    // tree tops
    const treeA = 'M 812 408 L 812 362 C 826 336 858 338 868 360 C 886 344 914 356 916 384 C 934 386 942 398 940 408 Z';
    const treeB = 'M 1188 408 L 1188 340 C 1170 322 1142 332 1138 358 C 1118 358 1106 382 1112 408 Z';
    put(art.fill(T(treeA), C.leaf, { tint: 0.25 }), art.fill(T(treeB), C.leaf, { tint: 0.25 }));
    put(art.hatch(T(treeA), { angle: 62, gap: 9, w: 1, color: C.leafDark, opacity: 0.7 }), art.hatch(T(treeB), { angle: 62, gap: 9, w: 1, color: C.leafDark, opacity: 0.7 }));

    const frame =
      rect(800, 100, 400, 320) + ' ' + hole(814, 114, 180, 112) + ' ' + hole(1006, 114, 180, 112) + ' ' + hole(814, 238, 180, 168) + ' ' + hole(1006, 238, 180, 168);
    put(art.fill(T(frame), C.paint, { tint: 0.1 }));
    // the frame's shadow on the glass, as pen hatching
    for (const [x, y, w, h] of [[814, 114, 180, 112], [1006, 114, 180, 112], [814, 238, 180, 168], [1006, 238, 180, 168]]) {
      put(art.hatch(T(rect(x, y, w, 9)), { angle: 115, gap: 5, w: 0.9, color: softInk, opacity: 0.55, inset: 0.5 }));
    }
    put(edge(frame, { w: 2 }));
    const sill = 'M 786 420 L 1214 420 L 1220 436 L 780 436 Z';
    put(art.fill(T(sill), C.paint, { tint: 0.1 }), edge(sill));
  }

  // ---------- curtains ----------
  {
    const rod = rect(700, 71, 600, 9);
    put(art.fill(T(rod), C.wood, { tint: 0.2 }), edge(rod, { w: 1.7 }));
    for (const x of [692, 1308]) put(art.fill(T(circle(x, 75.5, 9.5)), C.wood, { tint: 0.2 }), edge(circle(x, 75.5, 9.5), { w: 1.7, over: 0 }));

    const upper = 'M 722 82 L 868 82 C 874 170 850 262 804 320 L 718 320 C 714 240 716 160 722 82 Z';
    const tail = 'M 718 342 L 802 342 C 808 380 814 418 818 452 C 790 460 740 460 708 452 C 712 418 714 380 718 342 Z';
    const tie = 'M 710 320 Q 760 329 808 318 L 809 342 Q 760 353 709 345 Z';
    const upperFolds = ['M 748 86 C 744 170 738 250 734 316', 'M 778 86 C 778 170 764 250 752 316', 'M 810 86 C 814 170 794 250 772 316', 'M 840 86 C 846 170 822 256 790 316'];
    const tailFolds = ['M 736 348 C 734 384 730 420 728 452', 'M 760 348 C 762 384 764 420 766 456', 'M 784 348 C 790 384 796 420 800 454'];
    const sheen = ['M 762 96 C 762 170 752 240 744 300', 'M 826 96 C 830 170 810 240 784 300', 'M 748 356 C 748 384 746 420 746 444'];
    const deep = mix(C.curtain, '#000000', 0.5);
    const pale = mix(C.curtain, C.blue, 0.42);
    for (const m of [(d) => d, flipX]) {
      for (const [d, angle] of [[upper, 96], [tail, 88]]) {
        const p = T(m(d));
        put(art.marker(p, C.curtain, { angle: m === flipX ? 180 - angle : angle, band: 22, tint: 0.22, opacity: 0.85 }));
      }
      for (const d of sheen) put(pen(m(d), { w: 5.5, color: pale, opacity: 0.55 }));
      put(art.dots(T(m(upper)), C.paint, { size: 23 * z, r: 3.1 * z }), art.dots(T(m(tail)), C.paint, { size: 23 * z, r: 3.1 * z }));
      for (const d of upperFolds) put(pen(m(d), { w: 2, color: deep, opacity: 0.8 }));
      for (const d of tailFolds) put(pen(m(d), { w: 2, color: deep, opacity: 0.8 }));
      put(edge(m(upper), { over: 0 }), edge(m(tail), { over: 0 }));
      put(art.fill(T(m(tie)), C.butter, { tint: 0.15 }), edge(m(tie), { w: 1.8, over: 0 }));
      // rings on the rod
      for (const x of [730, 762, 795, 828, 860]) put(edge(m(circle(x, 76, 6.5, 8)), { w: 1.3, over: 0, color: softInk }));
    }
  }

  // ---------- shelf with books, a little frame and a trailing plant ----------
  {
    const plank = 'M 1432 178 L 1814 176 L 1815 193 L 1431 195 Z';
    put(art.marker(T('M 1440 195 L 1812 195 L 1800 212 L 1452 212 Z'), C.wallShade, { angle: 4, band: 14, under: false, opacity: 0.6 }));
    // books
    const books = [
      [rect(1452, 102, 23, 76), C.navy],
      [rect(1477, 92, 19, 86), C.paint],
      [roundRect(1517, 137, 22, 84, 2, 11), C.blue],
    ];
    for (const [d, col] of books) put(art.fill(T(d), col, { tint: 0.2 }), edge(d, { w: 1.7 }));
    put(pen('M 1453 118 L 1474 118', { w: 2.4, color: C.butter, taper: 'none' }), pen('M 1478 110 L 1495 110', { w: 2.4, color: C.blue, taper: 'none' }), pen('M 1478 160 L 1495 160', { w: 2.4, color: C.blue, taper: 'none' }));
    // a small frame with a heart in it
    const frame = rect(1568, 110, 60, 68) + ' ' + hole(1577, 119, 42, 50);
    put(art.fill(T(rect(1577, 119, 42, 50)), C.cream, { tint: 0 }), art.fill(T(frame), C.woodLight, { tint: 0.2 }), edge(frame, { w: 1.6 }));
    const heart = 'M 1598 158 C 1584 148 1586 134 1594 134 C 1597 134 1598 137 1598 139 C 1598 137 1599 134 1602 134 C 1610 134 1612 148 1598 158 Z';
    put(art.fill(T(heart), C.rose, { tint: 0.2 }), edge(heart, { w: 1.2, over: 0 }));
    put(art.fill(T(plank), C.wood, { tint: 0.2 }), edge(plank, { w: 2 }));

    // the plant
    const vines = [
      [1782, 122, 1842, 142, 1816, 300, 1834, 468],
      [1768, 120, 1814, 170, 1790, 262, 1802, 384],
      [1726, 122, 1692, 140, 1704, 202, 1694, 262],
      [1748, 118, 1736, 86, 1700, 80, 1668, 100],
    ];
    const leafAt = (x, y, deg, size) => {
      const a = (deg * Math.PI) / 180;
      const k = size / 38;
      const move = (d) => warpPath(d, (px, py) => [x + (px * Math.cos(a) - py * Math.sin(a)) * k, y + (px * Math.sin(a) + py * Math.cos(a)) * k]);
      const body = move('M 0 0 C 0 -10 12 -15 24 -8 C 30 -4 34 0 39 2 C 31 6 23 14 12 13 C 3 12 0 7 0 0 Z');
      const dark = rand() < 0.4;
      return art.fill(T(body), dark ? C.leafDark : C.leaf, { tint: 0.2 }) + edge(body, { w: 1.3, over: 0 }) + pen(move('M 2 1 Q 18 3 35 2'), { w: 0.9, color: mix(C.leafDark, art.ink, 0.4) });
    };
    const point = (c, t) => {
      const s = subCurve(c, t, Math.min(1, t + 0.02));
      return [s[0], s[1], (Math.atan2(s[7] - s[1], s[6] - s[0]) * 180) / Math.PI];
    };
    const pot = 'M 1716 132 L 1790 132 L 1782 178 L 1724 178 Z';
    const rim = 'M 1710 121 L 1796 121 L 1795 134 L 1711 134 Z';
    // leaves behind the pot first, then the pot, then what spills over the front
    for (const deg of [-150, -118, -86, -52, -24]) put(leafAt(1753 + (rand() - 0.5) * 30, 122, deg + (rand() - 0.5) * 14, 34 + rand() * 10));
    put(art.fill(T(pot), C.paint, { tint: 0.1 }), art.fill(T('M 1718 146 L 1788 146 L 1786 158 L 1720 158 Z'), C.navy, { tint: 0.2 }), edge(pot, { w: 1.8 }));
    put(art.fill(T(rim), C.paint, { tint: 0.1 }), edge(rim, { w: 1.8 }));
    vines.forEach((v, i) => {
      put(pen(`M ${v[0]} ${v[1]} C ${v[2]} ${v[3]} ${v[4]} ${v[5]} ${v[6]} ${v[7]}`, { w: 1.7, color: C.leafDark, taper: 'end' }));
      const n = [9, 7, 4, 3][i];
      for (let k = 1; k <= n; k++) {
        const [x, y, deg] = point(v, (k - 0.25 + rand() * 0.3) / (n + 0.4));
        const side = k % 2 ? 1 : -1;
        put(leafAt(x, y, deg + side * (48 + rand() * 30), 30 + rand() * 12 - k * 0.6));
      }
    });
  }

  // ---------- desk ----------
  {
    const L = ROOM.deskLeft;
    const R = ROOM.deskRight;
    const under = ROOM.deskFront + 17; // the underside of the top
    // its shadow on the wall and the floor
    const wallShadow = rect(L + 30, under, 440, 760 - under);
    put(art.marker(T(wallShadow), C.wallShade, { angle: 84, band: 30, under: false, opacity: 0.6 }));
    put(art.hatch(T(rect(L + 38, under + 24, 430, 70)), { angle: 122, gap: 11, w: 1.1, color: mix(C.wallShade, C.brown, 0.6), opacity: 0.6, inset: 1 }));
    put(art.marker(T(rect(L + 30, 762, 440, 28)), C.paintShade, { angle: 84, band: 30, under: false, opacity: 0.8 }));
    const floorShadow = `M ${L + 6} 800 L ${R - 6} 800 L ${R + 16} 846 L ${L - 14} 846 Z`;
    put(art.marker(T(floorShadow), mix(C.floor, C.woodDark, 0.5), { angle: 3, band: 16, under: false, opacity: 0.55 }));

    // a stool tucked underneath
    const legs = ['M 812 698 L 800 824 L 812 824 L 826 698 Z', 'M 902 698 L 916 824 L 928 824 L 916 698 Z', 'M 858 698 L 858 806 L 870 806 L 870 698 Z'];
    for (const d of legs) put(art.fill(T(d), C.woodLight, { tint: 0.2 }), edge(d, { w: 1.7 }));
    put(pen('M 808 766 L 922 766', { w: 3.2, color: C.woodLight, taper: 'none' }), pen('M 808 763 L 922 763', { w: 1.2, taper: 'soft' }), pen('M 808 769 L 922 769', { w: 1.2, taper: 'soft' }));
    const seat = roundRect(864, 678, 178, 46, 21);
    put(art.fill(T(seat), C.blue, { tint: 0.2 }), art.crayon(T(seat), mix(C.blue, C.navy, 0.35), { angle: 20, gap: 6, w: 2.6, opacity: 0.45 }));
    put(art.dashed(T('M 790 686 Q 864 698 938 686'), { w: 1.3, on: 7, off: 6, color: C.paint }), edge(seat, { over: 0 }));

    // leg and rail
    const leg = rect(L + 14, under, 24, 826 - under);
    const rail = rect(L + 38, under, 432, 24);
    put(art.marker(T(rail), C.woodDark, { angle: 2, band: 12, tint: 0.2, opacity: 0.85 }), edge(rail, { w: 1.8 }));
    put(art.marker(T(leg), C.wood, { angle: 88, band: 13, tint: 0.2, opacity: 0.85 }), edge(leg));

    // drawers
    const unit = rect(L + 468, under, 224, 820 - under);
    put(art.fill(T(unit), C.paint, { tint: 0.1 }));
    put(art.marker(T(rect(L + 468, under, 224, 13)), C.paintShade, { angle: 2, band: 9, under: false, opacity: 0.9 }));
    put(edge(unit));
    const tall = (820 - under - 14 - 3 * 10) / 3;
    for (let i = 0; i < 3; i++) {
      const y = under + 16 + i * (tall + 10);
      const drawer = rect(L + 480, y, 200, tall);
      put(edge(drawer, { w: 1.6 }));
      put(art.hatch(T(rect(L + 482, y + tall - 14, 196, 12)), { angle: 135, gap: 6, w: 0.9, color: softInk, opacity: 0.45, inset: 0.5 }));
      const knob = circle(L + 580, y + tall * 0.46, 8.5);
      put(art.fill(T(knob), C.brass, { tint: 0.2 }), edge(knob, { w: 1.5, over: 0 }));
    }
    for (const x of [L + 474, L + 668]) put(art.fill(T(rect(x, 820, 18, 8)), C.wood, { tint: 0.2 }), edge(rect(x, 820, 18, 8), { w: 1.5 }));

    // the top: the surface we look down on, then its front edge
    const top = `M ${L + 14} ${ROOM.deskBack} L ${R - 14} ${ROOM.deskBack} L ${R + 2} ${ROOM.deskFront} L ${L - 2} ${ROOM.deskFront} Z`;
    const front = `M ${L - 2} ${ROOM.deskFront} L ${R + 2} ${ROOM.deskFront} L ${R + 1} ${under} L ${L - 1} ${under} Z`;
    put(art.marker(T(top), C.woodLight, { angle: 2, band: 13, tint: 0.2, opacity: 0.8 }));
    put(art.marker(T(front), C.wood, { angle: 2, band: 9, tint: 0.2, opacity: 0.88 }));
    for (const [x0, x1, dy] of [[700, 900, 11], [960, 1290, 8], [760, 1080, 22], [1120, 1320, 24]]) {
      const y = ROOM.deskBack + dy;
      put(pen(`M ${x0} ${y} Q ${(x0 + x1) / 2} ${y + 3} ${x1} ${y + 1}`, { w: 1, color: C.woodDark, opacity: 0.55 }));
    }
    put(edge(top), edge(front));
  }

  // ---------- rug ----------
  {
    const rug = circle(455, 952, 400, 78);
    put(art.marker(T(rug), C.rug, { angle: 10, band: 30, tint: 0.3, opacity: 0.78 }));
    put(art.crayon(T(rug), mix(C.rug, C.navy, 0.3), { angle: -24, gap: 8, w: 3.2, opacity: 0.4 }));
    put(art.dashed(T(circle(455, 952, 366, 61)), { w: 2.2, on: 13, off: 10, color: C.paint }));
    put(edge(rug, { over: 0, maxLen: 220 }));
  }

  return { svg: out.join('\n'), colors: C };
}
