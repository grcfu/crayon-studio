// stage.js
// A tiny perspective camera, so the room can be seen from an angle.
// The room is measured in centimetres:
//   X  along the window wall (left to right)
//   Y  up from the floor
//   Z  out from the window wall, into the room
// project() turns a point in the room into a point on the 1920 x 1080 frame.
// A slow, uneven drift is added on top so nothing lines up the way a ruler
// would make it, the way freehand perspective never quite does.

import { warpPath } from './crayon.js';
import { rng } from './ink.js';

export function stage({ eye = [20, 118, 300], yaw = 30, pitch = 4, focal = 1500, centre = [960, 560], wonk = 5, seed = 3, corner = 270 } = {}) {
  const ps = (yaw * Math.PI) / 180;
  const ph = (pitch * Math.PI) / 180;
  const f = [Math.sin(ps) * Math.cos(ph), -Math.sin(ph), -Math.cos(ps) * Math.cos(ph)];
  const r = [Math.cos(ps), 0, Math.sin(ps)];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const rand = rng(seed * 331 + 7);
  const ph4 = [0, 1, 2, 3].map(() => rand() * Math.PI * 2);
  const drift = (x, y) => [
    x + (wonk * (Math.sin(x / 330 + ph4[0]) + 0.6 * Math.sin(y / 270 + ph4[1]))) / 1.6,
    y + (wonk * (Math.sin(y / 310 + ph4[2]) + 0.6 * Math.sin(x / 290 + ph4[3]))) / 1.6,
  ];
  const depth = (X, Y, Z) => Math.max(20, dot([X - eye[0], Y - eye[1], Z - eye[2]], f));
  const project = (X, Y, Z) => {
    const v = [X - eye[0], Y - eye[1], Z - eye[2]];
    const z = Math.max(20, dot(v, f));
    return drift(centre[0] + (focal * dot(v, r)) / z, centre[1] - (focal * dot(v, u)) / z);
  };
  const plane = (toRoom) => (d) => warpPath(d, (a, b) => project(...toRoom(a, b)));
  return {
    corner,
    project,
    /** how many pixels one centimetre covers at this spot */
    scale: (X, Y, Z) => focal / depth(X, Y, Z),
    /** draw on the window wall: path coordinates are (X, Y) */
    wallA: plane((x, y) => [x, y, 0]),
    /** draw on the side wall: path coordinates are (Z, Y) */
    wallB: plane((z, y) => [corner, y, z]),
    /** draw on the floor, or on any level surface: path coordinates are (X, Z) */
    level: (Y = 0) => plane((x, z) => [x, Y, z]),
    /** draw on an upright surface facing the room at depth Z: coordinates are (X, Y) */
    facing: (Z) => plane((x, y) => [x, y, Z]),
    /** draw on an upright surface facing sideways at X: coordinates are (Z, Y) */
    side: (X) => plane((z, y) => [X, y, z]),
  };
}
