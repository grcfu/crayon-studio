// hand.js
// Grace's hand, coming into the frame to take something off the screen.
//
// The palm, the folded fingers and the index finger are one silhouette; the
// thumb is a second shape laid over it, the way it crosses in front of the
// palm when you look at the back of a hand. Its own units run with the
// fingers pointing left and the pinch — where the thumb and the index finger
// meet — at the origin, and the forearm running off to the right past x=380.
// `hand()` places it in the frame, so the pen keeps its real weight however
// big the hand is drawn.

import { mix, circle, warpPath, pattern as weave } from './crayon.js';

const SKIN = '#f0c7a3';
const SHADE = '#d9a07c';

/** How far the finger and thumb open in each pose. */
const POSES = { reach: 26, pinch: 0 };

/** Palm, folded fingers and index finger, as one outline. */
function palmAndIndex(open) {
  const tip = -6 - open * 1.2;
  return (
    `M 4 ${tip} ` +
    // over the top of the index finger, up to the knuckle
    `C 34 ${tip - 22} 78 ${tip - 36} 116 -52 ` +
    // the back of the hand, a narrow wrist, then the forearm off the edge
    `C 152 -60 196 -62 240 -58 C 252 -56 262 -50 276 -47 ` +
    `C 330 -51 400 -55 470 -59 L 470 70 C 400 66 330 60 276 53 ` +
    `C 262 55 252 60 240 64 ` +
    // the heel of the hand
    `C 224 72 210 81 194 87 ` +
    // three folded fingers, each a bump below the palm
    `C 196 101 176 107 164 95 C 156 107 134 109 124 95 C 114 105 94 101 88 87 ` +
    // up the side of the palm to the base of the index finger
    `C 82 61 78 25 94 ${-8 - open * 0.6} ` +
    // and back along the underside of the index finger to its tip
    `C 74 ${-2 - open * 0.8} 34 ${2 - open * 0.9} 6 ${tip + 19} ` +
    `C 0 ${tip + 19} 0 ${tip + 5} 4 ${tip} Z`
  );
}

/** The thumb, which crosses in front of the palm. */
function thumb(open) {
  const t = open * 1.1;
  return (
    `M 190 44 C 152 50 104 44 60 ${26 + t * 0.5} C 40 ${16 + t * 0.7} 20 ${5 + t} 8 ${4 + t} ` +
    `C -4 ${4 + t} -6 ${22 + t} 6 ${25 + t} ` +
    `C 26 ${30 + t} 52 ${44 + t * 0.6} 74 58 C 110 74 152 86 182 82 C 198 78 202 48 190 44 Z`
  );
}

/**
 * One hand.
 *   at     where the pinch lands in the frame
 *   size   how long the hand is drawn, in frame pixels (wrist to fingertip)
 *   angle  degrees; 0 points the fingers straight to the left
 *   pose   'reach' (open) or 'pinch' (closed on something)
 *   held   a drawing in the hand's own units, laid in before the thumb so the
 *          hand appears to hold it
 */
export function hand({ art, at = [0, 0], size = 300, angle = 0, pose = 'pinch', held = '' }) {
  const open = POSES[pose] ?? 0;
  const k = size / 250;
  const a = (angle * Math.PI) / 180;
  const P = (d) =>
    warpPath(d, (x, y) => [at[0] + (x * Math.cos(a) - y * Math.sin(a)) * k, at[1] + (x * Math.sin(a) + y * Math.cos(a)) * k]);
  const crease = mix(SHADE, art.ink, 0.4);
  const out = [];
  const body = palmAndIndex(open);
  const tipY = -6 - open * 1.2;

  out.push(art.fill(P(body), SKIN));
  // the palm sits back from the index finger, so it is a shade darker
  out.push(art.fill(P('M 124 -46 C 166 -54 212 -56 250 -53 L 250 58 C 226 66 210 78 196 88 C 188 50 158 -8 124 -46 Z'), mix(SKIN, SHADE, 0.5), { opacity: 0.45 }));
  out.push(art.outline(P(body), { w: 2.2, maxLen: 120 }));
  // the knuckles, and where the folded fingers meet each other
  out.push(art.line(P('M 122 -48 C 142 -28 152 -4 152 20'), { w: 1.3, color: crease, opacity: 0.55 }));
  for (const [x, y] of [[180, 80], [144, 94], [104, 90]]) {
    out.push(art.line(P(`M ${x} ${y} C ${x - 12} ${y - 20} ${x - 12} ${y - 34} ${x - 2} ${y - 44}`), { w: 1.4, color: crease, opacity: 0.8 }));
  }
  out.push(art.line(P('M 248 -58 C 256 -26 256 28 248 64'), { w: 1.4, color: crease, opacity: 0.5 }));

  if (held) out.push(held);

  const th = thumb(open);
  out.push(art.fill(P(th), SKIN), art.outline(P(th), { w: 2 }));
  out.push(art.line(P(`M 156 ${56 + open * 0.3} C 124 48 88 34 56 ${22 + open * 0.8}`), { w: 1.3, color: crease, opacity: 0.55 }));

  // a knuckle crease on the index finger, and a nail on each digit
  out.push(art.line(P(`M 52 ${tipY - 17} C 60 ${tipY - 8} 60 ${tipY + 2} 50 ${tipY + 11}`), { w: 1.2, color: crease, opacity: 0.75 }));
  for (const [cx, cy, rx, ry, deg] of [
    [11, tipY + 7, 11, 8, -22],
    [12, 15 + open * 1.1, 10, 7.5, 20],
  ]) {
    const nail = circle(cx, cy, rx, ry, deg);
    out.push(art.fill(P(nail), mix(SKIN, '#ffffff', 0.42)), art.outline(P(nail), { w: 1.1 }));
  }
  return out.join('\n');
}

/** Turns a drawing in the hand's own units into one placed in the frame. */
export function inHand({ at = [0, 0], size = 300, angle = 0 }) {
  const k = size / 250;
  const a = (angle * Math.PI) / 180;
  return (d) => warpPath(d, (x, y) => [at[0] + (x * Math.cos(a) - y * Math.sin(a)) * k, at[1] + (x * Math.sin(a) + y * Math.cos(a)) * k]);
}

/**
 * A dress on a hanger, hanging from the pinch, in the hand's own units.
 * `P` places a path in the frame (use `inHand`).
 */
export function hangingDress({ art, P, dress = '#1f2b4d', dots = '#fbf5e6', wood = '#c79a6d', pattern = 'dots', prefix = 'hd' }) {
  const out = [];
  // the hook, held between finger and thumb
  out.push(art.line(P('M 2 2 C 10 6 12 16 6 22 C 2 26 -2 28 -2 34'), { w: 3.2, color: wood, taper: 'none' }));
  const bar = 'M -2 34 L -68 76 L -63 84 L -2 48 L 61 84 L 66 76 Z';
  out.push(art.fill(P(bar), wood), art.outline(P(bar), { w: 1.6 }));
  // the dress itself
  const body =
    'M -46 72 C -42 88 -38 104 -37 120 C -36 136 -40 152 -42 168 ' +
    'C -52 214 -64 266 -76 316 C -24 332 28 332 80 316 ' +
    'C 68 266 56 214 46 168 C 44 152 40 136 41 120 C 42 104 46 88 50 72 ' +
    'C 32 64 -28 64 -46 72 Z';
  out.push(art.fill(P(body), dress));
  if (pattern === 'dots') out.push(art.dots(P(body), dots, { size: 26, r: 3.6 }));
  else if (pattern !== 'plain') {
    const pat = weave(`${prefix}-weave`, pattern, dots, { size: pattern === 'gingham' ? 24 : 32, weight: 4.2 });
    out.push(pat.def, `<path d="${P(body)}" fill="url(#${prefix}-weave)"/>`);
  }
  out.push(art.outline(P(body), { w: 2, maxLen: 150 }));
  // the straps, and a fold or two
  out.push(art.line(P('M -44 72 L -24 46'), { w: 3.4, color: dress, taper: 'none' }));
  out.push(art.line(P('M 48 72 L 26 46'), { w: 3.4, color: dress, taper: 'none' }));
  for (const d of ['M -20 190 C -26 236 -34 280 -42 312', 'M 16 190 C 22 236 30 280 38 312']) {
    out.push(art.line(P(d), { w: 1.4, color: '#ffffff', opacity: 0.25 }));
  }
  return out.join('\n');
}

/** The little navy dress, just lifted off the screen, pinched between the fingers. */
export function smallDress({ art, P, dress = '#1f2b4d', dots = '#fbf5e6', pattern = 'dots', prefix = 'sd' }) {
  const body =
    'M -17 10 C -15 20 -13 30 -13 40 C -13 50 -15 60 -17 70 L -24 112 L 24 112 L 17 70 ' +
    'C 15 60 13 50 13 40 C 13 30 15 20 17 10 C 8 6 -8 6 -17 10 Z';
  let fillPattern = '';
  if (pattern === 'dots') fillPattern = art.dots(P(body), dots, { size: 14, r: 2 });
  else if (pattern !== 'plain') {
    const pat = weave(`${prefix}-weave2`, pattern, dots, { size: pattern === 'gingham' ? 12 : 16, weight: 2.1 });
    fillPattern = pat.def + `<path d="${P(body)}" fill="url(#${prefix}-weave2)"/>`;
  }
  return [
    art.line(P('M -8 2 L -15 12'), { w: 2.2, color: dress, taper: 'none' }),
    art.line(P('M 8 2 L 15 12'), { w: 2.2, color: dress, taper: 'none' }),
    art.fill(P(body), dress),
    fillPattern,
    art.outline(P(body), { w: 1.6 }),
  ].join('\n');
}
