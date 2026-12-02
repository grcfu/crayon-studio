// character.js
// Cartoon Grace, drawn from hand-written paths on a 400 x 910 board.
//
//   look: 'before' = hair up in curlers + pajamas
//         'after'  = blowout + navy polka-dot dress
//
// Everything is plain path data, so any colour can be swapped (see `colors`)
// and the same drawing can be redrawn with a new wobble for each frame (`seed`).

import { PALETTE, makeCrayon, mix, warpPath, circle, roundRect, pattern } from './crayon.js';

export const BOARD = { width: 400, top: 4, bottom: 898 };
const HEAD_SCALE = 1.12;

const mirror = (d) => warpPath(d, (x, y) => [400 - x, y]);
const open = (d) => d.replace(/\s*Z\s*$/, '');

export function character({ look = 'after', seed = 4, prefix = 'grace', colors = {}, tilt } = {}) {
  const C = {
    ...PALETTE,
    hair: '#2e2019',
    pajama: PALETTE.blue,
    pajamaTrim: PALETTE.navy,
    dress: PALETTE.navy,
    curlerA: PALETTE.butter,
    curlerB: PALETTE.blue,
    ...colors,
  };
  const LW = 3;
  const ink = mix(C.brown, C.hair, 0.45);
  const pen = makeCrayon({ prefix, seed, lineWidth: LW, lineColor: ink, paper: C.cream, wobble: 2 });
  const headTilt = tilt ?? (look === 'after' ? -3 : 2.5);

  const shade = mix(C.skin, C.brown, 0.42); // soft lines on skin
  const hairOpts = { dense: true, tint: 0.3 };
  const strand = { color: mix(C.hair, C.brown, 0.85), w: 2.2 };
  const fine = (d, color = ink, w = 1.8) => pen.stroke(d, { color, w });

  const back = []; // hair behind everything (tilts with the head)
  const body = [];
  const head = []; // face and hair around it (tilts)
  const locks = []; // hair that falls in front of the shoulders (tilts)
  const front = []; // the drink and the fingers around it

  const dots = pattern(`${prefix}-dots`, 'dots', C.white, { size: 17, weight: 2.3 });
  const stripes = pattern(`${prefix}-stripes`, 'stripes', C.white, { size: 12, weight: 2.6 });

  // ---------- arms (each is one closed shape: arm and hand together) ----------
  // The outline is left open where the arm meets the shoulder, so no line
  // cuts across the skin there.
  const armHolding =
    'M 254 220 C 260 222 263 226 264 232 C 274 262 285 292 294 317 C 299 300 304 282 309 262 ' +
    'C 306 250 305 236 307 222 C 309 210 320 206 327 213 C 333 220 333 240 331 250 C 329 258 326 262 323 266 ' +
    'C 319 296 311 328 304 356 C 300 366 288 364 283 355 C 271 322 254 290 240 266 Z';
  const armOnHip =
    'M 146 220 C 138 228 134 240 131 254 C 122 284 108 318 98 346 C 94 356 96 366 103 361 ' +
    'C 118 376 136 394 150 409 C 153 420 162 428 172 431 C 181 433 187 427 185 419 C 181 410 172 402 162 398.6 ' +
    'C 148 382 134 366 121 351 C 134 318 150 290 160 266 Z';
  const armRelaxed =
    'M 146 220 C 135 232 132 264 131 300 C 130 326 128 348 127 372 C 126 400 124 430 124 456 ' +
    'C 121 472 121 490 127 502 C 132 510 140 509 143 501 C 147 488 146 472 143 456 ' +
    'C 146 430 150 400 152 372 C 154 346 158 312 161 270 Z';
  const arm = (d) => pen.shape(d, C.skin, { lineD: open(d) });

  // ---------- hair behind the head ----------
  if (look === 'after') {
    back.push(
      pen.shape(
        'M 200 42 C 166 38 142 60 140 102 C 138 130 146 152 142 178 C 139 198 130 212 128 232 C 126 256 136 274 152 278 ' +
          'L 248 278 C 264 274 274 256 272 232 C 270 212 261 198 258 178 C 254 152 262 130 260 102 C 258 60 234 38 200 42 Z',
        C.hair,
        hairOpts,
      ),
    );
  }

  // ---------- body ----------
  if (look === 'after') {
    // sandals peek out under the hem
    const foot = 'M 178 848 L 178 874 C 174 884 176 892 186 892 C 196 892 199 886 197 876 L 195 848 Z';
    body.push(pen.shape(foot, C.skin), pen.shape(mirror(foot), C.skin));
    body.push(pen.stroke('M 176 878 L 198 877', { color: C.brown, w: 3.4 }), pen.stroke(mirror('M 176 878 L 198 877'), { color: C.brown, w: 3.4 }));

    // neck, shoulders and chest
    body.push(
      pen.shape(
        'M 188 164 L 188 198 C 176 206 160 212 148 218 C 142 222 142 232 146 240 L 158 268 L 164 300 L 236 300 L 242 268 L 254 240 C 258 232 258 222 252 218 C 240 212 224 206 212 198 L 212 164 Z',
        C.skin,
      ),
    );
    body.push(fine('M 172 222 Q 184 227 194 224', shade, 1.5), fine(mirror('M 172 222 Q 184 227 194 224'), shade, 1.5));

    const dress =
      'M 172 250 C 166 256 161 262 158 270 C 162 300 168 330 172 356 C 164 380 156 404 152 430 C 138 560 118 720 104 850 ' +
      'C 136 864 170 856 200 864 C 230 856 264 864 296 850 C 282 720 262 560 248 430 C 244 404 236 380 228 356 ' +
      'C 232 330 238 300 242 270 C 239 262 234 256 228 250 C 220 262 210 274 200 284 C 190 274 180 262 172 250 Z';
    body.push(dots.def, pen.shape(dress, C.dress, { overlay: dots.overlay(dress), tint: 0.3, dense: true }));
    const fold = { color: mix(C.dress, C.cream, 0.28), w: 1.8 };
    body.push(pen.stroke('M 173 357 Q 200 365 227 357', fold));
    body.push(pen.stroke('M 190 374 C 184 520 174 700 166 856', fold), pen.stroke('M 214 378 C 222 520 236 700 244 858', fold));
    body.push(pen.stroke('M 232 460 C 244 580 260 730 270 856', fold));
    body.push(pen.stroke('M 173 251 L 178 208', { color: C.dress, w: 3.2 }), pen.stroke('M 227 251 L 222 208', { color: C.dress, w: 3.2 }));
    // necklace
    body.push(pen.stroke('M 189 203 Q 200 220 211 203', { color: C.gold, w: 1.7 }), pen.solid(circle(200, 212.5, 2.6), C.gold));

    // arms go on after the dress, so the hand rests on the hip in front of it
    body.push(arm(armOnHip), fine('M 166 410 L 177 425', shade, 1.5), fine('M 160 416 L 169 429', shade, 1.5));
    body.push(arm(armHolding));
  } else {
    body.push(arm(armRelaxed), fine('M 130 490 L 131 503', shade, 1.5), fine('M 136 492 L 136 506', shade, 1.5));
    body.push(fine('M 144 464 C 151 470 151 482 146 488', ink, 1.8));
    body.push(arm(armHolding));
    // neck and the bit of chest inside the open collar
    body.push(pen.shape('M 188 164 L 188 206 C 182 214 176 224 176 238 L 224 238 C 224 224 218 214 212 206 L 212 164 Z', C.skin));

    // slippers
    body.push(pen.shape(circle(168, 882, 30, 11), C.butter), pen.shape(circle(232, 882, 30, 11), C.butter));
    const pants = 'M 152 432 C 150 540 146 700 142 868 L 194 870 L 199 514 L 201 514 L 206 870 L 258 868 C 254 700 250 540 248 432 Z';
    body.push(stripes.def, pen.shape(pants, C.pajama, { overlay: stripes.overlay(pants), tint: 0.35 }));

    const shirt =
      'M 176 204 C 166 208 154 214 146 220 C 138 226 134 236 132 248 L 124 294 L 152 302 L 158 276 C 158 330 156 388 152 440 ' +
      'C 180 448 220 448 248 440 C 244 388 242 330 242 276 L 248 302 L 276 294 L 268 248 C 266 236 262 226 254 220 C 246 214 234 208 224 204 L 200 240 Z';
    body.push(pen.shape(shirt, C.pajama, { overlay: stripes.overlay(shirt), tint: 0.35 }));
    body.push(fine('M 200 240 L 200 442', ink, 1.8));
    const collar = 'M 176 204 L 200 240 L 181 251 L 166 216 Z';
    body.push(pen.shape(collar, C.pajama, { tint: 0.2 }), pen.shape(mirror(collar), C.pajama, { tint: 0.2 }));
    const trim = { color: C.pajamaTrim, w: 2.6 };
    body.push(pen.stroke('M 125 294 L 151 301.5', trim), pen.stroke(mirror('M 125 294 L 151 301.5'), trim));
    body.push(pen.stroke('M 153 439 C 180 447 220 447 247 439', trim));
    body.push(pen.stroke('M 216 298 L 236 298 L 235 318 Q 226 322 217 318 Z', { color: ink, w: 1.6 }), pen.stroke('M 216 302 L 236 302', trim));
    for (const y of [272, 314, 356, 398]) body.push(pen.solid(circle(200, y, 3.2), C.pajamaTrim));
  }

  // ---------- face ----------
  head.push(
    pen.shape(
      'M 158 118 C 157 92 176 70 200 70 C 224 70 243 92 242 118 C 242 138 235 153 225 163 C 217 171 208 175 200 175 C 192 175 183 171 175 163 C 165 153 158 138 158 118 Z',
      C.skin,
    ),
  );
  head.push(pen.shape(circle(170, 145, 11, 7), C.blush, { line: false, under: false, opacity: 0.5 }));
  head.push(pen.shape(circle(230, 145, 11, 7), C.blush, { line: false, under: false, opacity: 0.5 }));

  // one eye, drawn for her right and then flipped for her left
  const eye = (flip) => {
    const m = flip ? mirror : (d) => d;
    const x = (v) => (flip ? 400 - v : v);
    return [
      pen.solid(m('M 170.5 128.5 Q 181 115.5 193 127 Q 182 135.5 170.5 128.5 Z'), '#fffdf8'),
      pen.solid(circle(x(182.5), 126.3, 5.6), mix(C.hair, C.brown, 0.25)),
      pen.solid(circle(x(180.6), 124.2, 1.8), '#ffffff'),
      pen.stroke(m('M 169.5 129 Q 181 114.5 193.5 127'), { color: C.hair, w: 2.8 }),
      pen.stroke(m('M 169.5 129 Q 166 127.5 163 123.5'), { color: C.hair, w: 2.2 }),
      pen.stroke(m('M 168 112 Q 180 105.5 193 110'), { color: mix(C.hair, C.brown, 0.6), w: 2.2 }),
    ];
  };
  head.push(...eye(false), ...eye(true));
  head.push(fine('M 196.5 146 Q 200 149.5 203.5 146', shade, 1.7));
  // a closed-lip smile
  head.push(pen.solid('M 187 157 Q 194 153.5 200 156.5 Q 206 153.5 213 157 Q 200 162 187 157 Z', C.rose));
  head.push(pen.solid('M 188.5 158.5 Q 200 171 211.5 158.5 Q 200 163 188.5 158.5 Z', mix(C.rose, C.blush, 0.45)));
  head.push(fine('M 185.5 155.5 Q 200 164.5 214.5 155.5', mix(C.rose, C.hair, 0.45), 1.5));

  // ---------- hair around the face ----------
  if (look === 'after') {
    // side part, with a piece sweeping down each side of the face
    head.push(pen.shape('M 188 60 C 168 56 150 74 150 106 C 150 128 158 144 154 162 C 152 178 142 188 138 202 C 148 198 160 186 164 168 C 168 148 160 132 164 112 C 166 96 174 84 188 80 Z', C.hair, hairOpts));
    head.push(pen.shape('M 188 60 C 216 52 248 70 250 106 C 252 128 244 144 246 162 C 248 178 258 188 262 202 C 252 198 240 186 236 168 C 232 148 240 132 236 112 C 232 92 214 80 188 80 Z', C.hair, hairOpts));
    head.push(pen.stroke('M 192 64 C 214 62 234 76 242 100', strand), pen.stroke('M 186 64 C 172 64 160 76 156 98', strand));
    head.push(pen.stroke('M 200 46 C 222 46 244 60 252 86', strand), pen.stroke('M 178 46 C 162 50 150 64 146 84', strand));

    // a long wave falls forward over each shoulder and curls under at the end
    const lock =
      'M 148 164 C 136 176 128 194 132 212 C 136 228 148 236 146 252 C 144 266 130 274 128 290 C 126 306 140 316 154 312 ' +
      'C 168 308 174 296 170 284 C 180 274 182 258 176 244 C 170 230 160 222 162 206 C 164 192 170 180 164 166 Z';
    locks.push(pen.shape(lock, C.hair, hairOpts), pen.shape(mirror(lock), C.hair, hairOpts));
    for (const d of ['M 144 178 C 136 196 146 220 154 236 C 162 250 150 266 142 280', 'M 136 292 C 140 304 154 306 162 296 C 166 290 160 284 154 288']) {
      locks.push(pen.stroke(d, strand), pen.stroke(mirror(d), strand));
    }
    // a soft shine across the crown
    head.push(pen.stroke('M 206 58 C 222 58 236 66 244 80', { color: mix(C.brown, C.cream, 0.3), w: 2.4 }));
  } else {
    // all her hair is up: combed back over the head and wound onto rollers
    head.push(pen.shape('M 157 124 C 150 86 170 54 200 54 C 230 54 250 86 243 124 C 240 102 226 86 200 86 C 174 86 160 102 157 124 Z', C.hair, hairOpts));
    for (const d of ['M 176 90 C 179 80 184 70 190 62', 'M 164 104 C 164 92 168 80 176 70']) {
      head.push(pen.stroke(d, strand), pen.stroke(mirror(d), strand));
    }
    head.push(pen.stroke('M 200 86 L 200 60', strand));

    // a roller seen from the side: the coloured tube with hair wound round its middle
    const sideOn = (cx, cy, deg, color) => {
      const a = (deg * Math.PI) / 180;
      const at = (t, n) => [cx + Math.cos(a) * t - Math.sin(a) * n, cy + Math.sin(a) * t + Math.cos(a) * n];
      const across = (t, half) => {
        const [x1, y1] = at(t, -half);
        const [x2, y2] = at(t, half);
        return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      };
      head.push(pen.shape(roundRect(cx, cy, 60, 23, 10, deg), color, { tint: 0.25 }));
      head.push(pen.stroke(across(-25, 8), { color: mix(color, C.brown, 0.5), w: 1.6 }), pen.stroke(across(25, 8), { color: mix(color, C.brown, 0.5), w: 1.6 }));
      head.push(pen.shape(roundRect(cx, cy, 40, 29, 9, deg), C.hair, hairOpts));
      for (const t of [-11, -3.5, 4, 11.5]) head.push(pen.stroke(across(t, 11), strand));
    };
    // a roller seen end-on: hair wound round the outside, the tube showing in the middle
    const endOn = (cx, cy, color) => {
      head.push(pen.shape(circle(cx, cy, 17), C.hair, hairOpts));
      head.push(pen.stroke(circle(cx, cy, 12.5), strand));
      head.push(pen.shape(circle(cx, cy, 8.5), color, { tint: 0.25, lw: 2 }));
      head.push(pen.solid(circle(cx, cy, 3.8), mix(color, C.brown, 0.45)));
    };
    endOn(143, 100, C.curlerB);
    endOn(257, 100, C.curlerB);
    endOn(147, 135, C.curlerA);
    endOn(253, 135, C.curlerA);
    sideOn(159, 60, -36, C.curlerA);
    sideOn(241, 60, 36, C.curlerA);
    sideOn(200, 45, 0, C.curlerB);
  }

  // ---------- the boba, with her fingers wrapped round the front of the cup ----------
  const cup = 'M 254 178 L 304 178 L 298 270 Q 279 278 260 270 Z';
  front.push(pen.stroke('M 283.5 200 L 290 120', { color: C.navy, w: 6 }));
  front.push(pen.shape(cup, mix(C.blue, C.cream, 0.72), { line: false, tint: 0.2 }));
  front.push(pen.shape('M 255.3 198 L 302.7 198 L 298 270 Q 279 278 260 270 Z', C.tea, { line: false, tint: 0.25 }));
  for (const [x, y] of [[268, 266], [279, 268.5], [290, 266], [273.5, 258], [284.5, 258], [264, 256.5], [294, 256.5], [279, 250]]) {
    front.push(pen.solid(circle(x, y, 4), C.pearl));
  }
  front.push(pen.stroke(cup, { w: 2.4 }));
  front.push(pen.shape('M 252 178 C 253 158 305 158 306 178 Z', mix(C.blue, C.cream, 0.6), { tint: 0.2, lw: 2.4 }));
  front.push(pen.stroke('M 288.6 160 L 290 120', { color: C.navy, w: 6 }));
  // four fingers, each open at the knuckle so they join the back of the hand
  for (const [y, tip] of [[214, 281], [224.5, 278.5], [235, 279.5], [245.5, 283]]) {
    const top = y - 4.9;
    const bot = y + 4.9;
    const f = `M 314 ${top} L ${tip + 5} ${top} Q ${tip} ${top} ${tip} ${y} Q ${tip} ${bot} ${tip + 5} ${bot} L 314 ${bot}`;
    front.push(pen.shape(`${f} Z`, C.skin, { lineD: f, lw: 2.2 }));
  }

  // the head is drawn a touch larger than life and tilted, both about the chin
  const turn = (parts) =>
    parts.length ? `<g transform="translate(200 176) rotate(${headTilt}) scale(${HEAD_SCALE}) translate(-200 -176)">${parts.join('\n')}</g>` : '';
  return {
    svg: [pen.defs(), turn(back), body.join('\n'), turn(head), turn(locks), front.join('\n')].join('\n'),
    top: BOARD.top,
    bottom: BOARD.bottom,
    width: BOARD.width,
  };
}
