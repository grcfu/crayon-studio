// scene.js
// Puts one still frame of the intro together: paper, room, props and Grace.

import { PALETTE } from './crayon.js';
import { camera } from './ink.js';
import { room } from './room.js';
import { props } from './props.js';
import { character, BOARD } from './character.js';

/** Where Grace stands in the room: the middle of her feet, and how big she is drawn. */
export const GRACE = { x: 400, y: 1002, scale: 0.93 };

export const FRAME = { width: 1920, height: 1080 };

/** The paper everything is drawn on, with a little tooth to it. */
function paper(prefix) {
  const { width: w, height: h } = FRAME;
  return {
    under: `<rect width="${w}" height="${h}" fill="${PALETTE.cream}"/>`,
    // laid over the finished drawing so the grain shows through the colour too
    over: `<filter id="${prefix}-grain" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="4" result="n"/>
  <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.36  0 0 0 0 0.26  0 0 0 0 0.18  0 0 0 0.13 0"/>
</filter>
<rect width="${w}" height="${h}" filter="url(#${prefix}-grain)"/>`,
  };
}

/**
 * One still.
 *   view   { cx, cy, zoom } where the camera looks
 *   look   'before' (pajamas), 'after' (dress) or 'none' (empty room)
 *   show   which props are out, for example { boba: false }
 *   moved  where a prop has been dragged to, for example { boba: { x, y, scale } }
 *   title  this episode's title, written on the sticky note
 *   seed   changes the wobble of every line
 */
export function scene({ view = {}, look = 'before', show = {}, moved = {}, title = 'a day in my life', seed = 21, prefix = 'f' } = {}) {
  const cam = camera({ ...view, ...FRAME });
  const page = paper(prefix);
  // once she is holding her boba, the one on the desk has been picked up
  const out = look === 'after' ? { ...show, boba: false } : show;
  const things = props({ cam, seed: seed + 10, prefix: `${prefix}-prop`, show: out, moved, text: title });
  const parts = [page.under, room({ seed, prefix: `${prefix}-room`, cam }).svg, things.wall, things.desk, things.floor];
  if (look !== 'none') {
    const k = GRACE.scale * cam.zoom;
    const x = cam.x(GRACE.x) - (BOARD.width / 2) * k;
    const y = cam.y(GRACE.y) - BOARD.bottom * k;
    // the shadow at her feet, then Grace herself
    parts.push(`<ellipse cx="${cam.x(GRACE.x)}" cy="${cam.y(GRACE.y - 8)}" rx="${92 * cam.zoom}" ry="${13 * cam.zoom}" fill="${PALETTE.navy}" opacity="0.16"/>`);
    parts.push(`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(3)})">${character({ look, seed: seed + 3, prefix: `${prefix}-grace` }).svg}</g>`);
  }
  parts.push(page.over);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FRAME.width} ${FRAME.height}" width="${FRAME.width}" height="${FRAME.height}">
${parts.join('\n')}
</svg>`;
}
