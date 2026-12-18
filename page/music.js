// music.js
// The track that plays under the intro.
//
// There was one music slot before this, filled by whatever file you last
// picked. There are five candidates now and the only way to choose between
// them is to hear each one against the picture, so they all live here at once
// and switching is instant.
//
// The files stay in the browser (see vault.js). What the repo knows about them
// is in tracks.js: where each one's good part starts, and how loud.

import { TRACKS, trackFor, trackById, loadChoice, saveChoice, FADE, LENGTH } from './tracks.js';
import { putTrack, allTracks, removeTrack } from './vault.js';
import { live } from './sound.js';

const whole = new Map();          // id -> the decoded track, all of it
const cut = new Map();            // id -> just the part that plays
let choice = loadChoice();

export function chosen() {
  return choice.id ? trackById(choice.id) : null;
}
export function chosenId() {
  return choice.id;
}
export function volume() {
  return choice.volume;
}
export function haveTrack(id) {
  return whole.has(id);
}
export function loadedIds() {
  return [...whole.keys()];
}

export function choose(id) {
  choice = { ...choice, id: id && trackById(id) ? id : null };
  saveChoice(choice);
  return chosen();
}

export function setVolume(v) {
  choice = { ...choice, volume: Math.max(0, Math.min(Number(v) || 0, 2)) };
  saveChoice(choice);
}

/** Decode whatever is already in the browser. */
export async function restoreMusic() {
  const rows = await allTracks().catch(() => []);
  for (const row of rows) {
    try {
      whole.set(row.id, await live().decodeAudioData(await row.file.arrayBuffer()));
    } catch {
      /* a file that will not decode is simply not one of the options */
    }
  }
  return loadedIds();
}

/**
 * Take files that were dropped in. Returns what it recognised, so the panel
 * can say which of the five arrived and which name it could not place.
 */
export async function addMusicFiles(files, onStep = () => {}) {
  const got = [];
  const stuck = [];
  for (const file of files) {
    const track = trackFor(file.name);
    if (!track) { stuck.push(file.name); continue; }
    onStep(`reading ${track.label}…`);
    try {
      whole.set(track.id, await live().decodeAudioData(await file.arrayBuffer()));
      await putTrack({ id: track.id, file, filename: file.name });
      got.push(track);
    } catch {
      stuck.push(file.name);
    }
  }
  return { got, stuck };
}

export async function dropTrack(id) {
  whole.delete(id);
  cut.delete(id);
  await removeTrack(id).catch(() => {});
}

/**
 * One intro's worth, taken from where the track actually gets going.
 *
 * Every one of these opens sparse, so the first seven seconds of the file is
 * the worst seven seconds to use. The offsets in tracks.js are where each one
 * is busiest and starts on a beat — two and a half minutes in, for some.
 *
 * The ends are faded: a tenth of a second at the front so it does not click,
 * and a long tail at the back because only one of these is at a tempo that
 * finishes a phrase in the time available. The rest would otherwise stop
 * mid-bar.
 *
 * Volume is not baked in here. It is applied when the thing plays, so moving
 * the slider does not mean cutting the track again.
 */
export function sliceFor(id) {
  if (cut.has(id)) return cut.get(id);
  const buf = whole.get(id);
  const track = trackById(id);
  if (!buf || !track) return null;

  const rate = buf.sampleRate;
  const start = Math.max(0, Math.min(track.start, Math.max(0, buf.duration - LENGTH)));
  const from = Math.floor(start * rate);
  const n = Math.min(Math.round(LENGTH * rate), buf.length - from);
  if (n <= 0) return null;

  const ch = Math.min(2, buf.numberOfChannels);
  const out = live().createBuffer(ch, n, rate);
  const ni = Math.min(Math.floor(FADE.in * rate), n >> 1);
  const no = Math.min(Math.floor(FADE.out * rate), n >> 1);
  for (let c = 0; c < ch; c++) {
    const src = buf.getChannelData(Math.min(c, buf.numberOfChannels - 1));
    const d = out.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = src[from + i] || 0;
    for (let i = 0; i < ni; i++) d[i] *= i / ni;
    for (let i = 0; i < no; i++) d[n - 1 - i] *= (i / no) ** 1.4;
  }
  cut.set(id, out);
  return out;
}

/** How loud the chosen track should actually play. */
export function gainFor(id) {
  const t = trackById(id);
  return t ? t.gain * choice.volume : 0;
}

/** The slice of whatever is picked, or nothing. */
export function currentSlice() {
  return choice.id ? sliceFor(choice.id) : null;
}

/** Everything the panel needs to draw itself. */
export function trackList() {
  return TRACKS.map((t) => ({ ...t, loaded: whole.has(t.id), on: t.id === choice.id }));
}

/** The decoded track, all of it, before any trimming. */
export function wholeOf(id) {
  return whole.get(id) || null;
}
