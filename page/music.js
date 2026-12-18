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

import { TRACKS, trackFor, trackById, loadChoice, saveChoice } from './tracks.js';
import { putTrack, allTracks, removeTrack } from './vault.js';
import { live } from './sound.js';

const whole = new Map();          // id -> the decoded track, all of it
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
  await removeTrack(id).catch(() => {});
}

/** Everything the panel needs to draw itself. */
export function trackList() {
  return TRACKS.map((t) => ({ ...t, loaded: whole.has(t.id), on: t.id === choice.id }));
}

/** The decoded track, all of it, before any trimming. */
export function wholeOf(id) {
  return whole.get(id) || null;
}
