// tracks.js
// The music that can sit under the intro.
//
// No audio in here, and none in this repo: a licence that covers putting a
// track in a video does not cover handing the file on, which is what a public
// repo does. What is written down is where each track's good part starts and
// how loud it should be — the findings, not the recordings. Drop the file in
// once and the studio matches it by name and applies the rest.
//
// `start` is not the top of the track. Every one of these opens sparse, so
// each was searched for the best seven and a half seconds: beginning on a
// beat, busy enough not to sound empty, with no dead air in the middle.
//
// `gain` is set so the sound effects stay above the music rather than fighting
// it — between about 9 and 17 dB above, measured on the mix.

import { SPAN } from './cues.js';

/** A gentle lead-in, and a longer tail so the end does not simply stop. */
export const FADE = { in: 0.1, out: 0.7 };

export const TRACKS = [
  {
    id: 'house',
    label: 'lofi house',
    by: 'zephira',
    bpm: 120.4,
    start: 159.32,
    gain: 0.23,
    match: ['611107', 'lofi-house'],
    // the only one of the five whose phrase nearly fits: four bars at 120 is
    // 7.97s against an intro of 7.55, so it arrives sounding finished
    note: 'four bars almost exactly — the only one that lands',
  },
  {
    id: 'soul',
    label: 'lofi soul',
    by: 'zephira',
    bpm: 75.2,
    start: 57.59,
    gain: 0.44,
    match: ['588903', 'lofi-soul'],
    note: 'the pick — starts on a downbeat, fades out rather than resolving',
  },
  {
    id: 'music',
    label: 'lofi music',
    by: 'zephira',
    bpm: 75.2,
    start: 99.97,
    gain: 0.47,
    match: ['577896', 'lofi-music'],
    note: 'same tempo and artist as the soul one — expect them to feel alike',
  },
  {
    id: 'cocktail',
    label: 'cocktail bar',
    by: 'alex morgan',
    bpm: 85.2,
    start: 93.86,
    gain: 0.3,
    match: ['568153', 'cocktail-bar'],
    note: 'warmer and busier',
  },
  {
    id: 'vlog',
    label: 'lofi vlog',
    by: 'velario',
    bpm: 88.2,
    start: 62.75,
    gain: 0.55,
    match: ['600937', 'lofi-vlog'],
    note: 'the sparsest source; may feel thin under a busy intro',
  },
];

/**
 * Which track a dropped file is.
 *
 * The number in a Pixabay filename is the reliable part: the words around it
 * change depending on how it was downloaded, the id does not. Words are only
 * the fallback.
 */
export function trackFor(filename) {
  const name = filename.toLowerCase();
  for (const t of TRACKS) {
    if (t.match.some((m) => /^\d+$/.test(m) && name.includes(m))) return t;
  }
  for (const t of TRACKS) {
    if (t.match.some((m) => !/^\d+$/.test(m) && name.includes(m))) return t;
  }
  return null;
}

export function trackById(id) {
  return TRACKS.find((t) => t.id === id) || null;
}

/** How long a slice to take. One intro's worth. */
export const LENGTH = SPAN;

// ------------------------------------------------------------- what is picked
// Which track is on is a preference, not a document, so it lives in
// localStorage next to the cue sheet rather than in a saved file.

const KEY = 'crayon-studio:music';

/** What a browser that has never been told otherwise starts on. */
export const DEFAULT_ID = 'soul';

export function loadChoice() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (!raw || typeof raw !== 'object') return { id: DEFAULT_ID, volume: 1 };
    return {
      id: trackById(raw.id) ? raw.id : null,
      volume: Math.max(0, Math.min(Number(raw.volume) ?? 1, 2)),
    };
  } catch {
    return { id: null, volume: 1 };
  }
}

export function saveChoice(choice) {
  try { localStorage.setItem(KEY, JSON.stringify(choice)); } catch {}
}
