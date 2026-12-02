// character.js
// Cartoon Grace, drawn from hand-written paths on a 400-wide board.
//
//   look: 'before' = pajamas, blowout with one last roller going in
//         'after'  = navy polka-dot dress, blowout finished
//
// Everything is plain path data, so any colour can be swapped (see `colors`)
// and the same drawing can be redrawn with a new wobble for each frame (`seed`).

import { PALETTE, makeCrayon, mix, warpPath, circle, roundRect, pattern } from './crayon.js';

export const BOARD = { width: 400, top: -18, bottom: 842 };

const CHIN = [200, 176];
const FACE_SCALE = 0.743; // the face was designed on a bigger board; this fits it to the body
const mirror = (d) => warpPath(d, (x, y) => [400 - x, y]);
const open = (d) => d.replace(/\s*Z\s*$/, '');
// face paths are written on the design board and placed so the chin lands on CHIN
const fx = (x) => CHIN[0] + (x - 200) * FACE_SCALE;
const fy = (y) => CHIN[1] + (y - 268) * FACE_SCALE;
const F = (d) => warpPath(d, (x, y) => [fx(x), fy(y)]);
// everything below the hips is drawn a little shorter than first sketched
const LEGS = (d) => warpPath(d, (x, y) => [x, y > 430 ? 430 + (y - 430) * 0.88 : y]);

export function character({ look = 'after', seed = 4, prefix = 'grace', colors = {}, tilt } = {}) {
  const C = {
    ...PALETTE,
    hair: '#2e2019',
    pajama: PALETTE.blue,
    pajamaTrim: PALETTE.navy,
    dress: PALETTE.navy,
    roller: PALETTE.butter,
    ...colors,
  };
  const LW = 2.6;
  const ink = mix(C.brown, C.hair, 0.5);
  const pen = makeCrayon({ prefix, seed, lineWidth: LW, lineColor: ink, paper: C.cream, wobble: 1.8 });
  const headTilt = tilt ?? (look === 'after' ? -3 : 2.5);

  const shade = mix(C.skin, C.brown, 0.42); // soft lines on skin
  const hairOpts = { dense: true, tint: 0.3 };
  const strand = { color: mix(C.hair, C.brown, 0.8), w: 1.7 };
  const shine = { color: mix(C.brown, C.cream, 0.22), w: 2 };
  const fine = (d, color = ink, w = 1.6) => pen.stroke(d, { color, w });

  const back = []; // hair behind everything (tilts with the head)
  const body = [];
  const head = []; // face and hair around it (tilts)
  const locks = []; // hair that falls in front of the shoulders (tilts)
  const front = []; // the drink, and anything held in front of the hair

  const dots = pattern(`${prefix}-dots`, 'dots', C.white, { size: 17, weight: 2.3 });
  const stripes = pattern(`${prefix}-stripes`, 'stripes', C.white, { size: 12, weight: 2.6 });

  // ---------- arms (each is one closed shape: arm and hand together) ----------
  // The outline is left open where the arm meets the body, so no line cuts
  // across the skin there.
  const armHolding =
    'M 254 220 C 260 222 263 226 264 232 C 274 262 285 292 294 317 C 299 300 304 282 309 262 ' +
    'C 306 250 305 236 307 222 C 309 210 320 206 327 213 C 333 220 333 240 331 250 C 329 258 326 262 323 266 ' +
    'C 319 296 311 328 304 356 C 300 366 288 364 283 355 C 271 322 254 290 240 266 Z';
  const armOnHip =
    'M 146 220 C 138 228 134 240 131 254 C 122 284 108 318 98 346 C 94 356 96 366 103 361 ' +
    'C 118 376 136 394 150 409 C 153 420 162 428 172 431 C 181 433 187 427 185 419 C 181 410 172 402 162 398.6 ' +
    'C 148 382 134 366 121 351 C 134 318 150 290 160 266 Z';
  // raised to the top of her head, holding the roller
  const armRaised =
    'M 158 214 C 146 196 124 164 104 135 C 118 106 136 68 150 40 C 156 32 164 24 174 20 C 182 18 186 10 180 6 ' +
    'C 166 4 150 16 137 33 C 122 62 100 102 83.3 131.1 C 78 138 78 144 82.6 141.7 C 102 172 124 208 139.3 238.5 ' +
    'C 146 250 152 260 158 268 Z';
  const arm = (d) => pen.shape(d, C.skin, { lineD: open(d) });

  // ---------- hair behind the head: layered, flicking out at the ends ----------
  back.push(
    pen.shape(
      'M 200 14 C 156 10 120 42 118 96 C 116 128 128 152 124 178 C 122 194 110 202 94 206 C 110 214 126 212 132 222 C 132 240 118 252 100 260 C 122 268 146 262 156 246 ' +
        'L 244 246 C 254 262 278 268 300 260 C 282 252 268 240 268 222 C 274 212 290 214 306 206 C 290 202 278 194 276 178 C 272 152 284 128 282 96 C 280 42 244 10 200 14 Z',
      C.hair,
      hairOpts,
    ),
  );
  for (const d of ['M 128 158 C 126 182 116 196 102 205', 'M 136 226 C 134 240 122 251 108 258', 'M 138 196 C 136 206 130 212 122 213', 'M 144 232 C 142 244 136 252 128 257']) {
    back.push(pen.stroke(d, strand), pen.stroke(mirror(d), strand));
  }

  // ---------- body ----------
  if (look === 'after') {
    // sandals peek out under the hem
    const foot = LEGS('M 178 848 L 178 874 C 174 884 176 892 186 892 C 196 892 199 886 197 876 L 195 848 Z');
    body.push(pen.shape(foot, C.skin), pen.shape(mirror(foot), C.skin));
    const strap = LEGS('M 176 878 L 198 877');
    body.push(pen.stroke(strap, { color: C.brown, w: 3.2 }), pen.stroke(mirror(strap), { color: C.brown, w: 3.2 }));

    // neck, shoulders and chest
    body.push(
      pen.shape(
        'M 185 158 L 185 198 C 174 206 160 212 148 218 C 142 222 142 232 146 240 L 158 268 L 164 300 L 236 300 L 242 268 L 254 240 C 258 232 258 222 252 218 C 240 212 226 206 215 198 L 215 158 Z',
        C.skin,
      ),
    );
    body.push(fine('M 170 222 Q 183 227 194 224', shade, 1.4), fine(mirror('M 170 222 Q 183 227 194 224'), shade, 1.4));

    const dress = LEGS(
      'M 172 250 C 166 256 161 262 158 270 C 162 300 168 330 172 356 C 164 380 156 404 152 430 C 138 560 118 720 104 850 ' +
        'C 136 864 170 856 200 864 C 230 856 264 864 296 850 C 282 720 262 560 248 430 C 244 404 236 380 228 356 ' +
        'C 232 330 238 300 242 270 C 239 262 234 256 228 250 C 220 262 210 274 200 284 C 190 274 180 262 172 250 Z',
    );
    body.push(dots.def, pen.shape(dress, C.dress, { overlay: dots.overlay(dress), tint: 0.3, dense: true }));
    const fold = { color: mix(C.dress, C.cream, 0.28), w: 1.6 };
    body.push(pen.stroke('M 173 357 Q 200 365 227 357', fold));
    for (const d of ['M 190 374 C 184 520 174 700 166 856', 'M 214 378 C 222 520 236 700 244 858', 'M 232 460 C 244 580 260 730 270 856']) {
      body.push(pen.stroke(LEGS(d), fold));
    }
    body.push(pen.stroke('M 173 251 L 178 208', { color: C.dress, w: 3 }), pen.stroke('M 227 251 L 222 208', { color: C.dress, w: 3 }));
    // necklace
    body.push(pen.stroke('M 188 203 Q 200 221 212 203', { color: C.gold, w: 1.6 }), pen.solid(circle(200, 213, 2.6), C.gold));

    // arms go on after the dress, so the hand rests on the hip in front of it
    body.push(arm(armOnHip), fine('M 166 410 L 177 425', shade, 1.4), fine('M 160 416 L 169 429', shade, 1.4));
    body.push(arm(armHolding));
  } else {
    body.push(arm(armHolding));
    // neck and the bit of chest inside the open collar
    body.push(pen.shape('M 185 158 L 185 204 C 180 214 176 224 176 238 L 224 238 C 224 224 220 214 215 204 L 215 158 Z', C.skin));

    // slippers
    body.push(pen.shape(circle(168, 829, 30, 10.5), C.butter), pen.shape(circle(232, 829, 30, 10.5), C.butter));
    const pants = LEGS('M 152 432 C 150 540 146 700 142 868 L 194 870 L 199 514 L 201 514 L 206 870 L 258 868 C 254 700 250 540 248 432 Z');
    body.push(stripes.def, pen.shape(pants, C.pajama, { overlay: stripes.overlay(pants), tint: 0.35 }));

    // shirt body, with the sleeve on her raised arm added afterwards
    const shirt =
      'M 174 204 C 168 207 162 210 158 214 L 158 276 C 158 330 156 388 152 440 C 180 448 220 448 248 440 C 244 388 242 330 242 276 ' +
      'L 248 302 L 276 294 L 268 248 C 266 236 262 226 254 220 C 246 214 236 208 226 204 L 200 240 Z';
    body.push(pen.shape(shirt, C.pajama, { overlay: stripes.overlay(shirt), tint: 0.35 }));
    body.push(fine('M 200 240 L 200 442', ink, 1.6));
    const collar = 'M 174 204 L 200 240 L 180 251 L 164 216 Z';
    body.push(pen.shape(collar, C.pajama, { tint: 0.2 }), pen.shape(mirror(collar), C.pajama, { tint: 0.2 }));
    const trim = { color: C.pajamaTrim, w: 2.4 };
    body.push(pen.stroke(mirror('M 125 294 L 151 301.5'), trim));
    body.push(pen.stroke('M 153 439 C 180 447 220 447 247 439', trim));
    body.push(pen.stroke('M 216 298 L 236 298 L 235 318 Q 226 322 217 318 Z', { color: ink, w: 1.5 }), pen.stroke('M 216 302 L 236 302', trim));
    for (const y of [272, 314, 356, 398]) body.push(pen.solid(circle(200, y, 3.1), C.pajamaTrim));
  }

  // ---------- face ----------
  head.push(pen.shape(F('M 126 186 C 124 128 160 104 200 104 C 240 104 276 128 274 186 C 273 232 240 268 200 268 C 160 268 127 232 126 186 Z'), C.skin));
  head.push(pen.shape(circle(fx(151), fy(226), 13 * FACE_SCALE), C.blush, { line: false, under: false, opacity: 0.72 }));
  head.push(pen.shape(circle(fx(249), fy(226), 13 * FACE_SCALE), C.blush, { line: false, under: false, opacity: 0.72 }));

  const fw = 1.75; // face line width
  for (const side of [-1, 1]) {
    const ex = 200 + side * 30;
    head.push(pen.solid(circle(fx(ex), fy(202), 7.4 * FACE_SCALE, 8.8 * FACE_SCALE), C.hair));
    head.push(pen.solid(circle(fx(ex - 2.4), fy(198.5), 2.5 * FACE_SCALE), '#ffffff'));
    head.push(pen.stroke(F(`M ${ex - 13} 201 Q ${ex} 187 ${ex + 13} 199`), { color: C.hair, w: fw * 1.25 }));
    head.push(pen.stroke(F(`M ${ex + side * 12} 198 L ${ex + side * 19} 191`), { color: C.hair, w: fw }));
    head.push(pen.stroke(F(`M ${ex + side * 8} 193 L ${ex + side * 13} 185`), { color: C.hair, w: fw }));
    head.push(pen.stroke(F(`M ${ex - 14} 178 Q ${ex + side * 2} 169 ${ex + 14} 176`), { color: C.hair, w: fw }));
  }
  head.push(pen.stroke(F('M 199 216 Q 205 225 198 227'), { color: mix(C.skin, C.brown, 0.55), w: fw * 0.9 }));
  head.push(pen.solid(F('M 183 236 Q 192 232 200 236 Q 208 232 217 236 Q 200 256 183 236 Z'), C.rose));
  head.push(pen.stroke(F('M 183 236 Q 200 243 217 236'), { color: mix(C.rose, C.brown, 0.55), w: fw * 0.75 }));

  // ---------- hair around the face: a deep side part and swooping curtain bangs ----------
  head.push(pen.shape('M 184 28 C 164 22 134 40 126 86 C 122 110 130 130 116 148 C 134 150 148 136 150 116 C 152 94 164 72 184 58 Z', C.hair, hairOpts));
  head.push(pen.shape('M 184 28 C 216 12 268 32 276 88 C 280 112 272 130 286 148 C 268 150 252 138 248 118 C 244 94 226 76 184 58 Z', C.hair, hairOpts));
  for (const d of [
    'M 190 36 C 222 30 258 50 266 92',
    'M 192 46 C 220 46 246 66 254 100',
    'M 190 54 C 212 58 234 74 244 98',
    'M 268 100 C 270 120 268 134 278 146',
    'M 180 36 C 160 36 140 54 134 90',
    'M 180 48 C 164 52 150 70 146 98',
    'M 132 98 C 130 118 132 132 122 146',
  ]) {
    head.push(pen.stroke(d, strand));
  }
  head.push(pen.stroke('M 210 30 C 236 32 258 50 268 78', shine), pen.stroke('M 166 34 C 152 42 142 56 138 72', shine));

  // a layer falls forward over the shoulder and flicks out
  const lock = 'M 134 150 C 126 170 124 190 130 206 C 136 222 130 236 112 246 C 132 254 156 246 162 228 C 166 212 158 196 158 180 C 158 168 160 158 154 150 Z';
  const lockLines = ['M 144 158 C 138 178 138 196 144 210 C 148 226 142 238 126 246', 'M 152 176 C 150 196 156 212 154 228'];
  locks.push(pen.shape(mirror(lock), C.hair, hairOpts), ...lockLines.map((d) => pen.stroke(mirror(d), strand)));
  if (look === 'after') {
    locks.push(pen.shape(lock, C.hair, hairOpts), ...lockLines.map((d) => pen.stroke(d, strand)));
  }

  // ---------- the boba, with her fingers wrapped round the front of the cup ----------
  const cup = 'M 254 178 L 304 178 L 298 270 Q 279 278 260 270 Z';
  front.push(pen.stroke('M 283.5 200 L 290 120', { color: C.navy, w: 6 }));
  front.push(pen.shape(cup, mix(C.blue, C.cream, 0.72), { line: false, tint: 0.2 }));
  front.push(pen.shape('M 255.3 198 L 302.7 198 L 298 270 Q 279 278 260 270 Z', C.tea, { line: false, tint: 0.25 }));
  for (const [x, y] of [[268, 266], [279, 268.5], [290, 266], [273.5, 258], [284.5, 258], [264, 256.5], [294, 256.5], [279, 250]]) {
    front.push(pen.solid(circle(x, y, 4), C.pearl));
  }
  front.push(pen.stroke(cup, { w: 2.2 }));
  front.push(pen.shape('M 252 178 C 253 158 305 158 306 178 Z', mix(C.blue, C.cream, 0.6), { tint: 0.2, lw: 2.2 }));
  front.push(pen.stroke('M 288.6 160 L 290 120', { color: C.navy, w: 6 }));
  // four fingers, each open at the knuckle so they join the back of the hand
  for (const [y, tip] of [[214, 281], [224.5, 278.5], [235, 279.5], [245.5, 283]]) {
    const top = y - 4.9;
    const bot = y + 4.9;
    const f = `M 314 ${top} L ${tip + 5} ${top} Q ${tip} ${top} ${tip} ${y} Q ${tip} ${bot} ${tip + 5} ${bot} L 314 ${bot}`;
    front.push(pen.shape(`${f} Z`, C.skin, { lineD: f, lw: 2 }));
  }

  // ---------- the last roller, going in at the crown ----------
  const rollerParts = [];
  if (look === 'before') {
    const [cx, cy, deg] = [204, 9, -4];
    const a = (deg * Math.PI) / 180;
    const across = (t, half) => {
      const x1 = cx + Math.cos(a) * t + Math.sin(a) * half;
      const y1 = cy + Math.sin(a) * t - Math.cos(a) * half;
      const x2 = cx + Math.cos(a) * t - Math.sin(a) * half;
      const y2 = cy + Math.sin(a) * t + Math.cos(a) * half;
      return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    };
    // the coloured tube, then the section of hair wound round its middle
    rollerParts.push(pen.shape(roundRect(cx, cy, 78, 30, 13, deg), C.roller, { tint: 0.25 }));
    const mark = { color: mix(C.roller, C.brown, 0.5), w: 1.5 };
    for (const t of [-33, -27, 27, 33]) rollerParts.push(pen.stroke(across(t, 10), mark));
    rollerParts.push(pen.shape(roundRect(cx, cy, 36, 37, 9, deg), C.hair, hairOpts));
    for (const t of [-10, -3.5, 3.5, 10]) rollerParts.push(pen.stroke(across(t, 15), strand));
  }

  // her raised arm and its sleeve sit in front of the hair
  const raised = [];
  if (look === 'before') {
    raised.push(arm(armRaised), fine('M 168 9 L 176 15', shade, 1.4), fine('M 161 14 L 169 20', shade, 1.4));
    const sleeve = 'M 160 210 L 138 182 L 112 200 C 126 224 144 250 158 270 Z';
    raised.push(pen.shape(sleeve, C.pajama, { overlay: stripes.overlay(sleeve), tint: 0.35 }));
    raised.push(pen.stroke('M 137 183 L 113 199.5', { color: C.pajamaTrim, w: 2.4 }));
  }

  const turn = (parts) => (parts.length ? `<g transform="rotate(${headTilt} ${CHIN[0]} ${CHIN[1]})">${parts.join('\n')}</g>` : '');
  return {
    svg: [pen.defs(), turn(back), body.join('\n'), turn(head), turn(locks), turn(rollerParts), raised.join('\n'), front.join('\n')].join('\n'),
    top: BOARD.top,
    bottom: BOARD.bottom,
    width: BOARD.width,
  };
}
