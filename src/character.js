// character.js
// Cartoon Grace, drawn from simple paths.
//
//   look:  'before' = hair curlers + pajamas      'after' = blowout + polka-dot dress
//   style: one of STYLES below (how she is proportioned and outlined)
//
// The drawing is designed on a 400-wide board. The head and the body are each
// stretched by the style, so one set of paths gives three different characters.

import { PALETTE, makeCrayon, mix, warpPath, circle, roundRect, pattern } from './crayon.js';

export const STYLES = {
  storybook: { label: 'storybook', head: 1.08, bodyW: 1.0, bodyH: 0.76, lineWidth: 6, outline: true, face: 'dots' },
  sketch: { label: 'fashion sketch', head: 0.8, bodyW: 0.86, bodyH: 1.08, lineWidth: 3.4, outline: true, face: 'lashes' },
  soft: { label: 'soft crayon', head: 0.95, bodyW: 0.96, bodyH: 0.9, lineWidth: 0, outline: false, face: 'smile' },
};

const NECK_Y = 270; // the head scales around the chin, the body stretches down from it
const HAIR_LENGTH = 0.78; // how far the hair hangs, as a share of the body stretch

export function character({ style = 'storybook', look = 'after', seed = 4, prefix = 'grace', colors = {}, tilt } = {}) {
  const S = STYLES[style];
  const C = { ...PALETTE, pajama: PALETTE.blue, pajamaTrim: PALETTE.navy, dress: PALETTE.navy, ...colors };
  const pen = makeCrayon({ prefix, seed, lineWidth: S.lineWidth, outline: S.outline, lineColor: C.brown, paper: C.cream });
  const headTilt = tilt ?? (look === 'after' ? -4 : 3);

  // three ways of placing a point: on the head, on the body, or on the long hair
  const hp = (x, y) => [200 + (x - 200) * S.head, NECK_Y + (y - NECK_Y) * S.head];
  const bp = (x, y) => [200 + (x - 200) * S.bodyW, NECK_Y + (y - NECK_Y) * S.bodyH];
  const hairY = (y) => (y <= NECK_Y ? hp(0, y)[1] : NECK_Y + (y - NECK_Y) * S.bodyH * HAIR_LENGTH);
  const H = (d) => warpPath(d, hp);
  const B = (d) => warpPath(d, bp);
  const HAIR = (d) => warpPath(d, (x, y) => [hp(x, 0)[0], hairY(y)]);
  const LOCK = (d) => warpPath(d, (x, y) => [bp(x, 0)[0], hairY(y)]); // hair that rests on the shoulder

  const hs = S.head; // sizes on the face scale with the head
  const fw = (S.outline ? S.lineWidth * 0.62 : 3.6) * Math.max(hs, 0.85); // face line width
  const ink = C.hair;
  const hairOpts = { dense: true, tint: 0.3 };
  const strand = { color: mix(C.hair, C.brown, 0.8), w: Math.max(fw * 0.9, 2.8), always: true };

  const back = []; // hair behind everything (tilts with the head)
  const body = [];
  const head = []; // face and the hair around it (tilts)
  const front = []; // things held in front

  const dots = pattern(`${prefix}-dots`, 'dots', C.white, { size: 24 * S.bodyW, weight: 3.3 * S.bodyW });
  const stripes = pattern(`${prefix}-stripes`, 'stripes', C.white, { size: 15 * S.bodyW, weight: 3.2 });

  const armW = 22 * S.bodyW;
  const armHolding = B('M 250 314 C 264 344 282 374 296 400 C 310 378 322 352 330 326');

  // ---------- hair behind the head ----------
  if (look === 'after') {
    // the blowout: lifted at the crown, tucked in at the neck, a big curl at the end.
    // (her other side falls forward over the shoulder, see the front lock below)
    back.push(
      pen.shape(
        HAIR('M 200 76 C 140 70 92 122 94 196 C 95 236 100 262 104 292 C 108 316 124 334 146 340 L 158 344 L 242 344 L 254 350 C 248 364 250 382 262 392 C 284 410 322 400 326 368 C 330 338 310 320 302 292 C 296 262 305 236 306 196 C 308 122 260 70 200 76 Z'),
        C.hair,
        hairOpts,
      ),
    );
  } else {
    back.push(
      pen.shape(
        HAIR('M 200 98 C 144 94 110 138 112 200 C 113 250 110 300 108 352 C 107 380 120 396 140 390 L 160 370 L 240 370 L 260 390 C 280 396 293 380 292 352 C 290 300 287 250 288 200 C 290 138 256 94 200 98 Z'),
        C.hair,
        hairOpts,
      ),
    );
  }

  // ---------- body ----------
  if (look === 'after') {
    body.push(pen.limb(armHolding, C.skin, armW));
    // feet first, so the hem sits over the ankles
    body.push(pen.limb(B('M 186 738 L 186 770'), C.skin, 15 * S.bodyW), pen.limb(B('M 214 738 L 214 770'), C.skin, 15 * S.bodyW));
    body.push(pen.shape(circle(...bp(182, 780), 20 * S.bodyW, 8.5), mix(C.brown, C.cream, 0.15)));
    body.push(pen.shape(circle(...bp(218, 780), 20 * S.bodyW, 8.5), mix(C.brown, C.cream, 0.15)));

    body.push(pen.shape(B('M 187 252 L 187 292 L 213 292 L 213 252 Z'), C.skin));
    body.push(pen.shape(B('M 186 282 C 172 294 152 298 142 308 C 138 318 142 334 148 346 L 252 346 C 258 334 262 318 258 308 C 248 298 228 294 214 282 Z'), C.skin));

    const dress = B('M 150 326 C 154 352 160 376 164 398 C 150 470 118 640 100 742 C 150 758 250 758 300 742 C 282 640 250 470 236 398 C 240 376 246 352 250 326 L 233 316 L 200 350 L 167 316 Z');
    body.push(dots.def, pen.shape(dress, C.dress, { overlay: dots.overlay(dress), tint: 0.3, dense: true }));
    body.push(pen.stroke(B('M 166 399 Q 200 409 234 399'), { w: fw * 0.9 }));
    body.push(pen.limb(B('M 167 316 L 178 288'), C.dress, 4, { lw: 0 }), pen.limb(B('M 233 316 L 222 288'), C.dress, 4, { lw: 0 }));
    // necklace
    body.push(pen.stroke(B('M 187 286 Q 200 305 213 286'), { color: C.gold, w: 2.4, always: true }));
    body.push(pen.solid(circle(...bp(200, 298), 3.4), C.gold));
    // hand on hip, in front of the dress
    body.push(pen.limb(B('M 150 314 C 130 330 106 356 100 384 C 122 398 146 410 166 418'), C.skin, armW));
  } else {
    body.push(pen.limb(B('M 150 314 C 138 350 132 390 130 430 C 129 446 128 458 128 468'), C.skin, armW));
    body.push(pen.limb(armHolding, C.skin, armW));
    body.push(pen.shape(B('M 187 252 L 187 300 L 213 300 L 213 252 Z'), C.skin));
    // a bit of chest, so the open collar shows skin and not the hair behind
    body.push(pen.shape(B('M 186 284 C 176 292 168 298 164 306 L 172 336 L 228 336 L 236 306 C 232 298 224 292 214 284 Z'), C.skin, { line: false }));

    // slippers peek out from under the pajama legs
    body.push(pen.shape(circle(...bp(166, 776), 30 * S.bodyW, 13), C.butter));
    body.push(pen.shape(circle(...bp(234, 776), 30 * S.bodyW, 13), C.butter));
    const pants = B('M 144 470 C 142 560 138 660 136 752 L 192 756 L 199 566 L 201 566 L 208 756 L 264 752 C 262 660 258 560 256 470 Z');
    body.push(stripes.def, pen.shape(pants, C.pajama, { overlay: stripes.overlay(pants), tint: 0.35 }));

    const shirt = B('M 152 300 C 140 304 130 312 126 322 L 114 366 L 140 376 L 147 352 L 142 480 C 170 490 230 490 258 480 L 253 352 L 260 376 L 286 366 L 274 322 C 270 312 260 304 248 300 L 216 290 L 200 320 L 184 290 Z');
    body.push(pen.shape(shirt, C.pajama, { overlay: stripes.overlay(shirt), tint: 0.35 }));
    body.push(pen.stroke(B('M 200 320 L 200 484'), { w: fw }));
    body.push(pen.shape(B('M 184 290 L 200 320 L 176 326 L 168 300 Z'), C.pajama, { tint: 0.2 }));
    body.push(pen.shape(B('M 216 290 L 200 320 L 224 326 L 232 300 Z'), C.pajama, { tint: 0.2 }));
    body.push(pen.limb(B('M 115 366 L 139 375'), C.pajamaTrim, 3.5, { lw: 0 }), pen.limb(B('M 285 366 L 261 375'), C.pajamaTrim, 3.5, { lw: 0 }));
    for (const y of [352, 396, 440]) body.push(pen.solid(circle(...bp(200, y), 4.4), C.pajamaTrim));
    body.push(pen.limb(B('M 144 479 C 172 489 228 489 256 479'), C.pajamaTrim, 3.5, { lw: 0 }));
  }

  // ---------- face ----------
  head.push(pen.shape(H('M 126 186 C 124 128 160 104 200 104 C 240 104 276 128 274 186 C 273 232 240 268 200 268 C 160 268 127 232 126 186 Z'), C.skin));
  if (!S.outline) {
    // no outlines in this style, so a soft shadow separates the chin from the neck
    head.push(pen.stroke(H('M 150 246 C 166 266 234 266 250 246'), { color: mix(C.skin, C.brown, 0.3), w: 3, always: true }));
  }
  head.push(pen.shape(circle(...hp(151, 226), 13 * hs), C.blush, { line: false, under: false, opacity: 0.75 }));
  head.push(pen.shape(circle(...hp(249, 226), 13 * hs), C.blush, { line: false, under: false, opacity: 0.75 }));

  for (const side of [-1, 1]) {
    const ex = 200 + side * 30;
    if (S.face === 'dots') {
      head.push(pen.solid(circle(...hp(ex, 201), 7.6 * hs, 10.6 * hs), ink));
      head.push(pen.solid(circle(...hp(ex - 2.5, 196.5), 2.6 * hs), C.white));
      head.push(pen.stroke(H(`M ${ex + side * 6} 192 L ${ex + side * 13} 187`), { color: ink, w: fw * 0.7, always: true }));
      head.push(pen.stroke(H(`M ${ex + side * 8} 197 L ${ex + side * 15} 195`), { color: ink, w: fw * 0.7, always: true }));
      head.push(pen.stroke(H(`M ${ex - 12} 180 Q ${ex} 173 ${ex + 12} 179`), { color: ink, w: fw * 0.8, always: true }));
    } else if (S.face === 'lashes') {
      head.push(pen.solid(circle(...hp(ex, 202), 7.4 * hs, 8.8 * hs), ink));
      head.push(pen.solid(circle(...hp(ex - 2.4, 198.5), 2.5 * hs), C.white));
      head.push(pen.stroke(H(`M ${ex - 13} 201 Q ${ex} 187 ${ex + 13} 199`), { color: ink, w: fw * 1.25, always: true }));
      head.push(pen.stroke(H(`M ${ex + side * 12} 198 L ${ex + side * 19} 191`), { color: ink, w: fw, always: true }));
      head.push(pen.stroke(H(`M ${ex + side * 8} 193 L ${ex + side * 13} 185`), { color: ink, w: fw, always: true }));
      head.push(pen.stroke(H(`M ${ex - 14} 178 Q ${ex + side * 2} 169 ${ex + 14} 176`), { color: ink, w: fw, always: true }));
    } else {
      head.push(pen.stroke(H(`M ${ex - 11} 204 Q ${ex} 191 ${ex + 11} 204`), { color: ink, w: fw * 1.15, always: true }));
      head.push(pen.stroke(H(`M ${ex - 12} 181 Q ${ex} 175 ${ex + 12} 180`), { color: ink, w: fw * 0.8, always: true }));
    }
  }

  if (S.face === 'lashes') {
    head.push(pen.stroke(H('M 199 216 Q 205 225 198 227'), { color: mix(C.skin, C.brown, 0.55), w: fw * 0.9, always: true }));
    head.push(pen.solid(H('M 183 236 Q 192 232 200 236 Q 208 232 217 236 Q 200 256 183 236 Z'), C.rose));
    head.push(pen.stroke(H('M 183 236 Q 200 243 217 236'), { color: mix(C.rose, C.brown, 0.55), w: fw * 0.75, always: true }));
  } else if (S.face === 'dots') {
    head.push(pen.stroke(H('M 197 222 Q 200 226 203 222'), { color: mix(C.skin, C.brown, 0.6), w: fw * 0.7, always: true }));
    head.push(pen.solid(H('M 185 236 Q 200 240 215 236 Q 200 256 185 236 Z'), C.rose));
    head.push(pen.stroke(H('M 185 236 Q 200 240 215 236 Q 200 256 185 236 Z'), { color: ink, w: fw * 0.7, always: true }));
  } else {
    head.push(pen.stroke(H('M 189 236 Q 200 247 211 236'), { color: ink, w: fw, always: true }));
  }

  // ---------- hair in front ----------
  if (look === 'after') {
    // face-framing pieces that flick out at the cheek
    head.push(pen.shape(H('M 204 96 C 168 88 124 116 118 176 C 116 202 122 224 110 250 C 130 246 142 222 146 196 C 152 164 174 138 204 124 Z'), C.hair, hairOpts));
    head.push(pen.shape(H('M 204 96 C 244 88 280 118 284 176 C 286 202 280 224 292 250 C 272 246 260 222 256 196 C 250 164 232 138 204 124 Z'), C.hair, hairOpts));
    head.push(pen.stroke(H('M 196 100 C 170 104 148 120 136 146'), strand), pen.stroke(H('M 212 100 C 238 104 258 120 270 146'), strand));
    // the sweep of each curl
    back.push(pen.stroke(HAIR('M 298 300 C 308 322 318 338 318 358'), strand));
    back.push(pen.stroke(HAIR('M 310 372 C 300 392 278 394 266 382'), strand));
  } else {
    head.push(pen.shape(H('M 124 190 C 122 134 160 100 200 100 C 240 100 278 134 276 190 C 262 152 234 134 200 134 C 166 134 138 152 124 190 Z'), C.hair, hairOpts));
    // curlers: three across the top, one tucked by each ear
    const curler = (d, color, marks) => {
      head.push(pen.shape(d, color, { tint: 0.25 }));
      for (const m of marks) head.push(pen.stroke(m, { color: mix(color, C.brown, 0.45), w: Math.max(fw * 0.8, 2.6), always: true }));
    };
    const top = [
      [146, 106, -30, C.butter],
      [254, 106, 30, C.butter],
      [200, 86, 0, C.blue],
    ];
    for (const [cx, cy, deg, color] of top) {
      const [x, y] = hp(cx, cy);
      const w = 64 * hs;
      const h = 40 * hs;
      const a = (deg * Math.PI) / 180;
      const mark = (t) => {
        const px = x + Math.cos(a) * t * w;
        const py = y + Math.sin(a) * t * w;
        const nx = -Math.sin(a) * h * 0.26;
        const ny = Math.cos(a) * h * 0.26;
        return `M ${(px - nx).toFixed(1)} ${(py - ny).toFixed(1)} L ${(px + nx).toFixed(1)} ${(py + ny).toFixed(1)}`;
      };
      curler(roundRect(x, y, w, h, h * 0.45, deg), color, [mark(-0.2), mark(0), mark(0.2)]);
    }
    for (const cx of [104, 296]) {
      const [x, y] = hp(cx, 192);
      curler(circle(x, y, 22 * hs), C.blue, [circle(x, y, 9 * hs)]);
    }
  }

  // ---------- in front of everything ----------
  if (look === 'after') {
    // one curl falls forward over the shoulder
    front.push(pen.shape(LOCK('M 106 226 C 96 256 100 284 108 302 C 116 322 108 344 90 354 C 102 380 146 386 166 360 C 178 340 168 314 160 296 C 150 276 136 262 130 244 C 128 236 126 230 124 224 Z'), C.hair, hairOpts));
    front.push(pen.stroke(LOCK('M 118 262 C 122 288 142 310 138 338'), strand));
    front.push(pen.stroke(LOCK('M 108 358 C 122 370 142 368 152 354'), strand));
  }

  // the boba: straw, cup, tea, pearls, lid, then the hand around the middle
  const [bx, by] = bp(330, 326);
  const T = (d) => warpPath(d, (x, y) => [bx + x, by + y + 24]);
  const cup = T('M -26 -80 L 26 -80 L 20 6 Q 0 13 -20 6 Z');
  const strawLine = Math.min(S.lineWidth, 3);
  front.push(pen.limb(T('M 4 -30 L 13 -124'), C.navy, 7, { lw: strawLine }));
  front.push(pen.shape(cup, mix(C.blue, C.cream, 0.7), { line: false, tint: 0.2 }));
  front.push(pen.shape(T('M -24.5 -58 L 24.5 -58 L 20 6 Q 0 13 -20 6 Z'), C.tea, { line: false, tint: 0.25 }));
  for (const [px, py] of [[-11, -3], [0, 0], [11, -3], [-6, -12], [6, -12], [-15, -13], [15, -13], [0, -21]]) {
    front.push(pen.solid(circle(bx + px, by + py + 24, 4.6), C.pearl));
  }
  front.push(pen.stroke(cup, {}));
  front.push(pen.shape(T('M -28 -80 C -27 -103 27 -103 28 -80 Z'), mix(C.blue, C.cream, 0.55), { tint: 0.2 }));
  front.push(pen.limb(T('M 9.5 -86 L 13 -124'), C.navy, 7, { lw: strawLine }));
  front.push(pen.shape(circle(bx - 1, by + 1, 14 * S.bodyW, 11.5 * S.bodyW), C.skin));

  const [px, py] = hp(200, 266);
  const turn = (parts) => `<g transform="rotate(${headTilt} ${px.toFixed(1)} ${py.toFixed(1)})">${parts.join('\n')}</g>`;
  const top = look === 'before' ? hp(200, 58)[1] : hp(200, 70)[1];
  const bottom = bp(200, 792)[1];
  return {
    svg: [pen.defs(), turn(back), body.join('\n'), turn(head), front.join('\n')].join('\n'),
    top,
    bottom,
    width: 400,
  };
}
