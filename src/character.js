// character.js
// Grace, drawn in ink and marker on a 400-wide board.
//
//   look: 'before' = pajamas, both hands lifting one last roller above her hair
//         'ready'  = pajamas, roller out, blowout finished, hands on hips
//   stage: for 'before', how far the roller has been pulled out (0, 1 or 2)
//   curl:  for 'ready', one wave still curled from the roller
//   gesture: for 'after' — 'boba' (default), 'wave' or 'peace'
//         'after'  = navy polka-dot dress, blowout finished, boba in hand
//
// Everything is plain path data, so any colour can be swapped (see `colors`)
// and the same drawing can be redrawn slightly differently for each frame (`seed`).

import { PALETTE, mix, warpPath, circle, roundRect, pattern } from './crayon.js';
import { makeInk, subCurve, curvePath } from './ink.js';


export const BOARD = { width: 400, top: -44, bottom: 842 };

const CHIN = [200, 177];
const mirror = (d) => warpPath(d, (x, y) => [400 - x, y]);
const mirrorCurve = (c) => c.map((v, i) => (i % 2 === 0 ? 400 - v : v));
const open = (d) => d.replace(/\s*Z\s*$/, '');
// everything below the hips is drawn a little shorter than first sketched
const LEGS = (d) => warpPath(d, (x, y) => [x, y > 430 ? 430 + (y - 430) * 0.88 : y]);

export function character({ look = 'after', seed = 4, prefix = 'grace', colors = {}, tilt, stage = 0, curl = false, gesture = 'boba', pattern: patternName = 'dots', kit = makeInk, kitOptions = {} } = {}) {
  const C = {
    ...PALETTE,
    skin: '#f0c7a3',
    skinShade: '#d39a78',
    hair: '#33231b',
    hairDark: '#1a110d',
    hairLight: '#7d5b41',
    lipTop: '#b3525c',
    lipBottom: '#d27880',
    lidShadow: '#b08a78',
    pajama: PALETTE.blue,
    pajamaTrim: PALETTE.navy,
    dress: PALETTE.navy,
    roller: PALETTE.butter,
    ...colors,
  };
  const art = kit({ prefix, seed, paper: C.cream, ink: '#1f1613', lineWidth: 2.1, ...kitOptions });
  const { rand } = art;
  const headTilt = tilt ?? (look === 'after' ? -3 : 0);
  const softInk = mix(C.skin, art.ink, 0.55);

  const back = []; // hair behind everything (tilts with the head)
  const body = [];
  const head = []; // face and the hair around it (tilts)
  const front = []; // things in front of the hair: the drink, or her raised arms

  const mark = colors.markings || C.white;
  const dots = pattern(`${prefix}-dots`, 'dots', mark, { size: 17, weight: 2.3 });
  const stripes = pattern(`${prefix}-stripes`, 'stripes', mark, { size: 12, weight: 2.6 });
  // what the dress is patterned with: dots, stripes or nothing
  const extra = ['hearts', 'flowers', 'gingham'].includes(patternName)
    ? pattern(`${prefix}-${patternName}`, patternName, mark, { size: patternName === 'gingham' ? 15 : 19, weight: 2.4 })
    : null;
  const skin2 = extra || (patternName === 'stripes' ? stripes : patternName === 'plain' ? null : dots);

  // Several pen strokes that follow one guide curve, each a little different.
  // guide = [x0,y0, x1,y1, x2,y2, x3,y3]; the tip wanders more than the root.
  const strands = (guide, n, { w = [0.9, 1.9], color = art.ink, spread = 5, taper = 'both', from = 0, to = 1, opacity = 1 } = {}) => {
    const loosen = [0.3, 0.3, 0.7, 0.7, 1.1, 1.1, 1.5, 1.5];
    let s = '';
    for (let k = 0; k < n; k++) {
      const g = guide.map((v, i) => v + (rand() - 0.5) * spread * loosen[i]);
      const t0 = from + rand() * 0.22;
      const t1 = to - rand() * 0.18;
      s += art.line(curvePath(subCurve(g, t0, t1)), { w: w[0] + rand() * (w[1] - w[0]), taper, color, opacity });
    }
    return s;
  };

  // ---------- arms (each is one closed shape: arm and hand together) ----------
  // The outline is left open where the arm meets the body.
  const armHolding =
    'M 254 220 C 260 222 263 226 264 232 C 274 262 285 292 294 317 C 299 300 304 282 309 262 ' +
    'C 306 250 305 236 307 222 C 309 210 320 206 327 213 C 333 220 333 240 331 250 C 329 258 326 262 323 266 ' +
    'C 319 296 311 328 304 356 C 300 366 288 364 283 355 C 271 322 254 290 240 266 Z';
  const armOnHip =
    'M 146 220 C 138 228 134 240 131 254 C 122 284 108 318 98 346 C 94 356 96 366 103 361 ' +
    'C 118 376 136 394 150 409 C 153 420 162 428 172 431 C 181 433 187 427 185 419 C 181 410 172 402 162 398.6 ' +
    'C 148 382 134 366 121 351 C 134 318 150 290 160 266 Z';
  // raised, with the hand cupped round one end of the roller above her head
  const armRaised =
    'M 158 214 C 144 190 118 150 96 119 C 116 86 142 44 164.3 10.1 C 170 4 176 -4 180 -12 C 182 -20 176 -26 170 -24 ' +
    'C 160 -20 154 -8 151.7 1.9 C 130 36 100 80 75.6 114.5 C 70 122 70 128 74.5 125.6 C 96 164 122 206 139.2 238.4 ' +
    'C 146 250 152 260 158 268 Z';
  const arm = (d) => art.shape(d, C.skin, { lineD: open(d) });

  // ---------- hair behind the head: shoulder length, layered, flicking out ----------
  back.push(
    art.fill(
      'M 200 14 C 156 10 120 42 118 96 C 116 128 128 152 124 178 C 122 194 110 202 94 206 C 110 214 126 212 132 222 C 132 240 118 252 100 260 C 122 268 146 262 156 246 ' +
        'L 244 246 C 254 262 278 268 300 260 C 282 252 268 240 268 222 C 274 212 290 214 306 206 C 290 202 278 194 276 178 C 272 152 284 128 282 96 C 280 42 244 10 200 14 Z',
      C.hair,
      { tint: 0.18 },
    ),
  );
  const sideLength = [124, 108, 118, 146, 128, 170, 114, 198];
  const flickUpper = [126, 174, 122, 194, 110, 202, 92, 206];
  const flickLower = [134, 220, 132, 242, 116, 254, 98, 261];
  const underCurl = [100, 260, 122, 269, 146, 263, 156, 247];
  for (const flip of [false, true]) {
    const g = (c) => (flip ? mirrorCurve(c) : c);
    back.push(strands(g(sideLength), 3, { w: [3, 6], color: C.hairDark, spread: 8, opacity: 0.7 }));
    back.push(strands(g(sideLength), 2, { w: [2, 4], color: C.hairLight, spread: 9, opacity: 0.8 }));
    back.push(strands(g(flickLower), 2, { w: [2, 4], color: C.hairLight, spread: 8, opacity: 0.8 }));
    back.push(strands(g(sideLength), 5, { spread: 8 }));
    back.push(strands(g(flickUpper), 6, { spread: 8, taper: 'end', w: [1, 2.2] }));
    back.push(strands(g(flickLower), 7, { spread: 9, taper: 'end', w: [1, 2.2] }));
    back.push(strands(g(underCurl), 4, { spread: 6 }));
    // loose ends past the tips
    back.push(strands(g([104, 204, 94, 206, 86, 204, 80, 198]), 2, { spread: 5, w: [0.7, 1.2], taper: 'end' }));
    back.push(strands(g([108, 258, 98, 264, 90, 266, 84, 262]), 2, { spread: 5, w: [0.7, 1.2], taper: 'end' }));
  }

  // ---------- body ----------
  if (look === 'after') {
    // sandals peek out under the hem
    const foot = LEGS('M 178 848 L 178 874 C 174 884 176 892 186 892 C 196 892 199 886 197 876 L 195 848 Z');
    body.push(art.shape(foot, C.skin), art.shape(mirror(foot), C.skin));
    const strap = LEGS('M 175 878 L 199 877');
    body.push(art.line(strap, { w: 3.4, taper: 'none', color: C.brown }), art.line(mirror(strap), { w: 3.4, taper: 'none', color: C.brown }));

    // neck, shoulders and chest
    const torso =
      'M 185 160 L 185 198 C 174 206 160 212 148 218 C 142 222 142 232 146 240 L 158 268 L 164 300 L 236 300 L 242 268 L 254 240 C 258 232 258 222 252 218 C 240 212 226 206 215 198 L 215 160 Z';
    body.push(art.fill(torso, C.skin));
    body.push(art.outline('M 185 176 L 185 198 C 174 206 160 212 148 218', { w: 1.9 }), art.outline(mirror('M 185 176 L 185 198 C 174 206 160 212 148 218'), { w: 1.9 }));
    body.push(art.fill('M 185 174 C 194 182 206 182 215 174 L 215 190 C 206 199 194 199 185 190 Z', C.skinShade, { under: false, opacity: 0.6 }));
    body.push(art.line('M 168 222 Q 182 228 195 224', { w: 1.3, color: softInk }), art.line(mirror('M 168 222 Q 182 228 195 224'), { w: 1.3, color: softInk }));

    const dress = LEGS(
      'M 172 250 C 166 256 161 262 158 270 C 162 300 168 330 172 356 C 164 380 156 404 152 430 C 138 560 118 720 104 850 ' +
        'C 136 864 170 856 200 864 C 230 856 264 864 296 850 C 282 720 262 560 248 430 C 244 404 236 380 228 356 ' +
        'C 232 330 238 300 242 270 C 239 262 234 256 228 250 C 220 262 210 274 200 284 C 190 274 180 262 172 250 Z',
    );
    body.push(skin2 ? skin2.def : '', art.fill(dress, C.dress, { overlay: skin2 ? skin2.overlay(dress) : '', tint: 0.25 }));
    const fold = { color: mix(C.dress, '#000000', 0.45), w: 2.2, taper: 'both', opacity: 0.7 };
    body.push(art.line('M 173 357 Q 200 366 227 357', { ...fold, w: 1.8 }));
    for (const d of ['M 190 372 C 184 520 174 700 166 852', 'M 214 376 C 222 520 236 700 244 854', 'M 232 452 C 244 580 260 730 270 852', 'M 176 470 C 168 580 152 720 138 846']) {
      body.push(art.line(LEGS(d), fold));
    }
    body.push(art.outline(dress, { w: 2.1 }));
    body.push(art.line('M 173 251 L 178 208', { w: 3, taper: 'none', color: C.dress }), art.line('M 227 251 L 222 208', { w: 3, taper: 'none', color: C.dress }));
    // necklace
    body.push(art.line('M 188 203 Q 200 222 212 203', { w: 1.5, taper: 'none', color: C.gold }), art.flat(circle(200, 213.5, 2.6), C.gold));

    // arms go on after the dress, so the hand rests on the hip in front of it
    body.push(arm(armOnHip), art.line('M 166 410 L 177 425', { w: 1.2, color: softInk }), art.line('M 160 416 L 169 429', { w: 1.2, color: softInk }));
    if (gesture === 'boba') body.push(arm(armHolding));
  } else {
    // neck and the bit of chest inside the open collar
    body.push(art.fill('M 185 160 L 185 204 C 180 214 176 224 176 238 L 224 238 C 224 224 220 214 215 204 L 215 160 Z', C.skin));
    body.push(art.outline('M 185 176 L 185 204', { w: 1.9 }), art.outline('M 215 176 L 215 204', { w: 1.9 }));
    body.push(art.fill('M 185 174 C 194 182 206 182 215 174 L 215 190 C 206 199 194 199 185 190 Z', C.skinShade, { under: false, opacity: 0.6 }));

    // slippers
    body.push(art.shape(circle(168, 829, 30, 10.5), C.butter), art.shape(circle(232, 829, 30, 10.5), C.butter));
    const pants = LEGS('M 152 432 C 150 540 146 700 142 868 L 194 870 L 199 514 L 201 514 L 206 870 L 258 868 C 254 700 250 540 248 432 Z');
    body.push(stripes.def, art.shape(pants, C.pajama, { overlay: stripes.overlay(pants), tint: 0.3 }));

    // the shirt, with a sleeve for each raised arm added later
    const shirt =
      'M 174 204 C 168 207 162 210 158 214 L 158 276 C 158 330 156 388 152 440 C 180 448 220 448 248 440 C 244 388 242 330 242 276 ' +
      'L 242 214 C 238 210 232 207 226 204 L 200 240 Z';
    body.push(art.shape(shirt, C.pajama, { overlay: stripes.overlay(shirt), tint: 0.3 }));
    body.push(art.line('M 200 240 L 200 442', { w: 1.5, taper: 'none' }));
    const collar = 'M 174 204 L 200 240 L 180 251 L 164 216 Z';
    body.push(art.shape(collar, C.pajama, { tint: 0.15 }), art.shape(mirror(collar), C.pajama, { tint: 0.15 }));
    const trim = { color: C.pajamaTrim, w: 2.4, taper: 'none' };
    body.push(art.line('M 153 439 C 180 447 220 447 247 439', trim));
    body.push(art.outline('M 216 298 L 236 298 L 235 318 Q 226 322 217 318 Z', { w: 1.4 }), art.line('M 216 302 L 236 302', trim));
    for (const y of [272, 314, 356, 398]) body.push(art.flat(circle(200, y, 3.1), C.pajamaTrim));

    if (look === 'ready') {
      // the roller is out: both hands drop to her hips, with a short sleeve each
      const sleeveDown = 'M 161 207 C 150 209 141 214 136 221 C 130 246 124 270 118 292 L 151 300 C 157 270 161 240 161 207 Z';
      for (const m of [(d) => d, mirror]) {
        body.push(arm(m(armOnHip)));
        body.push(art.line(m('M 166 410 L 177 425'), { w: 1.2, color: softInk }), art.line(m('M 160 416 L 169 429'), { w: 1.2, color: softInk }));
        body.push(art.shape(m(sleeveDown), C.pajama, { overlay: stripes.overlay(m(sleeveDown)), tint: 0.3 }));
        body.push(art.line(m('M 118 292 L 151 300'), { color: C.pajamaTrim, w: 2.2, taper: 'none' }));
      }
    }
  }

  // ---------- face ----------
  const face =
    'M 149 120 C 148 88 170 60 200 60 C 230 60 252 88 251 120 C 250 140 244 154 232 164 C 222 172 211 177 200 177 C 189 177 178 172 168 164 C 156 154 150 140 149 120 Z';
  head.push(art.fill(face, C.skin));
  // the shadow her fringe casts across her forehead
  head.push(art.fill('M 184 56 C 164 72 152 94 150 120 C 158 100 170 84 186 72 Z', C.skinShade, { under: false, opacity: 0.55 }));
  head.push(art.fill('M 184 56 C 226 76 244 94 249 120 C 240 100 222 86 186 72 Z', C.skinShade, { under: false, opacity: 0.55 }));
  head.push(art.fill(circle(166, 147, 14, 8.5), C.blush, { under: false, opacity: 0.4 }));
  head.push(art.fill(circle(234, 147, 14, 8.5), C.blush, { under: false, opacity: 0.4 }));
  head.push(art.outline('M 149 116 C 150 140 156 154 168 164 C 178 172 189 177 200 177 C 211 177 222 172 232 164 C 244 154 250 140 251 116', { w: 1.9, maxLen: 90 }));

  // one eye, drawn for her right and then flipped for her left
  const eye = (flip) => {
    const m = flip ? mirror : (d) => d;
    const x = (v) => (flip ? 400 - v : v);
    return [
      art.fill(m('M 162 126 C 166 112 184 108 194 121 C 183 114 172 116 162 126 Z'), C.lidShadow, { under: false, opacity: 0.42 }),
      art.flat(m('M 165 127.5 Q 177 115.5 191 127.5 Q 179 136.5 165 127.5 Z'), '#fffaf2'),
      art.flat(circle(x(178.6), 126.6, 6.1), '#2b1a10'),
      art.flat(circle(x(178.6), 126.6, 2.7), '#140d0a'),
      art.flat(circle(x(176.3), 124.2, 1.7), '#ffffff'),
      art.flat(circle(x(180.8), 128.8, 0.8), '#ffffff', 0.8),
      art.line(m('M 186.5 118.5 Q 177 112.5 168.5 118'), { w: 0.9, color: softInk, opacity: 0.4 }),
      art.line(m('M 191.5 128 Q 177 113.5 163.5 126.5'), { w: 3.2, taper: 'start' }),
      art.line(m('M 164 126.8 Q 160 124.5 157 120'), { w: 2.2, taper: 'end' }),
      art.line(m('M 167 122.5 Q 164 119.5 163 116'), { w: 1.3, taper: 'end' }),
      art.line(m('M 171.5 119.5 Q 170 116.5 170 113'), { w: 1.1, taper: 'end' }),
      art.line(m('M 169 132 Q 178.5 136.5 188.5 131.5'), { w: 0.8, color: softInk, opacity: 0.7 }),
      art.line(m('M 193 108 Q 178 100.5 160 107.5'), { w: 3.3, taper: 'end', color: '#2a1c15' }),
    ];
  };
  head.push(...eye(false), ...eye(true));
  // nose: just the underside of the tip and a hint of the bridge
  head.push(art.line('M 194.5 147 Q 197 151 200 150 Q 203 151 205.5 147', { w: 1.5, color: softInk }));
  head.push(art.line('M 204 131 Q 206 140 204.5 145', { w: 1.1, color: C.skinShade, opacity: 0.8 }));
  // lips, smiling
  head.push(art.flat('M 185.5 158.5 Q 193 154.5 200 157.5 Q 207 154.5 214.5 158.5 Q 200 163.5 185.5 158.5 Z', C.lipTop));
  head.push(art.flat('M 187 160 Q 200 174 213 160 Q 200 164 187 160 Z', C.lipBottom));
  head.push(art.line('M 183.5 157.2 Q 200 166.5 216.5 157.2', { w: 1.6, color: '#5a2228' }));
  head.push(art.line('M 196 167.4 Q 200 168.8 204 167.4', { w: 1.2, color: '#ffffff', opacity: 0.55 }));

  // ---------- hair around the face: a deep side part and swooping curtain bangs ----------
  const bangLeft = 'M 184 28 C 164 22 134 40 126 86 C 122 110 130 130 116 148 C 134 150 148 136 150 116 C 152 94 164 72 184 58 Z';
  const bangRight = 'M 184 28 C 216 12 268 32 276 88 C 280 112 272 130 286 148 C 268 150 252 138 248 118 C 244 94 226 76 184 58 Z';
  head.push(art.fill(bangLeft, C.hair, { tint: 0.18 }), art.fill(bangRight, C.hair, { tint: 0.18 }));

  const swoop = [188, 32, 224, 22, 262, 48, 268, 96]; // the big sweep across her forehead
  const swoopInner = [190, 50, 220, 56, 242, 78, 250, 112];
  const swoopFlick = [262, 98, 266, 122, 268, 138, 286, 148];
  const tuck = [182, 32, 160, 34, 138, 54, 132, 94];
  const tuckInner = [182, 50, 166, 56, 152, 76, 150, 110];
  const tuckFlick = [136, 98, 132, 122, 130, 138, 116, 148];
  // darker strokes under the parting, lighter ones on top, then the pen lines
  head.push(strands(swoop, 3, { w: [3, 6], color: C.hairDark, spread: 8, opacity: 0.7 }));
  head.push(strands(tuck, 3, { w: [3, 5], color: C.hairDark, spread: 8, opacity: 0.7 }));
  head.push(strands(swoop, 3, { w: [2.5, 5], color: C.hairLight, spread: 12, opacity: 0.85 }));
  head.push(strands(tuck, 2, { w: [2, 4], color: C.hairLight, spread: 10, opacity: 0.85 }));
  // the shine: short streaks where the paper shows through
  // in the hair's own light-brown rather than bare paper, so black hair keeps a
  // soft sheen instead of a hard pale stripe
  head.push(art.line('M 212 30 C 234 32 254 46 262 68', { w: 5, color: mix(C.hairLight, C.cream, 0.3), opacity: 0.75 }));
  head.push(art.line('M 222 44 C 236 48 246 58 252 72', { w: 2.5, color: mix(C.hairLight, C.cream, 0.3), opacity: 0.6 }));
  head.push(art.line('M 166 36 C 152 42 142 54 138 70', { w: 4, color: mix(C.hairLight, C.cream, 0.3), opacity: 0.7 }));
  head.push(strands(swoopInner, 3, { w: [1.5, 3], color: C.hairLight, spread: 10, opacity: 0.8 }), strands(tuckInner, 2, { w: [1.5, 3], color: C.hairLight, spread: 8, opacity: 0.8 }));
  head.push(strands(swoop, 8, { spread: 12, w: [1, 2.2] }), strands(swoopInner, 6, { spread: 9 }), strands(swoopFlick, 6, { spread: 8, taper: 'end', w: [1, 2.2] }));
  head.push(strands(tuck, 7, { spread: 11, w: [1, 2.2] }), strands(tuckInner, 5, { spread: 8 }), strands(tuckFlick, 6, { spread: 8, taper: 'end', w: [1, 2.2] }));
  // the edges of the fringe against her face
  head.push(art.line('M 184 58 C 226 76 244 94 248 118 C 252 138 268 150 286 148', { w: 2.2, taper: 'end' }));
  head.push(art.line('M 184 58 C 164 72 152 94 150 116 C 148 136 134 150 116 148', { w: 2.2, taper: 'end' }));
  // the outside of her hair, and a few flyaways
  head.push(art.line('M 184 28 C 150 14 122 44 118 96 C 116 122 126 146 124 172', { w: 2.4, taper: 'both' }));
  head.push(art.line('M 184 28 C 232 4 280 38 282 96 C 284 122 274 146 276 172', { w: 2.4, taper: 'both' }));
  head.push(strands([190, 18, 204, 8, 222, 6, 236, 14], 2, { spread: 6, w: [0.7, 1.2] }));
  head.push(strands([120, 116, 108, 128, 106, 144, 112, 158], 2, { spread: 6, w: [0.7, 1.2] }));
  head.push(strands([280, 116, 292, 128, 294, 144, 288, 158], 2, { spread: 6, w: [0.7, 1.2] }));

  // a layer falls forward over each shoulder and flicks out
  const lock = 'M 134 150 C 126 170 124 190 130 206 C 136 222 130 236 112 246 C 132 254 156 246 162 228 C 166 212 158 196 158 180 C 158 168 160 158 154 150 Z';
  const lockFlow = [144, 154, 130, 180, 142, 212, 116, 246];
  const lockInner = [152, 160, 152, 190, 164, 214, 150, 244];
  for (const flip of [false, true]) {
    const g = (c) => (flip ? mirrorCurve(c) : c);
    head.push(art.fill(flip ? mirror(lock) : lock, C.hair, { tint: 0.18 }));
    head.push(strands(g(lockFlow), 2, { w: [3, 5], color: C.hairDark, spread: 6, opacity: 0.7 }));
    head.push(strands(g(lockInner), 2, { w: [2, 4], color: C.hairLight, spread: 6, opacity: 0.85 }));
    head.push(strands(g(lockFlow), 7, { spread: 8, taper: 'end', w: [1, 2.2] }), strands(g(lockInner), 5, { spread: 7 }));
    head.push(art.line(flip ? mirror('M 134 150 C 126 170 124 190 130 206 C 136 222 130 236 112 246') : 'M 134 150 C 126 170 124 190 130 206 C 136 222 130 236 112 246', { w: 2.2, taper: 'end' }));
    head.push(strands(g([120, 242, 110, 248, 102, 248, 96, 244]), 2, { spread: 5, w: [0.7, 1.2], taper: 'end' }));
  }

  if (look === 'after' && gesture !== 'boba') {
    // ---------- one arm up: a wave, or a peace sign ----------
    const armUp =
      'M 252 218 C 262 221 272 215 278 204 C 290 182 299 163 305 147 C 311 130 315 111 317 95 ' +
      'L 335 99 C 333 122 328 148 320 170 C 312 193 299 213 282 226 C 272 233 258 230 252 218 Z';
    front.push(arm(armUp));
    // a short sleeve has no place on this dress, so just the elbow crease
    front.push(art.line('M 302 156 L 312 162', { w: 1.2, color: softInk }));
    const palm = 'M 310 97 C 307 78 313 63 328 59 C 343 56 354 65 356 79 C 357 88 353 95 338 101 C 327 104 316 102 310 97 Z';
    const finger = (cx, cy, h, deg) => art.shape(roundRect(cx, cy, 11.5, h, 5.5, deg), C.skin, { lw: 1.6 });
    if (gesture === 'wave') {
      // four fingers fanned, thumb out, and a couple of marks where it waves
      front.push(finger(311, 44, 38, -14), finger(324, 38, 42, -5), finger(337, 39, 41, 5), finger(349, 47, 36, 15));
      front.push(finger(301, 76, 27, 52));
      front.push(art.shape(palm, C.skin, { lw: 1.7 }));
      front.push(art.line('M 296 103 C 300 95 303 88 304 80', { w: 1.1, color: softInk, opacity: 0.7 }));
      for (const d of ['M 372 44 C 379 52 382 62 381 72', 'M 384 30 C 393 40 397 54 395 68']) {
        front.push(art.line(d, { w: 1.7, taper: 'both', opacity: 0.45 }));
      }
    } else {
      // peace: two fingers in a vee, the rest folded under the thumb
      front.push(finger(317, 38, 46, -10), finger(335, 40, 46, 9));
      front.push(art.shape(palm, C.skin, { lw: 1.7 }));
      front.push(art.shape(roundRect(345, 68, 12, 13, 5, 10), C.skin, { lw: 1.4 }));
      front.push(art.shape(roundRect(350, 80, 11, 12, 5, 16), C.skin, { lw: 1.4 }));
      front.push(art.shape(roundRect(324, 90, 22, 12, 6, 14), C.skin, { lw: 1.4 }));
      front.push(art.line('M 320 64 L 330 66', { w: 1.1, color: softInk, opacity: 0.7 }));
    }
  } else if (look === 'after') {
    // ---------- the boba, with her fingers wrapped round the front of the cup ----------
    const cup = 'M 254 178 L 304 178 L 298 270 Q 279 278 260 270 Z';
    front.push(art.line('M 283.5 200 L 290 120', { w: 6, taper: 'none', color: C.navy }));
    front.push(art.fill(cup, mix(C.blue, C.cream, 0.72), { tint: 0.2 }));
    front.push(art.fill('M 255.3 198 L 302.7 198 L 298 270 Q 279 278 260 270 Z', C.tea, { tint: 0.2 }));
    for (const [x, y] of [[268, 266], [279, 268.5], [290, 266], [273.5, 258], [284.5, 258], [264, 256.5], [294, 256.5], [279, 250]]) {
      front.push(art.flat(circle(x, y, 4), C.pearl));
    }
    front.push(art.outline(cup, { w: 1.9 }));
    const lid = 'M 252 178 C 253 158 305 158 306 178 Z';
    front.push(art.fill(lid, mix(C.blue, C.cream, 0.6), { tint: 0.2 }), art.outline(lid, { w: 1.9 }));
    front.push(art.line('M 288.6 160 L 290 120', { w: 6, taper: 'none', color: C.navy }));
    front.push(art.line('M 262 204 C 261 224 262 240 264 250', { w: 2.2, color: '#ffffff', opacity: 0.7 }));
    // four fingers, each open at the knuckle so they join the back of the hand
    for (const [y, tip] of [[214, 281], [224.5, 278.5], [235, 279.5], [245.5, 283]]) {
      const top = y - 4.9;
      const bot = y + 4.9;
      const f = `M 314 ${top} L ${tip + 5} ${top} Q ${tip} ${top} ${tip} ${y} Q ${tip} ${bot} ${tip + 5} ${bot} L 314 ${bot}`;
      front.push(art.shape(`${f} Z`, C.skin, { lineD: f, lw: 1.7 }));
    }
  } else if (look === 'before') {
    // ---------- the last roller, being pulled up out of her hair ----------
    // stage 0 it is still wound in; 1 it has started to come away; 2 it is clear
    const lift = [0, 24, 50][stage] || 0;
    const deg = [-3, 5, 15][stage] || -3;
    const [cx, cy] = [200 + lift * 0.12, -16 - lift];

    // the section of hair pulled up towards it, stretching as the roller rises
    // at the last stage the hair has slipped off, so it stops short of the roller
    const colTop = [-4, -28, -32][stage] || -4;
    const wave = stage === 2 ? 13 : stage === 1 ? 5 : 0;
    front.push(
      art.fill(
        `M 178 30 C ${186 + wave} ${18 + colTop * 0.3} ${190 - wave} ${8 + colTop * 0.55} ${193 + wave * 0.5} ${colTop} ` +
          `C ${200 + wave} ${colTop - 7} ${206 + wave} ${colTop - 7} ${209 + wave * 0.5} ${colTop} ` +
          `C ${212 + wave} ${8 + colTop * 0.55} ${216 - wave} ${18 + colTop * 0.3} 222 30 Z`,
        C.hair,
        { tint: 0.22 },
      ),
    );
    front.push(strands([182, 28, 188 + wave, 18 + colTop * 0.3, 192 - wave, 8 + colTop * 0.55, 194, colTop + 3], 4, { spread: 4 }));
    front.push(strands([218, 28, 212 + wave, 18 + colTop * 0.3, 208 - wave, 8 + colTop * 0.55, 206, colTop + 3], 4, { spread: 4 }));
    front.push(strands([200, 30, 200 + wave, 18 + colTop * 0.3, 200 - wave, 8 + colTop * 0.55, 200, colTop + 3], 2, { spread: 3, w: [2, 3.5], color: C.hairLight, opacity: 0.85 }));
    // once it is coming away, a loop of hair unwinds off the end
    if (stage > 0) {
      front.push(strands([207, colTop + 6, 232, colTop - 10, 240, cy + 22, 222, cy + 26], 4, { spread: 6, w: [2.2, 3.8], color: C.hair, taper: 'end' }));
      front.push(strands([207, colTop + 6, 230, colTop - 8, 236, cy + 20, 220, cy + 24], 2, { spread: 5, w: [1.2, 2], color: C.hairLight, opacity: 0.8, taper: 'end' }));
    }

    const a = (deg * Math.PI) / 180;
    const across = (t, half) => {
      const x1 = cx + Math.cos(a) * t + Math.sin(a) * half;
      const y1 = cy + Math.sin(a) * t - Math.cos(a) * half;
      const x2 = cx + Math.cos(a) * t - Math.sin(a) * half;
      const y2 = cy + Math.sin(a) * t + Math.cos(a) * half;
      return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    };
    const tube = roundRect(cx, cy, 112, 30, 13, deg);
    front.push(art.shape(tube, C.roller, { tint: 0.2 }));
    for (const t of [-50, -44, -24, -18, 18, 24, 44, 50]) front.push(art.line(across(t, 10), { w: 1.1, taper: 'none', color: mix(C.roller, C.brown, 0.55) }));
    // the hair still wound on it thins out as it comes away
    if (stage < 2) {
      const band = roundRect(cx, cy, 28 - stage * 8, 36 - stage * 8, 9, deg);
      front.push(art.shape(band, C.hair, { tint: 0.22 }));
      for (const t of [-8, -3, 3, 8]) front.push(art.line(across(t, 15 - stage * 4), { w: 1.3, taper: 'both', color: art.ink }));
      front.push(art.line(across(-1, 14 - stage * 4), { w: 2.4, color: C.hairLight, opacity: 0.85 }));
    }
    // a couple of marks showing where it has travelled
    if (stage > 0) {
      for (const [dx, len] of [[-78, 26], [-62, 18]]) {
        front.push(art.line(`M ${cx + dx} ${cy + 34} C ${cx + dx + 8} ${cy + 20} ${cx + dx + 16} ${cy + len - 6} ${cx + dx + 22} ${cy + 6}`, { w: 1.6, taper: 'both', opacity: 0.5 }));
      }
    }

    // both arms up, a hand at each end of the roller, stretching as it rises
    const REACH = (d) => (lift ? warpPath(d, (x, y) => [x, y < 150 ? y - (lift * (150 - y)) / 174 : y]) : d);
    const sleeve = 'M 160 210 L 139 182 L 112 201 C 126 224 144 250 158 270 Z';
    for (const m of [(d) => d, mirror]) {
      front.push(arm(REACH(m(armRaised))));
      front.push(art.line(REACH(m(`M 172 ${-8 - lift} L 166 ${-19 - lift}`)), { w: 1.2, color: softInk }));
      front.push(art.line(REACH(m(`M 177 ${-11 - lift} L 172 ${-22 - lift}`)), { w: 1.2, color: softInk }));
      front.push(art.shape(REACH(m(sleeve)), C.pajama, { overlay: stripes.overlay(REACH(m(sleeve))), tint: 0.3 }));
      front.push(art.line(REACH(m('M 138 183 L 113 200')), { w: 2.4, taper: 'none', color: C.pajamaTrim }));
    }
  } else if (curl) {
    // ---------- the roller is out, but one wave is still springy ----------
    front.push(strands([194, 26, 206, -4, 232, -6, 240, 14], 5, { spread: 6, w: [2.4, 4], color: C.hair }));
    front.push(strands([240, 14, 246, 30, 234, 40, 220, 32], 4, { spread: 5, w: [2, 3.4], color: C.hair }));
    front.push(strands([198, 24, 210, 0, 230, 0, 236, 16], 2, { spread: 4, w: [1.4, 2.4], color: C.hairLight, opacity: 0.85 }));
    for (const d of ['M 256 6 C 266 12 270 22 268 32', 'M 250 -12 C 262 -10 270 -4 273 4']) {
      front.push(art.line(d, { w: 1.6, taper: 'both', opacity: 0.5 }));
    }
  }

  const turn = (parts) => (parts.length ? `<g transform="rotate(${headTilt} ${CHIN[0]} ${CHIN[1]})">${parts.join('\n')}</g>` : '');
  return {
    svg: [art.defs(), turn(back), body.join('\n'), turn(head), front.join('\n')].join('\n'),
    top: BOARD.top,
    bottom: BOARD.bottom,
    width: BOARD.width,
  };
}
