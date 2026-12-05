// sound.js
// Playing the intro's sound effects.
//
// These used to be synthesised from scratch — oscillators and filtered noise.
// That was safe but it sounded synthesised, so the effects are now real
// recordings you choose yourself. The files stay in your browser and never go
// near this repo; what the repo holds is the cue sheet in cues.js saying when
// each one fires, plus one mixed-down bed so the page still has sound for
// anyone who opens it without having loaded anything.
//
// Two things happen to every file on the way in:
//   - it is cut down to the useful part. Downloads are mostly silence, or run
//     for thirty-five seconds when you need a third of one.
//   - it is normalised. That way the numbers in the cue sheet mean the same
//     thing whether the file arrived quiet or deafening.

import { SOUNDS, SPAN, soundFor } from './cues.js';
import { putSound, allSounds, removeSound } from './vault.js';

/** The bed that plays when you have not loaded any files of your own. */
const BED = 'page/intro-sound.mp3';

export function defaultSound() {
  return { on: true, master: 0.8 };
}

// ------------------------------------------------------------------ decoding

let shared = null;
function ctx() {
  if (!shared) shared = new (window.AudioContext || window.webkitAudioContext)();
  if (shared.state === 'suspended') shared.resume();
  return shared;
}

function normalise(buf) {
  let peak = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      const v = Math.abs(d[i]);
      if (v > peak) peak = v;
    }
  }
  if (peak > 0.0001 && Math.abs(peak - 1) > 0.01) {
    const k = 1 / peak;
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] *= k;
    }
  }
  return buf;
}

/**
 * Where the sound in a stretch of audio actually begins.
 *
 * This matters more than it sounds like it should. A window picked by eye
 * often opens on a little silence, and a cue whose file begins with 90ms of
 * nothing fires 90ms after the picture it belongs to — which is exactly long
 * enough to feel wrong without being obvious enough to explain.
 */
function onsetIn(buf, start, end) {
  const d = buf.getChannelData(0);
  let peak = 0;
  for (let i = start; i < end; i++) peak = Math.max(peak, Math.abs(d[i]));
  if (peak <= 0.0001) return start;
  const floor = peak * 0.04;
  for (let i = start; i < end; i++) if (Math.abs(d[i]) > floor) return i;
  return start;
}

/** Cut one usable piece out of a decoded file, fade its ends, tidy its bottom. */
async function sliceOf(buf, window, fade, highpass) {
  const rate = buf.sampleRate;
  const [a, b] = window;
  const asked = Math.max(0, Math.floor(a * rate));
  const end = Math.max(asked + 1, Math.min(buf.length, Math.floor(b * rate)));
  // step back a hair from the onset so the attack itself is not clipped off
  const start = Math.max(asked, onsetIn(buf, asked, end) - Math.floor(0.003 * rate));
  const n = end - start;
  const ch = Math.min(2, buf.numberOfChannels);
  const out = ctx().createBuffer(ch, n, rate);
  const [fin, fout] = fade || [0.01, 0.04];
  const ni = Math.min(Math.floor(fin * rate), n >> 1);
  const no = Math.min(Math.floor(fout * rate), n >> 1);

  for (let c = 0; c < ch; c++) {
    const src = buf.getChannelData(Math.min(c, buf.numberOfChannels - 1));
    const d = out.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = src[start + i] || 0;
    for (let i = 0; i < ni; i++) d[i] *= (i / ni) ** 1.5;
    for (let i = 0; i < no; i++) d[n - 1 - i] *= (i / no) ** 1.5;
  }
  if (!highpass) return normalise(out);

  const off = new OfflineAudioContext(ch, n, rate);
  const src = off.createBufferSource();
  src.buffer = out;
  const hp = off.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = highpass;
  src.connect(hp);
  hp.connect(off.destination);
  src.start(0);
  return normalise(await off.startRendering());
}

/**
 * If a file has no windows written down for it, find the sound in it: skip the
 * silence at the front and keep a second and a half. Good enough for a file we
 * have never seen, and the panel can always be told otherwise.
 */
function guessWindow(buf) {
  const d = buf.getChannelData(0);
  const rate = buf.sampleRate;
  let peak = 0;
  for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  const floor = peak * 0.04;
  let first = 0;
  for (let i = 0; i < d.length; i++) {
    if (Math.abs(d[i]) > floor) { first = i; break; }
  }
  const a = Math.max(0, first / rate - 0.005);
  return [a, Math.min(buf.duration, a + 1.5)];
}

async function cutUp(name, buf) {
  const recipe = SOUNDS[name] || {};
  const windows = recipe.slices && recipe.slices.length ? recipe.slices : [guessWindow(buf)];
  const pieces = [];
  for (const w of windows) {
    // a window written for someone else's file may fall off the end of yours
    const fits = w[0] < buf.duration ? w : guessWindow(buf);
    pieces.push(await sliceOf(buf, fits, recipe.fade, recipe.highpass));
  }
  return pieces;
}

// ------------------------------------------------------------- the sound set

let samples = {};   // { pencil: [AudioBuffer, …], … }
let bed = null;     // the mixed-down fallback
let bedTried = false;

export function loadedSounds() {
  return Object.keys(samples);
}
export function hasSamples() {
  return Object.keys(samples).length > 0;
}

/** Decode everything already sitting in the browser. */
export async function restoreSounds() {
  const rows = await allSounds().catch(() => []);
  for (const row of rows) {
    try {
      const buf = await ctx().decodeAudioData(await row.file.arrayBuffer());
      samples[row.id] = await cutUp(row.id, buf);
    } catch {
      /* a file that will not decode is simply not available */
    }
  }
  return loadedSounds();
}

/**
 * Take files the person dropped in. Returns what it worked out, so the panel
 * can say "that one was a mouse click" or admit it had no idea.
 */
export async function addSoundFiles(files, onStep = () => {}) {
  const got = [];
  const stuck = [];
  for (const file of files) {
    const name = soundFor(file.name);
    if (!name) { stuck.push(file.name); continue; }
    onStep(`reading ${file.name}…`);
    try {
      const buf = await ctx().decodeAudioData(await file.arrayBuffer());
      samples[name] = await cutUp(name, buf);
      await putSound({ id: name, file, filename: file.name });
      got.push({ name, filename: file.name, pieces: samples[name].length });
    } catch {
      stuck.push(file.name);
    }
  }
  return { got, stuck };
}

export async function dropSound(name) {
  delete samples[name];
  await removeSound(name).catch(() => {});
}

/** The committed mix, for a browser that has none of your files. */
async function theBed() {
  if (bed || bedTried) return bed;
  bedTried = true;
  try {
    const res = await fetch(BED);
    if (!res.ok) return null;
    bed = await ctx().decodeAudioData(await res.arrayBuffer());
  } catch {
    bed = null;
  }
  return bed;
}

// -------------------------------------------------------------------- firing

function pieceFor(cue) {
  const set = samples[cue.sound];
  if (!set || !set.length) return null;
  return set[(cue.slice || 0) % set.length];
}

/** Is there anything behind this cue? The panel greys out the ones with nothing. */
export function cueIsReady(cue) {
  return Boolean(pieceFor(cue));
}

/** Put one cue into an audio graph at time `when`. */
export function playCue(audioCtx, out, cue, when, master = 0.8) {
  const piece = pieceFor(cue);
  if (!piece) return false;
  const src = audioCtx.createBufferSource();
  src.buffer = piece;
  const g = audioCtx.createGain();
  g.gain.value = (cue.gain ?? 0.35) * master;
  src.connect(g);
  g.connect(out);
  src.start(Math.max(when, audioCtx.currentTime || 0));
  return true;
}

/** Hear one cue on its own, right now. */
export function auditionCue(cue, master = 0.8) {
  const a = ctx();
  return playCue(a, a.destination, cue, a.currentTime + 0.01, master);
}

let bedNode = null;
/** Play the fallback bed from a given point, for previews with no files loaded. */
export async function startBed(at, master = 0.8) {
  stopBed();
  const buf = await theBed();
  if (!buf || at >= buf.duration) return false;
  const a = ctx();
  bedNode = a.createBufferSource();
  bedNode.buffer = buf;
  const g = a.createGain();
  g.gain.value = master;
  bedNode.connect(g);
  g.connect(a.destination);
  bedNode.start(0, at);
  return true;
}
export function stopBed() {
  try { if (bedNode) bedNode.stop(); } catch {}
  bedNode = null;
}

export function live() {
  return ctx();
}

// ------------------------------------------------------------- the whole mix

/**
 * The soundtrack rendered off-screen for the export: every cue at its time,
 * your own audio underneath if you added some.
 */
export async function renderMix(cues, sound, music, seconds = SPAN) {
  const rate = 48000;
  const length = Math.ceil((seconds + 0.5) * rate);
  const off = new OfflineAudioContext(2, length, rate);
  const master = sound.on === false ? 0 : sound.master ?? 0.8;

  if (hasSamples()) {
    for (const cue of cues) {
      if (cue.off || cue.at > seconds) continue;
      playCue(off, off.destination, cue, cue.at, master);
    }
  } else {
    const buf = await theBed();
    if (buf) {
      const src = off.createBufferSource();
      src.buffer = buf;
      const g = off.createGain();
      g.gain.value = master;
      src.connect(g);
      g.connect(off.destination);
      src.start(0);
    }
  }

  if (music && music.buffer && music.on) {
    const src = off.createBufferSource();
    src.buffer = music.buffer;
    const g = off.createGain();
    g.gain.setValueAtTime(music.volume * master, 0);
    g.gain.setValueAtTime(music.volume * master, Math.max(0.01, seconds - 0.4));
    g.gain.linearRampToValueAtTime(0.0001, seconds + 0.4);
    src.connect(g);
    g.connect(off.destination);
    src.start(0);
    src.stop(seconds + 0.45);
  }
  return off.startRendering();
}

/** An AudioBuffer as a plain 16-bit WAV file, for when a browser cannot pack AAC. */
export function toWav(buffer) {
  const ch = buffer.numberOfChannels;
  const n = buffer.length;
  const bytes = 44 + n * ch * 2;
  const out = new DataView(new ArrayBuffer(bytes));
  const text = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  out.setUint32(4, bytes - 8, true);
  text(8, 'WAVEfmt ');
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, ch, true);
  out.setUint32(24, buffer.sampleRate, true);
  out.setUint32(28, buffer.sampleRate * ch * 2, true);
  out.setUint16(32, ch * 2, true);
  out.setUint16(34, 16, true);
  text(36, 'data');
  out.setUint32(40, n * ch * 2, true);
  const chans = Array.from({ length: ch }, (_, c) => buffer.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, chans[c][i]));
      out.setInt16(o, v * 0x7fff, true);
      o += 2;
    }
  }
  return new Blob([out.buffer], { type: 'audio/wav' });
}
