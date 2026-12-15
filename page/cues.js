// cues.js
// When each sound happens, and which file it comes from.
//
// The cuts in frames.js used to carry their own sound names, which meant a
// sound could only ever land exactly on a cut. Pulling the cue sheet out into
// its own list makes each cue a thing in its own right: it has a time you can
// drag, a volume, and a file behind it, and you can throw one away without
// touching the drawing.
//
// No audio lives in this repo. The files stay in your browser (see vault.js);
// what is written down here is only *when* and *how loud*.

/** How long the intro runs. Cues past this never get heard. */
export const SPAN = 7.55;

/**
 * The sounds the intro knows about.
 *   match   words in a filename that mean "this is that sound"
 *   slices  the useful parts of the file, in seconds. Most downloads are
 *           mostly silence, or far too long; these windows are the bit worth
 *           playing. More than one slice means a sound with variations —
 *           typing, where the same key twice in a row gives it away.
 *   fade    a gentle in and out, so a slice never starts with a click
 *   highpass  cut everything below this, for files with sub-bass you cannot
 *           hear on a laptop but that thumps in headphones
 */
export const SOUNDS = {
  pencil: {
    label: 'pencil',
    mark: 'pe',
    match: ['pencil', 'write', 'scribble', 'sketch', 'draw'],
    slices: [[2.0, 2.34]],
    fade: [0.02, 0.04],
  },
  whoosh: {
    label: 'whoosh',
    mark: 'wh',
    match: ['whoosh', 'swoosh', 'transition'],
    slices: [[0.3, 1.05]],
    fade: [0.04, 0.04],
    highpass: 150,
  },
  pop: {
    label: 'pop',
    mark: 'po',
    match: ['pop', 'bubble', 'blip'],
    slices: [[0.08, 0.36]],
    fade: [0.01, 0.04],
  },
  swish: {
    label: 'swish',
    mark: 'sw',
    match: ['swish', 'swipe', 'woosh'],
    slices: [[0.2, 0.58]],
    fade: [0.016, 0.04],
  },
  key: {
    label: 'key tap',
    mark: 'ky',
    match: ['keyboard', 'typing', 'type', 'key'],
    // six different taps lifted out of one recording. Repeating a single tap
    // fifteen times does not sound like typing, it sounds like a machine.
    slices: [
      [0.458, 0.516], [0.868, 0.926], [2.323, 2.381],
      [2.818, 2.876], [3.858, 3.916], [5.038, 5.096],
    ],
    fade: [0.003, 0.018],
  },
  click: {
    label: 'mouse click',
    mark: 'cl',
    match: ['click', 'mouse'],
    slices: [[0.14, 0.42]],
    fade: [0.01, 0.04],
  },
  chime: {
    label: 'chime',
    mark: 'ch',
    match: ['success', 'chime', 'vibraphone', 'notification', 'bell', 'ding'],
    slices: [[0.01, 1.35]],
    fade: [0.004, 0.35],
  },
  pickup: {
    label: 'pick up',
    mark: 'pu',
    match: ['pick', 'pickup', 'item', 'grab', 'collect'],
    slices: [[0.06, 0.9]],
    fade: [0.01, 0.04],
  },
  sparkle: {
    label: 'sparkle',
    mark: 'sp',
    match: ['sparkle', 'magic', 'wink', 'twinkle', 'shimmer'],
    slices: [[0.02, 0.76]],
    fade: [0.01, 0.04],
  },
  boing: {
    label: 'boing',
    mark: 'bo',
    match: ['boing', 'spring', 'sproing', 'bounce'],
    slices: null, // nothing loaded for this one yet
    fade: [0.006, 0.05],
  },
};

/** Guess which sound a dropped file is, from its name. */
export function soundFor(filename) {
  const name = filename.toLowerCase();
  let best = null;
  let bestLen = 0;
  for (const [key, s] of Object.entries(SOUNDS)) {
    for (const word of s.match) {
      // longest matching word wins, so "keyboard" beats a stray "key"
      if (name.includes(word) && word.length > bestLen) {
        best = key;
        bestLen = word.length;
      }
    }
  }
  return best;
}

let seq = 0;
const cue = (at, sound, gain, note, slice = 0) => ({
  id: `c${(seq++).toString(36)}`, at, sound, gain, note, slice, off: false,
});

// the name types across the laptop at 0.09s a tap, which a person could do
const NAME_TAPS = [3.1, 3.19, 3.28, 3.37, 3.46, 3.55];
// the title would type at 0.066s a tap — seventeen a second, which nobody can
// do and which smears into a buzz. Every other tap, at about eight a second.
const TITLE_TAPS = [6.19, 6.321, 6.452, 6.583, 6.714];

/** Where every sound starts out. */
export function defaultCues() {
  seq = 0;
  return [
    cue(0.2, 'pencil', 0.22, 'the room gets sketched'),
    cue(0.45, 'whoosh', 0.05, 'colour washes in'),
    cue(0.78, 'pencil', 0.2, 'your things get sketched'),
    cue(1.08, 'pop', 0.4, 'the props arrive'),
    cue(1.86, 'swish', 0.26, 'first curler pull'),
    cue(2.01, 'swish', 0.24, 'second curler pull'),
    cue(2.16, 'boing', 0.4, 'hair springs out'),
    { ...cue(2.34, 'swish', 0.15, 'hair settles'), off: true },
    ...NAME_TAPS.map((t, i) => cue(t, 'key', 0.22, 'your name types', i % 6)),
    cue(3.71, 'click', 0.42, 'subscribe click'),
    cue(3.82, 'chime', 0.52, 'subscribed'),
    cue(4.42, 'pop', 0.2, 'picking the outfit'),
    cue(5.06, 'pickup', 0.32, 'the dress comes off the screen'),
    cue(5.79, 'sparkle', 0.42, 'and she is wearing it'),
    ...TITLE_TAPS.map((t, i) => cue(t, 'key', 0.21, 'the title types', (i + 3) % 6)),
  ].sort((a, b) => a.at - b.at);
}

/** A fresh cue to drop in, in the middle of nowhere in particular. */
export function newCue(at = 0, sound = 'pop') {
  return cue(Math.max(0, Math.min(at, SPAN)), sound, 0.35, 'new sound');
}

// ------------------------------------------------------------- keeping them
// The cue sheet is small and is only ever yours, so localStorage is the right
// home for it. The sound files themselves are far too big and live in
// IndexedDB instead.

const KEY = 'crayon-studio:cues';

export function loadCues() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (!Array.isArray(raw) || !raw.length) return defaultCues();
    // trust the shape but not the contents
    const clean = raw
      .filter((c) => c && typeof c.at === 'number' && SOUNDS[c.sound])
      .map((c, i) => ({
        id: c.id || `c${i.toString(36)}`,
        at: Math.max(0, Math.min(Number(c.at), SPAN)),
        sound: c.sound,
        gain: Math.max(0, Math.min(Number(c.gain) || 0.35, 1)),
        note: String(c.note || ''),
        slice: Number(c.slice) || 0,
        off: Boolean(c.off),
      }));
    return clean.length ? clean.sort((a, b) => a.at - b.at) : defaultCues();
  } catch {
    return defaultCues();
  }
}

export function saveCues(cues) {
  try {
    localStorage.setItem(KEY, JSON.stringify(cues));
  } catch {
    /* a full or blocked store is not worth interrupting anyone over */
  }
}

export function forgetCues() {
  try { localStorage.removeItem(KEY); } catch {}
}
