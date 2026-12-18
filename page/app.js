// app.js
// The little editor: builds every cut of the intro from src/, shows it playing,
// and lets the text, colours and props be changed and the result downloaded.

import { still, FRAME } from '../src/still.js';
import { frames } from '../src/frames.js';
import {
  defaultSound, renderMix, toWav, restoreSounds, addSoundFiles,
  hasSamples, loadedSounds, cueIsReady, auditionCue, playCue, startBed, stopBed, live,
} from './sound.js';
import { SOUNDS, SPAN, loadCues, saveCues, defaultCues, newCue } from './cues.js';
import {
  restoreMusic, addMusicFiles, trackList, loadedIds, choose, setVolume,
  currentSlice, gainFor, chosenId,
} from './music.js';
import { banner, BANNER } from '../src/banner.js';
import {
  drawThumb, newBlock, layoutBlock, THUMB, PALETTES, EDGES, RIMS, rimLook, inkFor,
  contrastBehind, readContrast, coveredWarnings, toOutput, encode,
} from '../src/thumb.js';
import { cutOut, readImage, toCanvas, traceAlpha } from './cutout.js';
import * as vault from './vault.js';

const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------- settings
const PROP_NAMES = {
  laptop: 'laptop',
  camera: 'camera',
  boba: 'boba',
  whisk: 'whisk & bowl',
  polish: 'nail polish',
  gloss: 'lip gloss',
  volleyball: 'volleyball',
  bag: 'shopping bag',
  pinboard: 'pinboard',
};

const state = {
  episode: 'a day in my life',
  name: 'withgracefu',
  titleColor: '',
  titleScale: 1,
  titleLines: 1,
  dress: '#1f2b4d',
  markings: '',
  pattern: 'dots',
  pajama: '',
  show: Object.fromEntries(Object.keys(PROP_NAMES).map((k) => [k, true])),
  sound: defaultSound(),
  cues: loadCues(),
  banner: { name: 'grace fu', guide: true, gesture: 'boba', side: 'right', big: false },
  end: { text: 'thanks for watching', layout: 'subscribe' },
  thumb: {
    palette: 'punch',
    scrim: true,
    grayscale: false,
    guides: true,
    blocks: [],      // everything written on it, front of the picture first
    layers: [],      // the photographs, likewise
  },
};
let mode = 'intro';

/** Every cut of the intro, with the settings folded in. */
function cutList() {
  const cuts = frames({ episode: state.episode.trim().toLowerCase() || ' ', name: state.name.trim().toLowerCase() || 'withgracefu' });
  const off = Object.keys(state.show).filter((k) => !state.show[k]);
  return cuts.map((cut, i) => {
    const show = { ...(cut.show || {}) };
    for (const k of off) show[k] = false;
    const graceColors = { dress: state.dress };
    if (state.markings) graceColors.markings = state.markings;
    if (state.pajama) graceColors.pajama = state.pajama;
    return { ...cut, show, graceColors, pattern: state.pattern, titleColor: state.titleColor || null, titleScale: state.titleScale, titleLines: state.titleLines, prefix: `c${i}` };
  });
}

// ------------------------------------------------- drawing cuts into bitmaps
let fontCss = null;
async function font() {
  if (fontCss) return fontCss;
  const bytes = new Uint8Array(await (await fetch('fonts/DMSans-Bold.ttf')).arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  fontCss = `<style>@font-face{font-family:'DM Sans';font-weight:700;src:url(data:font/ttf;base64,${btoa(bin)}) format('truetype');}</style>`;
  return fontCss;
}

async function svgCanvas(svg, width, height) {
  // the font rides inside the SVG, so the text still sets correctly off-screen
  const whole = svg.replace('>', `>${await font()}`);
  const url = URL.createObjectURL(new Blob([whole], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('could not draw it')); img.src = url; });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(img, 0, 0, width, height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function drawCut(options, width, height) {
  const { hold, ...opts } = options;
  return svgCanvas(still(opts), width, height);
}

/** What the other two tabs draw. */
function bannerOptions(guide) {
  const graceColors = { dress: state.dress };
  if (state.markings) graceColors.markings = state.markings;
  const b = state.banner;
  return { name: b.name.trim() || 'grace fu', guide, gesture: b.gesture, side: b.side, big: b.big, graceColors, pattern: state.pattern, nameColor: state.titleColor || null, seed: 5 };
}
function endOptions() {
  const graceColors = { dress: state.dress };
  if (state.markings) graceColors.markings = state.markings;
  const off = Object.keys(state.show).filter((k) => !state.show[k]);
  const show = {};
  for (const k of off) show[k] = false;
  return {
    look: 'after',
    episode: state.end.text.trim().toLowerCase() || ' ',
    slots: true,
    slotLayout: state.end.layout,
    show,
    graceColors,
    pattern: state.pattern,
    titleColor: state.titleColor || null,
    screen: { name: state.name.trim().toLowerCase() || 'withgracefu', subscribed: true, picked: 1, taken: true },
    seed: 21,
    prefix: 'endscreen',
  };
}

// Clicking through the options starts a new drawing before the last one has
// finished. Only the newest may paint, or an older, slower one lands on top.
let flatToken = 0;
async function renderFlat() {
  const mine = ++flatToken;
  const drawnFor = mode;
  const bar = $('building');
  bar.classList.remove('hidden');
  $('building-text').textContent = 'drawing…';
  $('building-bar').style.setProperty('--p', '55%');
  try {
    if (mode === 'thumb') {
      drawThumbnail();
      if (mine === flatToken) bar.classList.add('hidden');
      return;
    }
    const svg = mode === 'banner' ? banner(bannerOptions(state.banner.guide)) : still(endOptions());
    const canvas = await svgCanvas(svg, PREVIEW.width, PREVIEW.height);
    if (mine !== flatToken || mode !== drawnFor) return;
    ctx.drawImage(canvas, 0, 0);
    $('cutlabel').textContent = '';
  } finally {
    if (mine === flatToken) bar.classList.add('hidden');
  }
}

// a cut only gets redrawn when the settings it shows have changed
let cache = new Map();
let cuts = []; // [{ hold, key }]
let building = false;
let buildAgain = false;

async function rebuild() {
  if (building) { buildAgain = true; return; }
  building = true;
  const bar = $('building');
  bar.classList.remove('hidden');
  try {
    const list = cutList();
    cuts = list.map((c) => ({ hold: c.hold, sfx: c.sfx, key: JSON.stringify(c) }));
    buildTimeline();
    const kept = new Map();
    for (let i = 0; i < list.length; i++) {
      const key = cuts[i].key;
      if (!kept.has(key)) {
        if (cache.has(key)) kept.set(key, cache.get(key));
        else {
          $('building-text').textContent = `drawing cut ${i + 1} of ${list.length}…`;
          $('building-bar').style.setProperty('--p', `${Math.round(((i + 1) / list.length) * 100)}%`);
          kept.set(key, await drawCut(list[i], 960, 540));
        }
      }
    }
    cache = kept;
    total = cuts.reduce((s, c) => s + c.hold, 0);
    $('status').textContent = `${cuts.length} cuts · ${total.toFixed(1)}s`;
    draw(Math.min(cut, cuts.length - 1));
  } finally {
    bar.classList.add('hidden');
    building = false;
    if (buildAgain) { buildAgain = false; rebuild(); }
  }
}

// ---------------------------------------------------------------- playback
const ctx = $('preview').getContext('2d');
ctx.imageSmoothingQuality = 'high';
const PREVIEW = { width: 1920, height: 1080 };

// Cuts are cached small so playback stays smooth, which means the picture on
// screen is a blown-up half-size drawing. The moment it settles on one cut we
// draw that cut again at full size, so a paused frame is as sharp as a
// download. `sharpToken` throws away a redraw that has been overtaken.
let sharpToken = 0;
let sharpTimer = null;
function sharpen(options) {
  clearTimeout(sharpTimer);
  const mine = ++sharpToken;
  sharpTimer = setTimeout(async () => {
    try {
      const canvas = await drawCut(options, PREVIEW.width, PREVIEW.height);
      if (mine === sharpToken && !playing && mode === 'intro') ctx.drawImage(canvas, 0, 0);
    } catch { /* the next redraw will do */ }
  }, 90);
}

// ---- the speaker: one audio context, shared with sound.js so that a sample
// decoded there can be played here without being copied between contexts
const audio = live;
let lastFired = -1;
let musicNode = null;
/** The chosen track in the shape the offline mix expects. */
function musicForMix() {
  const slice = currentSlice();
  return slice ? { buffer: slice, volume: gainFor(chosenId()), on: true } : null;
}

function startMusic(at) {
  stopMusic();
  if (!state.sound.on) return;
  // the slice is already cut to the intro's length and lined up with its
  // start, so a scrub to 3s plays the music from 3s and stays in step
  const slice = currentSlice();
  if (!slice || at >= slice.duration) return;
  const a = audio();
  musicNode = a.createBufferSource();
  musicNode.buffer = slice;
  const g = a.createGain();
  g.gain.value = gainFor(chosenId()) * state.sound.master;
  musicNode.connect(g);
  g.connect(a.destination);
  musicNode.start(0, at);
}
function stopMusic() {
  try { if (musicNode) musicNode.stop(); } catch {}
  musicNode = null;
}
let cut = 0;
let total = 0;
let playing = false;
let clock = 0;
let lastTick = 0;

function startOf(i) {
  let t = 0;
  for (let k = 0; k < i; k++) t += cuts[k].hold;
  return t;
}
function cutAt(t) {
  let acc = 0;
  for (let i = 0; i < cuts.length; i++) {
    acc += cuts[i].hold;
    if (t < acc) return i;
  }
  return cuts.length - 1;
}

function draw(i) {
  cut = Math.max(0, Math.min(i, cuts.length - 1));
  // sound no longer rides on the cuts; it runs off the clock in tick(), so a
  // cue can sit anywhere, including between two cuts
  const canvas = cache.get(cuts[cut]?.key);
  if (canvas && mode === 'intro') ctx.drawImage(canvas, 0, 0, PREVIEW.width, PREVIEW.height);
  if (!playing && mode === 'intro' && cuts[cut]) sharpen(JSON.parse(cuts[cut].key));
  else sharpToken++;
  $('clock').textContent = `${clock.toFixed(1)}s / ${total.toFixed(1)}s`;
  moveHead();
  $('cutlabel').textContent = `cut ${cut + 1} of ${cuts.length}`;
  [...$('timeline').children].forEach((seg, k) => {
    seg.className = 'seg' + (k < cut ? ' done' : k === cut ? ' now' : '');
  });
}

// Which cues have already gone off this run. Firing is done by looking at the
// stretch of time each frame covers rather than by asking "is it this cue's
// turn", because a frame can easily be longer than the gap between two taps of
// typing and a cue that falls inside one must not be skipped.
let fired = new Set();
function fireCuesBetween(from, to) {
  if (!state.sound.on || !hasSamples()) return;
  const a = live();
  for (const cue of state.cues) {
    if (cue.off || fired.has(cue.id) || cue.at <= from || cue.at > to) continue;
    fired.add(cue.id);
    // a cue a little way ahead is scheduled, not rushed out now
    playCue(a, a.destination, cue, a.currentTime + Math.max(0, cue.at - to) + 0.005, state.sound.master);
  }
}

function tick(now) {
  if (!playing) return;
  const was = clock;
  clock += (now - lastTick) / 1000;
  lastTick = now;
  if (clock >= total) {
    clock = total;
    playing = false;
    stopMusic();
    stopBed();
    $('play').textContent = 'replay';
  }
  fireCuesBetween(was, clock);
  draw(cutAt(clock));
  if (playing) requestAnimationFrame(tick);
}

function play() {
  if (building) return;
  if (playing) {
    playing = false;
    stopMusic();
    stopBed();
    $('play').textContent = 'play';
    return;
  }
  if (clock >= total - 0.01) clock = 0;
  lastFired = clock === 0 ? -1 : cutAt(clock);
  // anything already behind the playhead counts as spent
  fired = new Set(state.cues.filter((c) => c.at <= clock).map((c) => c.id));
  audio();
  startMusic(clock);
  // with none of your own files loaded, the committed mix stands in
  if (state.sound.on && !hasSamples()) startBed(clock, state.sound.master);
  playing = true;
  $('play').textContent = 'pause';
  lastTick = performance.now();
  requestAnimationFrame(tick);
}

function seekCut(i) {
  playing = false;
  stopMusic();
  stopBed();
  $('play').textContent = 'play';
  clock = startOf(Math.max(0, Math.min(i, cuts.length - 1)));
  draw(cutAt(clock));
}

function buildTimeline() {
  const line = $('timeline');
  line.innerHTML = '';
  cuts.forEach((c, i) => {
    const seg = document.createElement('div');
    seg.className = 'seg';
    seg.style.flexGrow = c.hold;
    seg.title = `cut ${i + 1} · ${c.hold.toFixed(2)}s`;
    seg.onclick = () => seekCut(i);
    line.appendChild(seg);
  });
}

document.querySelectorAll('#tabs .tab').forEach((tab) => {
  tab.onclick = () => {
    mode = tab.dataset.tab;
    document.body.dataset.mode = mode;
    document.querySelectorAll('#tabs .tab').forEach((t) => t.classList.toggle('on', t === tab));
    if (mode === 'intro') {
      if (introStale) { introStale = false; rebuild(); } else draw(cut);
    }
    else {
      playing = false;
      stopMusic();
      $('play').textContent = 'play';
      renderFlat();
    }
  };
});

$('play').onclick = play;
$('restart').onclick = () => { seekCut(0); play(); };
$('prev').onclick = () => seekCut(cutAt(clock) - 1);
$('next').onclick = () => seekCut(cutAt(clock) + 1);
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || mode !== 'intro') return;
  if (e.key === ' ') { e.preventDefault(); play(); }
  if (e.key === 'ArrowLeft') seekCut(cutAt(clock) - 1);
  if (e.key === 'ArrowRight') seekCut(cutAt(clock) + 1);
});

// ---------------------------------------------------------------- controls
let timer = null;
let introStale = false;
function changed() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (mode === 'intro') rebuild();
    else { introStale = true; renderFlat(); }
  }, 450);
}

$('episode').oninput = (e) => { state.episode = e.target.value; changed(); };
$('titlesize').oninput = (e) => { state.titleScale = parseFloat(e.target.value); changed(); };
$('titlelines').querySelectorAll('.choice').forEach((b) => {
  b.onclick = () => {
    $('titlelines').querySelectorAll('.choice').forEach((x) => x.classList.toggle('on', x === b));
    state.titleLines = parseInt(b.dataset.v, 10);
    changed();
  };
});
$('name').oninput = (e) => { state.name = e.target.value; changed(); };

function wireSwatches(id, apply) {
  const box = $(id);
  const pick = (value, el) => {
    box.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('on', s === el));
    apply(value);
    changed();
  };
  box.querySelectorAll('.swatch').forEach((s) => (s.onclick = () => pick(s.dataset.v, s)));
  const custom = box.querySelector('input[type=color]');
  if (!custom) return;
  // a little box for typing a colour code straight in
  const hex = document.createElement('input');
  hex.type = 'text';
  hex.className = 'hex';
  hex.placeholder = '#hex';
  hex.maxLength = 7;
  hex.spellcheck = false;
  box.appendChild(hex);
  custom.oninput = () => {
    hex.value = custom.value;
    pick(custom.value, custom);
  };
  hex.oninput = () => {
    let v = hex.value.trim();
    if (v && v[0] !== '#') v = '#' + v;
    if (/^#[0-9a-fA-F]{6}$/.test(v)) {
      custom.value = v.toLowerCase();
      pick(v.toLowerCase(), custom);
    }
  };
}
wireSwatches('titleColor', (v) => (state.titleColor = v));
wireSwatches('dress', (v) => (state.dress = v || '#1f2b4d'));
wireSwatches('pajama', (v) => (state.pajama = v));
wireSwatches('markings', (v) => (state.markings = v));

$('pattern').querySelectorAll('.choice').forEach((b) => {
  b.onclick = () => {
    $('pattern').querySelectorAll('.choice').forEach((x) => x.classList.toggle('on', x === b));
    state.pattern = b.dataset.v;
    changed();
  };
});

for (const [key, label] of Object.entries(PROP_NAMES)) {
  const wrap = document.createElement('label');
  const tick = document.createElement('input');
  tick.type = 'checkbox';
  tick.checked = true;
  tick.onchange = () => { state.show[key] = tick.checked; changed(); };
  wrap.append(tick, label);
  $('props').appendChild(wrap);
}

// ------------------------------------------------------------ sound panel
// One row per cue: when it happens, what it is, how loud, and a way to throw it
// away. The cue sheet is the thing being edited here, not the drawing, so
// nothing in this panel ever makes the intro redraw.

let pickedCue = null; // the cue being worked on

function soundNote(text) {
  $('soundnote').textContent = text || '';
}

function cueChanged({ save = true } = {}) {
  state.cues.sort((a, b) => a.at - b.at);
  if (save) saveCues(state.cues);
  buildCues();
  markCues();
}

function buildCues() {
  const list = $('cuelist');
  list.innerHTML = '';
  const names = Object.keys(SOUNDS);

  for (const cue of state.cues) {
    const row = document.createElement('div');
    row.className = 'cue' + (cue === pickedCue ? ' on' : '')
      + (cueIsReady(cue) ? '' : ' silent') + (cue.off ? ' off' : '');
    row.onclick = (e) => {
      if (e.target.closest('input, select, button')) return;
      pickedCue = cue === pickedCue ? null : cue;
      buildCues();
      markCues();
    };

    const keep = document.createElement('input');
    keep.type = 'checkbox';
    keep.checked = !cue.off;
    keep.title = 'play this one';
    keep.onchange = () => {
      cue.off = !keep.checked;
      saveCues(state.cues);
      // just this row and its pin: rebuilding the list would throw away your
      // scroll position every time you tried something
      row.classList.toggle('off', cue.off);
      const pin = $('cuestrip').children[[...state.cues].indexOf(cue) + 1];
      if (pin) pin.classList.toggle('off', cue.off);
      if (!cue.off) auditionCue(cue, state.sound.master);
    };

    const at = document.createElement('input');
    at.type = 'number';
    at.className = 'at';
    at.min = 0; at.max = SPAN; at.step = 0.01;
    at.value = cue.at.toFixed(2);
    at.title = 'when it happens, in seconds';
    at.onchange = () => {
      cue.at = Math.max(0, Math.min(Number(at.value) || 0, SPAN));
      cueChanged();
    };

    const what = document.createElement('select');
    what.className = 'what';
    for (const n of names) {
      const o = document.createElement('option');
      o.value = n;
      o.textContent = SOUNDS[n].label;
      o.selected = n === cue.sound;
      what.appendChild(o);
    }
    what.onchange = () => {
      cue.sound = what.value;
      cue.slice = 0;
      cueChanged();
      auditionCue(cue, state.sound.master);
    };

    const note = document.createElement('span');
    note.className = 'note';
    note.textContent = cue.note;

    const vol = document.createElement('input');
    vol.type = 'range';
    vol.min = 0; vol.max = 1; vol.step = 0.02;
    vol.value = cue.gain;
    vol.title = 'how loud';
    vol.oninput = () => { cue.gain = Number(vol.value); };
    vol.onchange = () => { saveCues(state.cues); auditionCue(cue, state.sound.master); };

    const hear = document.createElement('button');
    hear.className = 'mini';
    hear.textContent = '▸';
    hear.title = 'hear just this one';
    hear.onclick = () => {
      if (!auditionCue(cue, state.sound.master)) {
        soundNote(`nothing loaded for “${SOUNDS[cue.sound].label}” yet`);
      }
    };

    const kill = document.createElement('button');
    kill.className = 'mini';
    kill.textContent = '×';
    kill.title = 'take this sound out';
    kill.onclick = () => {
      state.cues = state.cues.filter((c) => c !== cue);
      if (pickedCue === cue) pickedCue = null;
      cueChanged();
    };

    row.append(keep, at, what, note, vol, hear, kill);
    list.appendChild(row);
  }

  const loaded = loadedSounds();
  const missing = [...new Set(state.cues.filter((c) => !c.off).map((c) => c.sound))]
    .filter((n) => !loaded.includes(n));
  $('soundcount').textContent = loaded.length
    ? `${loaded.length} sound${loaded.length === 1 ? '' : 's'} loaded`
    : 'no sounds loaded — the preview falls back to the mixed version';
  if (missing.length) {
    soundNote(`still nothing for: ${missing.map((n) => SOUNDS[n].label).join(', ')}`);
  } else if (loaded.length) {
    soundNote('');
  }
}

// ---------------------------------------------------------------- the strip
// The same seven and a half seconds as the cut timeline above it, with a pin
// for every sound. Seeing them spread out is the quickest way to notice that
// four things land on top of each other, or that a stretch has gone quiet.

const EDGE = 9; // room at each end so a pin at 0s is not half off the side

function placePin(pin, at) {
  pin.style.left = `calc((100% - ${EDGE * 2}px) * ${Math.max(0, Math.min(at / SPAN, 1))} + ${EDGE}px)`;
}

function markCues() {
  const strip = $('cuestrip');
  strip.innerHTML = '';

  const head = document.createElement('div');
  head.className = 'head';
  head.id = 'cuehead';
  strip.appendChild(head);

  for (const cue of state.cues) {
    const pin = document.createElement('div');
    pin.className = 'pin' + (cue === pickedCue ? ' on' : '')
      + (cueIsReady(cue) ? '' : ' silent') + (cue.off ? ' off' : '');
    pin.textContent = SOUNDS[cue.sound]?.mark || '??';
    pin.title = `${cue.at.toFixed(2)}s · ${SOUNDS[cue.sound]?.label} · ${cue.note}`;
    placePin(pin, cue.at);

    pin.onpointerdown = (e) => {
      e.preventDefault();
      const rect = strip.getBoundingClientRect();
      const span = Math.max(1, rect.width - EDGE * 2);
      const grabbedAt = cue.at;
      const from = e.clientX;
      let moved = false;
      pin.setPointerCapture(e.pointerId);
      pin.classList.add('dragging');
      pickedCue = cue;
      buildCues();
      [...strip.querySelectorAll('.pin')].forEach((p) => p.classList.remove('on'));
      pin.classList.add('on');

      pin.onpointermove = (ev) => {
        const shift = ((ev.clientX - from) / span) * SPAN;
        if (Math.abs(ev.clientX - from) > 2) moved = true;
        cue.at = Math.max(0, Math.min(grabbedAt + shift, SPAN));
        placePin(pin, cue.at);
        pin.title = `${cue.at.toFixed(2)}s · ${SOUNDS[cue.sound]?.label} · ${cue.note}`;
        // keep the row in step without rebuilding the list on every frame
        const row = [...$('cuelist').children].find((r) => r.classList.contains('on'));
        if (row) row.querySelector('.at').value = cue.at.toFixed(2);
      };

      pin.onpointerup = () => {
        pin.onpointermove = null;
        pin.onpointerup = null;
        pin.classList.remove('dragging');
        if (moved) {
          cueChanged();
          auditionCue(cue, state.sound.master);
        } else {
          markCues();
        }
      };
    };

    strip.appendChild(pin);
  }
  moveHead();
}

function moveHead() {
  const head = $('cuehead');
  if (!head) return;
  const frac = Math.max(0, Math.min(clock / SPAN, 1));
  head.style.left = `calc((100% - ${EDGE * 2}px) * ${frac} + ${EDGE}px)`;
}

async function takeSoundFiles(files) {
  if (!files || !files.length) return;
  soundNote('reading…');
  const { got, stuck } = await addSoundFiles([...files], soundNote);
  buildCues();
  markCues();
  if (got.length) {
    const made = got.map((g) => SOUNDS[g.name].label).join(', ');
    soundNote(`loaded ${made}${stuck.length ? ` · could not place ${stuck.join(', ')}` : ''}`);
  } else {
    soundNote(`could not tell what ${stuck.join(', ')} ${stuck.length === 1 ? 'is' : 'are'} — rename the file after the sound, like click.mp3`);
  }
}

$('soundfiles').onchange = (e) => takeSoundFiles(e.target.files);

{
  const drop = $('sounddrop');
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  drop.addEventListener('dragover', (e) => { stop(e); drop.classList.add('over'); });
  drop.addEventListener('dragleave', (e) => { stop(e); drop.classList.remove('over'); });
  drop.addEventListener('drop', (e) => {
    stop(e);
    drop.classList.remove('over');
    takeSoundFiles(e.dataTransfer.files);
  });
}

$('soundon').onchange = (e) => {
  state.sound.on = e.target.checked;
  if (!state.sound.on) stopBed();
};
$('soundmaster').oninput = (e) => (state.sound.master = Number(e.target.value));

$('cueadd').onclick = () => {
  const cue = newCue(Math.min(clock, SPAN));
  state.cues.push(cue);
  pickedCue = cue;
  cueChanged();
};

$('cuereset').onclick = () => {
  state.cues = defaultCues();
  pickedCue = null;
  cueChanged();
  soundNote('back to where the sounds started out');
};

$('cueplay').onclick = async () => {
  if (hasSamples()) {
    const a = audio();
    const base = a.currentTime + 0.06;
    for (const cue of state.cues) {
      if (!cue.off) playCue(a, a.destination, cue, base + cue.at, state.sound.master);
    }
    soundNote('playing the whole bed');
  } else if (await startBed(0, state.sound.master)) {
    soundNote('playing the mixed version — load your files to edit it');
  } else {
    soundNote('no sounds to play yet');
  }
};

restoreSounds().then(() => { buildCues(); markCues(); });
buildCues();
markCues();

// ----------------------------------------------------------- the music picker
// Five candidates, one of them on. The whole point is switching between them
// while watching, so picking is a click and never a reload.

function buildTracks() {
  const list = $('tracklist');
  list.innerHTML = '';
  for (const t of trackList()) {
    const row = document.createElement('button');
    row.className = 'track' + (t.on ? ' on' : '') + (t.loaded ? '' : ' missing');
    row.innerHTML = `<span class="who"></span><span class="why"></span>`;
    row.querySelector('.who').textContent = `${t.label} · ${Math.round(t.bpm)} bpm`;
    row.querySelector('.why').textContent = t.loaded ? t.note : 'not loaded yet';
    row.title = t.loaded ? `${t.by} — starts at ${Math.round(t.start)}s into the track` : `drop ${t.label} in to use it`;
    row.onclick = () => {
      if (!t.loaded) { musicNote(`drop ${t.label} in first`); return; }
      choose(t.on ? null : t.id);     // clicking the one that is on turns it off
      buildTracks();
      if (playing) { stopMusic(); startMusic(clock); }
    };
    list.appendChild(row);
  }
  const have = loadedIds().length;
  musicNote(have ? `${have} of ${trackList().length} loaded` : 'no music loaded — drop all five in at once');
}

function musicNote(text) { $('musicnote').textContent = text || ''; }

async function takeMusicFiles(files) {
  if (!files || !files.length) return;
  musicNote('reading…');
  const { got, stuck } = await addMusicFiles([...files], musicNote);
  buildTracks();
  if (got.length) {
    musicNote(`loaded ${got.map((t) => t.label).join(', ')}` + (stuck.length ? ` · could not place ${stuck.join(', ')}` : ''));
  } else {
    musicNote(`could not place ${stuck.join(', ')} — these are matched by the number in the filename`);
  }
}

$('musicfiles').onchange = (e) => takeMusicFiles(e.target.files);
{
  const drop = $('musicdrop');
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  drop.addEventListener('dragover', (e) => { stop(e); drop.classList.add('over'); });
  drop.addEventListener('dragleave', (e) => { stop(e); drop.classList.remove('over'); });
  drop.addEventListener('drop', (e) => { stop(e); drop.classList.remove('over'); takeMusicFiles(e.dataTransfer.files); });
}

$('musicvol').oninput = (e) => {
  setVolume(e.target.value);
  if (playing) { stopMusic(); startMusic(clock); }
};

restoreMusic().then(() => buildTracks());
buildTracks();


$('bannername').oninput = (e) => { state.banner.name = e.target.value; changed(); };
for (const [id, key] of [['bpose', 'gesture'], ['bside', 'side']]) {
  $(id).querySelectorAll('.choice').forEach((b) => {
    b.onclick = () => {
      $(id).querySelectorAll('.choice').forEach((x) => x.classList.toggle('on', x === b));
      state.banner[key] = b.dataset.v;
      renderFlat();
    };
  });
}
$('bbig').onchange = (e) => { state.banner.big = e.target.checked; renderFlat(); };
$('guide').onchange = (e) => { state.banner.guide = e.target.checked; renderFlat(); };
$('endtext').oninput = (e) => { state.end.text = e.target.value; changed(); };
$('endlayout').querySelectorAll('.choice').forEach((b) => {
  b.onclick = () => {
    $('endlayout').querySelectorAll('.choice').forEach((x) => x.classList.toggle('on', x === b));
    state.end.layout = b.dataset.v;
    changed();
  };
});

// ----------------------------------------------------------------- export
function save(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

$('png').onclick = async () => {
  const list = cutList();
  const canvas = await drawCut(list[cut], FRAME.width, FRAME.height);
  canvas.toBlob((b) => save(b, `intro-cut-${cut + 1}.png`), 'image/png');
};

async function exportMp4(scale) {
  if (!('VideoEncoder' in window) || typeof Mp4Muxer === 'undefined') {
    $('exporthint').textContent = 'this browser cannot make videos — chrome or edge can, or ask claude to render it into the repo.';
    return;
  }
  const buttons = [$('mp4-1080'), $('mp4-4k'), $('png')];
  buttons.forEach((b) => (b.disabled = true));
  const box = $('exporting');
  box.classList.remove('hidden');
  try {
    const W = FRAME.width * scale;
    const H = FRAME.height * scale;
    const fps = 25;
    const list = cutList();
    const seconds = list.reduce((s, c) => s + c.hold, 0);

    // the soundtrack first, so the muxer knows whether an audio track is coming
    const AAC = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 192_000 };
    let soundtrack = null;
    let aacOk = false;
    if ($('withsound').checked) {
      $('exporting-text').textContent = 'mixing the sound…';
      soundtrack = await renderMix(state.cues, { ...state.sound, on: true }, musicForMix(), seconds);
      if ('AudioEncoder' in window) aacOk = (await AudioEncoder.isConfigSupported(AAC)).supported;
    }

    const muxer = new Mp4Muxer.Muxer({
      target: new Mp4Muxer.ArrayBufferTarget(),
      video: { codec: 'avc', width: W, height: H },
      ...(soundtrack && aacOk ? { audio: { codec: 'aac', sampleRate: 48000, numberOfChannels: 2 } } : {}),
      fastStart: 'in-memory',
    });
    let bad = null;
    const encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (e) => (bad = e),
    });
    encoder.configure({
      codec: scale > 1 ? 'avc1.640034' : 'avc1.640028',
      width: W,
      height: H,
      bitrate: 10_000_000 * scale,
      framerate: fps,
    });
    let time = 0;
    let frame = 0;
    for (let i = 0; i < list.length; i++) {
      $('exporting-text').textContent = `drawing cut ${i + 1} of ${list.length} at ${H}p…`;
      $('exporting-bar').style.setProperty('--p', `${Math.round(((i + 1) / list.length) * 90)}%`);
      const canvas = await drawCut(list[i], W, H);
      time += list[i].hold;
      const until = Math.max(frame + 1, Math.round(time * fps));
      while (frame < until) {
        const vf = new VideoFrame(canvas, { timestamp: (frame * 1e6) / fps, duration: 1e6 / fps });
        encoder.encode(vf, { keyFrame: frame % 50 === 0 });
        vf.close();
        frame++;
      }
      // let the encoder drain so memory stays sane
      if (encoder.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 50));
      if (bad) throw bad;
    }
    await encoder.flush();

    if (soundtrack && aacOk) {
      $('exporting-text').textContent = 'laying the sound in…';
      $('exporting-bar').style.setProperty('--p', '94%');
      let soundBad = null;
      const aenc = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: (e) => (soundBad = e) });
      aenc.configure(AAC);
      const limit = Math.min(soundtrack.length, Math.ceil((seconds + 0.3) * 48000));
      const step = 9600;
      const planar = new Float32Array(step * 2);
      for (let off = 0; off < limit; off += step) {
        const n = Math.min(step, limit - off);
        for (let c = 0; c < 2; c++) planar.set(soundtrack.getChannelData(c).subarray(off, off + n), c * n);
        const data = new AudioData({
          format: 'f32-planar',
          sampleRate: 48000,
          numberOfFrames: n,
          numberOfChannels: 2,
          timestamp: Math.round((off / 48000) * 1e6),
          data: planar.subarray(0, n * 2),
        });
        aenc.encode(data);
        data.close();
      }
      await aenc.flush();
      if (soundBad) throw soundBad;
    }

    $('exporting-text').textContent = 'packing the file…';
    $('exporting-bar').style.setProperty('--p', '97%');
    muxer.finalize();
    save(new Blob([muxer.target.buffer], { type: 'video/mp4' }), scale > 1 ? 'grace-intro-4k.mp4' : 'grace-intro-1080p.mp4');
    if (soundtrack && !aacOk) {
      // this browser has no AAC packer: hand the soundtrack over separately
      save(toWav(soundtrack), 'grace-intro-sound.wav');
      $('exporting-text').textContent = 'this browser could not pack sound into the mp4, so the soundtrack came along as a wav — drop both into capcut together.';
    } else {
      $('exporting-text').textContent = 'done! check your downloads.';
    }
  } catch (err) {
    $('exporting-text').textContent = `that didn't work: ${err.message}`;
  } finally {
    buttons.forEach((b) => (b.disabled = false));
    setTimeout(() => box.classList.add('hidden'), 4000);
  }
}
$('banner-png').onclick = async () => {
  const canvas = await svgCanvas(banner(bannerOptions(false)), BANNER.width, BANNER.height);
  canvas.toBlob((b) => save(b, 'grace-banner.png'), 'image/png');
};
$('end-png').onclick = async () => {
  const canvas = await svgCanvas(still(endOptions()), FRAME.width, FRAME.height);
  canvas.toBlob((b) => save(b, 'grace-end-screen.png'), 'image/png');
};

$('mp4-1080').onclick = () => exportMp4(1);
$('mp4-4k').onclick = () => exportMp4(2);

// ------------------------------------------------------------------- start
rebuild().then(() => {
  window.__ready = true;
});


// ------------------------------------------------------------- the thumbnail
// Everything on a thumbnail is either a block of writing or a photograph, and
// both behave the same way: they sit in one list, front of the picture at the
// top, and whichever one is selected gets its own controls underneath. Nothing
// that belongs to one item is ever shown while a different item is selected,
// which is what stops the panel turning into a wall of sliders.
//
// Photos never leave the browser: nothing is uploaded and nothing is written
// into the repo.

const work = document.createElement('canvas');
work.width = THUMB.width;
work.height = THUMB.height;
const wctx = work.getContext('2d', { willReadFrequently: true });

// a second canvas with the writing left off, so contrast is measured against
// what is actually behind the words rather than against the words themselves
const under = document.createElement('canvas');
under.width = THUMB.width;
under.height = THUMB.height;
const uctx = under.getContext('2d', { willReadFrequently: true });

let laidOut = null;      // where everything ended up, from the last draw
let picked = null;       // the id of whatever is selected
let layerId = 0;

const T = () => state.thumb;
const blockById = (id) => T().blocks.find((b) => b.id === id);
const layerById = (id) => T().layers.find((l) => l.id === id);
const selected = () => blockById(picked) || layerById(picked) || null;

function busy(line) {
  const box = $('tbusy');
  if (box) box.textContent = line || '';
}

function drawThumbnail() {
  laidOut = drawThumb(wctx, T(), { guides: T().guides });
  ctx.clearRect(0, 0, PREVIEW.width, PREVIEW.height);
  ctx.drawImage(work, 0, 0, PREVIEW.width, PREVIEW.height);
  if (picked) markSelected();

  const phone = $('phone');
  if (phone) {
    const pctx = phone.getContext('2d');
    pctx.imageSmoothingQuality = 'high';
    pctx.clearRect(0, 0, phone.width, phone.height);
    pctx.drawImage(work, 0, 0, phone.width, phone.height);
  }
  report();
}

/** A thin box round whatever is being worked on. */
function markSelected() {
  const laid = laidOut.blocks.find((b) => b.id === picked);
  if (!laid) return;
  const k = PREVIEW.width / THUMB.width;
  ctx.save();
  ctx.strokeStyle = '#b5542f';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.strokeRect((laid.x - 8) * k, (laid.y - 8) * k, (laid.w + 16) * k, (laid.h + 16) * k);
  ctx.restore();
}

/** Measure the contrast behind every block, and say what youtube will cover. */
function report() {
  const box = $('readout');
  if (!box || !laidOut) return;
  drawThumb(uctx, { ...T(), blocks: [], grayscale: false }, { guides: false });

  const lines = [];
  let worst = null;
  for (const laid of laidOut.blocks) {
    if (laid.block.back) continue;        // a pill carries its own background
    const value = contrastBehind(uctx, laid, laid.block.color);
    if (value != null && (worst === null || value < worst.value)) worst = { value, laid };
  }
  if (worst) {
    const verdict = readContrast(worst.value);
    const which = laidOut.blocks.length > 1 ? ` (${worst.laid.block.text.slice(0, 18)})` : '';
    lines.push(`<div class="verdict ${verdict.level}">${verdict.note}${which}</div>`);
  }
  const boxes = {};
  for (const laid of laidOut.blocks) boxes[`"${laid.block.text.slice(0, 14)}"`] = laid;
  for (const warning of coveredWarnings(boxes, THUMB.width, THUMB.height)) {
    lines.push(`<div class="verdict warn">${warning}</div>`);
  }
  if (!T().layers.length) lines.push('<div class="verdict">add a picture to get started</div>');
  box.innerHTML = lines.join('');
}

// ---- the list of what is on it

function buildItems() {
  const box = $('titems');
  if (!box) return;
  box.innerHTML = '';
  const rows = [
    ...T().blocks.map((b) => ({ kind: b.back ? 'sticker' : 'text', thing: b })),
    ...T().layers.map((l) => ({ kind: 'picture', thing: l })),
  ];
  if (!rows.length) {
    box.innerHTML = '<p class="hint">nothing on it yet. add some text or a picture.</p>';
    return;
  }
  for (const { kind, thing } of rows) {
    const row = document.createElement('div');
    row.className = 'item' + (thing.id === picked ? ' on' : '');
    const mark = kind === 'picture' ? '▣' : kind === 'sticker' ? '◖' : 'T';
    row.innerHTML = `
      <span class="kind">${mark}</span>
      <span class="what"></span>
      <button class="pin lock" title="lock">${thing.locked ? '🔒' : '🔓'}</button>
      <button class="pin eye" title="hide">${thing.hidden ? '◌' : '◉'}</button>
      <button class="pin kill" title="remove">×</button>`;
    row.querySelector('.what').textContent = kind === 'picture' ? thing.name : thing.text || '(empty)';
    row.querySelector('.lock').classList.toggle('set', !!thing.locked);
    row.querySelector('.eye').classList.toggle('set', !thing.hidden);
    row.onclick = (e) => {
      if (e.target.closest('.pin')) return;
      select(thing.id);
    };
    row.querySelector('.lock').onclick = () => { remember(); thing.locked = !thing.locked; buildItems(); };
    row.querySelector('.eye').onclick = () => { remember(); thing.hidden = !thing.hidden; buildItems(); drawThumbnail(); };
    row.querySelector('.kill').onclick = () => {
      remember();
      const list = kind === 'picture' ? T().layers : T().blocks;
      list.splice(list.indexOf(thing), 1);
      if (picked === thing.id) picked = null;
      buildItems();
      buildSelected();
      drawThumbnail();
    };
    box.appendChild(row);
  }
}

function select(id) {
  picked = id;
  buildItems();
  buildSelected();
  drawThumbnail();
}

// ---- the controls for whatever is selected
// Built fresh each time so only the right ones are ever on screen.

/** A slider with a box beside it you can read and type into. */
function slider(label, { min, max, step, value, decimals = 2, onChange }) {
  const wrap = document.createElement('div');
  const name = document.createElement('label');
  name.textContent = label;
  const pair = document.createElement('div');
  pair.className = 'pair';
  const range = document.createElement('input');
  range.type = 'range';
  Object.assign(range, { min, max, step, value });
  const num = document.createElement('input');
  num.type = 'text';
  num.className = 'num';
  num.value = Number(value).toFixed(decimals);
  const push = (v, fromBox) => {
    const held = Math.min(max, Math.max(min, Number(v)));
    if (Number.isNaN(held)) return;
    range.value = held;
    if (!fromBox) num.value = held.toFixed(decimals);
    onChange(held);
  };
  range.oninput = (e) => push(e.target.value, false);
  num.onchange = (e) => push(e.target.value, false);
  num.oninput = (e) => { if (/^-?\d*\.?\d*$/.test(e.target.value) && e.target.value !== '') push(e.target.value, true); };
  pair.append(range, num);
  wrap.append(name, pair);
  return wrap;
}

const SWATCHES = ['#ffffff', '#fbf5e6', '#f6e29a', '#ffd23f', '#a9c6e8', '#1f2b4d', '#6a4630', '#2b2b31', '#c2697a'];

/** A row of palette colours, a picker, and the hex you can copy or type. */
function colourRow(label, value, onPick) {
  const wrap = document.createElement('div');
  const name = document.createElement('label');
  name.textContent = label;
  const wells = document.createElement('div');
  wells.className = 'wells';
  for (const colour of SWATCHES) {
    const dot = document.createElement('button');
    dot.className = 'swatch' + (colour.toLowerCase() === String(value).toLowerCase() ? ' on' : '');
    dot.style.background = colour;
    dot.title = colour;
    dot.onclick = () => onPick(colour);
    wells.appendChild(dot);
  }
  const well = document.createElement('input');
  well.type = 'color';
  well.value = /^#[0-9a-f]{6}$/i.test(value || '') ? value : '#ffffff';
  const hex = document.createElement('input');
  hex.type = 'text';
  hex.className = 'hex';
  hex.maxLength = 7;
  hex.value = well.value;
  well.oninput = (e) => { hex.value = e.target.value; onPick(e.target.value); };
  hex.oninput = (e) => {
    const typed = e.target.value.trim();
    if (/^#[0-9a-f]{6}$/i.test(typed)) { well.value = typed; onPick(typed); }
  };
  wells.append(well, hex);
  wrap.append(name, wells);
  return wrap;
}

/** Fill the selected-item panel with the right controls for what is selected. */
function buildSelected() {
  const box = $('tsel');
  const title = $('selname');
  if (!box || !title) return;
  box.innerHTML = '';
  const thing = selected();
  if (!thing) {
    title.textContent = 'nothing selected';
    box.innerHTML = '<p class="hint">pick something from the list, or click it on the picture.</p>';
    return;
  }
  const isBlock = !!blockById(picked);
  const touched = () => { buildItems(); drawThumbnail(); };

  if (isBlock) {
    const b = thing;
    title.textContent = b.back ? `sticker · ${b.text.slice(0, 18)}` : `text · ${b.text.slice(0, 18)}`;

    const words = document.createElement('label');
    words.textContent = 'the words';
    const field = document.createElement('input');
    field.type = 'text';
    field.spellcheck = false;
    field.value = b.text;
    field.oninput = (e) => { b.text = e.target.value; title.textContent = (b.back ? 'sticker · ' : 'text · ') + e.target.value.slice(0, 18); touched(); };
    field.onfocus = () => remember();
    box.append(words, field);

    box.append(slider('size', { min: 0.02, max: 0.4, step: 0.002, value: b.size, decimals: 3,
      onChange: (v) => { b.size = v; drawThumbnail(); } }));
    box.append(colourRow('colour of the letters', b.color, (c) => { remember(); b.color = c; buildSelected(); drawThumbnail(); }));

    const pill = document.createElement('label');
    pill.className = 'checkline';
    const pillBox = document.createElement('input');
    pillBox.type = 'checkbox';
    pillBox.checked = !!b.back;
    pillBox.onchange = (e) => {
      remember();
      b.back = e.target.checked ? '#fffdf6' : null;
      buildSelected();
      touched();
    };
    pill.append(pillBox, document.createTextNode(' fill something in behind it'));
    box.append(pill);
    if (b.back) {
      box.append(colourRow('what it is filled with', b.back, (c) => { remember(); b.back = c; buildSelected(); drawThumbnail(); }));
      const note = document.createElement('p');
      note.className = 'hint';
      note.textContent = `the letters go ${inkFor(b.back) === '#fffdf6' ? 'cream' : 'dark'} on this, so they always read.`;
      box.append(note);
    }

    box.append(slider('how thick the letters are', { min: 0, max: 0.1, step: 0.005, value: b.weight,
      onChange: (v) => { b.weight = v; drawThumbnail(); } }));
    box.append(slider('how much it leans', { min: -12, max: 12, step: 0.5, value: b.tilt, decimals: 1,
      onChange: (v) => { b.tilt = v; drawThumbnail(); } }));
    box.append(slider('how much it arches', { min: -60, max: 60, step: 1, value: b.arch, decimals: 0,
      onChange: (v) => { b.arch = v; drawThumbnail(); } }));

    const edgeLabel = document.createElement('label');
    edgeLabel.textContent = 'what holds it against the photo';
    const edges = document.createElement('div');
    edges.className = 'choices';
    for (const [key, name] of Object.entries(EDGES)) {
      const pickEdge = document.createElement('button');
      pickEdge.className = 'choice' + (b.edge === key ? ' on' : '');
      pickEdge.textContent = name;
      pickEdge.onclick = () => { remember(); b.edge = key; buildSelected(); drawThumbnail(); };
      edges.appendChild(pickEdge);
    }
    box.append(edgeLabel, edges);

    const acts = document.createElement('div');
    acts.className = 'row';
    const copy = document.createElement('button');
    copy.className = 'big ghost';
    copy.textContent = 'duplicate it';
    copy.onclick = () => {
      remember();
      const twin = { ...JSON.parse(JSON.stringify(b)), id: newBlock().id, at: [b.at[0] + 0.03, b.at[1] + 0.06] };
      T().blocks.splice(T().blocks.indexOf(b), 0, twin);
      select(twin.id);
    };
    acts.append(copy);
    box.append(acts);
    return;
  }

  // a photograph
  const layer = thing;
  title.textContent = `picture · ${layer.name}`;
  const cut = document.createElement('label');
  cut.className = 'checkline';
  const cutBox = document.createElement('input');
  cutBox.type = 'checkbox';
  cutBox.checked = !!layer.cut;
  cutBox.onchange = (e) => {
    if (e.target.checked) cutLayer(layer);
    else { remember(); layer.cut = false; touched(); }
  };
  cut.append(cutBox, document.createTextNode(' lift it off its background'));

  box.append(cut);

  // An edge only means anything once the picture has been lifted off its
  // background, and its thickness and colour only mean anything once an edge
  // has been chosen. Each one appears when it starts to matter, so the panel
  // holds three controls at most instead of all five all the time.
  if (layer.cut) {
    const style = layer.rim || 'none';
    const rimLabel = document.createElement('label');
    rimLabel.textContent = 'edge around it';
    const rims = document.createElement('div');
    rims.className = 'choices';
    for (const [key, name] of Object.entries(RIMS)) {
      const pick = document.createElement('button');
      pick.className = 'choice' + (style === key ? ' on' : '');
      pick.textContent = name;
      pick.onclick = () => { remember(); layer.rim = key; buildSelected(); drawThumbnail(); };
      rims.appendChild(pick);
    }
    box.append(rimLabel, rims);

    const SAYS = {
      pen: 'the studio pen, traced round you, swelling and tapering like every other line.',
      sticker: 'even all the way round. pops hardest, looks the least hand-drawn.',
      scissors: 'the same band, cut a little unevenly, so it sits with everything else here.',
    };
    if (SAYS[style]) {
      const say = document.createElement('p');
      say.className = 'hint';
      say.textContent = SAYS[style];
      box.append(say);
    }

    if (style !== 'none') {
      const look = rimLook(layer, style, PALETTES[T().palette] || PALETTES.punch);
      // shown as a plain number rather than its share of the frame, because
      // nobody wants to reason about 0.014
      box.append(slider('how thick', { min: 2, max: 35, step: 1, decimals: 0,
        value: Math.round(look.width * 1000),
        onChange: (v) => { layer.rimWidth = v / 1000; drawThumbnail(); } }));
      box.append(colourRow('its colour', look.colour, (c) => { layer.rimColor = c; drawThumbnail(); }));
    }
  }
  box.append(slider('size', { min: 0.3, max: 2.6, step: 0.02, value: layer.scale,
    onChange: (v) => { layer.scale = v; drawThumbnail(); } }));
  const tip = document.createElement('p');
  tip.className = 'hint';
  tip.textContent = 'drag it on the picture to move it, or scroll over the picture to resize.';
  box.append(tip);
}

// ---- adding things

async function addPhotos(files) {
  for (const file of files) {
    try {
      busy(`opening ${file.name}…`);
      const img = await readImage(file);
      const layer = {
        id: `L${++layerId}`,
        name: file.name,
        file,
        image: img,
        cutImage: null,
        contour: null,
        cut: false,
        rim: 'pen',
        hidden: false,
        locked: false,
        x: 0,
        y: 0,
        scale: 1,
        seed: 3 + layerId,
      };
      T().layers.unshift(layer);
      // anything lifted on a phone arrives already cut out, so the model is
      // never downloaded for a picture that does not need it
      if (await traceExisting(layer)) busy('that one was already cut out, so no model needed');
      else busy('');
      picked = layer.id;
    } catch (err) {
      busy(String(err.message || err));
      return;
    }
  }
  buildItems();
  buildSelected();
  drawThumbnail();
}

async function cutLayer(layer) {
  remember();
  if (layer.cutImage) {
    layer.cut = true;
    buildItems();
    drawThumbnail();
    return;
  }
  try {
    const canvas = await cutOut(layer.file, busy);
    layer.cutImage = canvas;
    busy('drawing round the edge…');
    layer.contour = traceAlpha(canvas, { step: Math.max(2, Math.round(canvas.width / 400)), minRun: 30 });
    layer.cut = true;
    busy('');
  } catch (err) {
    layer.cut = false;
    const why = String((err && err.message) || err).slice(0, 140);
    busy(`the cut-out failed: ${why}. you can also lift the subject on your phone (long-press yourself in the photo), save that png, and add it here instead.`);
  }
  buildItems();
  buildSelected();
  drawThumbnail();
}

/**
 * A picture lifted on a phone arrives already cut out. Spotting that saves the
 * whole model download, so every picture is checked as it comes in, whatever
 * its name or type.
 */
async function traceExisting(layer) {
  const canvas = toCanvas(layer.image);
  const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  let clear = 0;
  let looked = 0;
  for (let i = 3; i < data.length; i += 40) {
    looked++;
    if (data[i] < 20) clear++;
  }
  if (clear / looked < 0.08) return false;
  layer.cutImage = canvas;
  layer.contour = traceAlpha(canvas, { step: Math.max(2, Math.round(canvas.width / 400)), minRun: 30 });
  layer.cut = true;
  return true;
}

function addBlock(kind) {
  remember();
  const block = newBlock(kind);
  T().blocks.unshift(block);
  select(block.id);
}

if ($('taddtext')) $('taddtext').onclick = () => addBlock('text');
if ($('taddsticker')) $('taddsticker').onclick = () => addBlock('sticker');
if ($('taddpic')) $('taddpic').onclick = () => $('tphoto').click();
if ($('tphoto')) {
  $('tphoto').onchange = async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    remember();
    await addPhotos(files);
  };
}

// ---- the whole-thumbnail settings

const thumbChoice = (id, apply) => {
  const box = $(id);
  if (!box) return;
  box.querySelectorAll('.choice').forEach((b) => {
    b.onclick = () => {
      box.querySelectorAll('.choice').forEach((x) => x.classList.toggle('on', x === b));
      apply(b.dataset.v);
      drawThumbnail();
    };
  });
};
thumbChoice('tpalette', (v) => (T().palette = v));

const thumbCheck = (id, key) => {
  const box = $(id);
  if (box) box.onchange = (e) => { T()[key] = e.target.checked; drawThumbnail(); };
};
thumbCheck('tscrim', 'scrim');
thumbCheck('tgray', 'grayscale');
thumbCheck('tguides', 'guides');

/** Send the thumbnail out at 1280x720, guides never included. */
async function downloadThumb(format) {
  drawThumb(wctx, { ...T(), guides: false }, { guides: false });
  const out = toOutput(work);
  const { blob, type, quality, bytes } = await encode(out, { format });
  if (!blob) return;
  // name the file after the headline, which is the biggest piece of writing on
  // it, rather than whatever block happened to be added last
  const headline = [...T().blocks].filter((b) => b.text && !b.back).sort((a, b) => b.size - a.size)[0]
    || T().blocks.find((b) => b.text)
    || { text: 'thumbnail' };
  const name = headline.text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  save(blob, `${name || 'thumbnail'}.${type}`);
  const kb = Math.round(bytes / 1024);
  $('tsize').textContent = type === 'png'
    ? `1280×720 png · ${kb} kb`
    : `1280×720 jpg at ${Math.round(quality * 100)}% · ${kb} kb, under youtube's 2mb`;
  drawThumbnail();
}
if ($('tjpg')) $('tjpg').onclick = () => downloadThumb('jpeg');
if ($('tpng')) $('tpng').onclick = () => downloadThumb('png');

// ---- undo
// Every change that is worth taking back calls remember() just before it
// happens, which puts a copy of the writing and the photo placements on a
// stack. The photographs themselves are never copied, only where they sit.

const HISTORY = [];
const HISTORY_MAX = 30;

function snapshot() {
  return {
    blocks: JSON.parse(JSON.stringify(T().blocks)),
    places: T().layers.map((l) => ({ id: l.id, x: l.x, y: l.y, scale: l.scale, cut: l.cut, rim: l.rim, rimWidth: l.rimWidth, rimColor: l.rimColor, hidden: l.hidden, locked: l.locked })),
    picked,
  };
}

function remember() {
  HISTORY.push(snapshot());
  if (HISTORY.length > HISTORY_MAX) HISTORY.shift();
  const button = $('tundo');
  if (button) button.disabled = false;
}

function undo() {
  const was = HISTORY.pop();
  if (!was) return;
  T().blocks = was.blocks;
  for (const place of was.places) {
    const layer = layerById(place.id);
    if (layer) Object.assign(layer, place);
  }
  picked = was.picked;
  if ($('tundo')) $('tundo').disabled = !HISTORY.length;
  buildItems();
  buildSelected();
  drawThumbnail();
}

if ($('tundo')) {
  $('tundo').disabled = true;
  $('tundo').onclick = undo;
}

// ---- working on the picture itself

const SNAP = 0.008;        // how close counts as lined up, as a share of width
let dragging = null;
let guideLines = [];

function atCanvas(e) {
  const box = $('preview').getBoundingClientRect();
  return {
    x: ((e.clientX - box.left) / box.width) * THUMB.width,
    y: ((e.clientY - box.top) / box.height) * THUMB.height,
  };
}

function inside(box, p, pad = 0) {
  return box && p.x >= box.x - pad && p.x <= box.x + box.w + pad && p.y >= box.y - pad && p.y <= box.y + box.h + pad;
}

/** Whichever block is under the pointer, frontmost first, ignoring locked ones. */
function blockAt(p) {
  const pad = THUMB.height * 0.012;
  for (const laid of laidOut ? laidOut.blocks : []) {
    if (laid.block.locked) continue;
    if (inside(laid, p, pad)) return laid;
  }
  return null;
}

function startDrag(e) {
  if (mode !== 'thumb' || !laidOut) return;
  const p = atCanvas(e);
  const hit = blockAt(p);
  if (hit) {
    select(hit.id);
    remember();
    dragging = { block: blockById(hit.id), from: p, was: [...blockById(hit.id).at] };
  } else {
    const layer = layerById(picked) || T().layers.find((l) => !l.locked);
    if (!layer || layer.locked) return;
    if (layer.id !== picked) select(layer.id);
    remember();
    dragging = { layer, from: p, was: [layer.x, layer.y] };
  }
  $('preview').setPointerCapture(e.pointerId);
  e.preventDefault();
}

/** Line a dragged block up with the middle, the edges, and the other blocks. */
function snapTo(block, x, y) {
  const laid = laidOut.blocks.find((b) => b.id === block.id);
  if (!laid) return [x, y, []];
  const w = laid.w / THUMB.width;
  const h = laid.h / THUMB.height;
  const mine = { left: x, mid: x + w / 2, right: x + w, top: y, middle: y + h / 2, bottom: y + h };
  const acrossWanted = [0.5, 0.04, 1 - 0.04];
  const downWanted = [0.5, 0.05, 1 - 0.05];
  for (const other of laidOut.blocks) {
    if (other.id === block.id) continue;
    acrossWanted.push(other.x / THUMB.width, (other.x + other.w) / THUMB.width, (other.x + other.w / 2) / THUMB.width);
    downWanted.push(other.y / THUMB.height, (other.y + other.h) / THUMB.height, (other.y + other.h / 2) / THUMB.height);
  }
  const lines = [];
  let nx = x;
  let ny = y;
  for (const [key, offset] of [['left', 0], ['mid', w / 2], ['right', w]]) {
    for (const want of acrossWanted) {
      if (Math.abs(mine[key] - want) < SNAP) { nx = want - offset; lines.push({ vertical: true, at: want }); break; }
    }
  }
  for (const [key, offset] of [['top', 0], ['middle', h / 2], ['bottom', h]]) {
    for (const want of downWanted) {
      if (Math.abs(mine[key] - want) < SNAP * (THUMB.width / THUMB.height)) { ny = want - offset; lines.push({ vertical: false, at: want }); break; }
    }
  }
  return [nx, ny, lines];
}

function onDrag(e) {
  if (!dragging) return;
  const p = atCanvas(e);
  const dx = (p.x - dragging.from.x) / THUMB.width;
  const dy = (p.y - dragging.from.y) / THUMB.height;
  if (dragging.block) {
    const [nx, ny, lines] = snapTo(dragging.block, dragging.was[0] + dx, dragging.was[1] + dy);
    dragging.block.at = [nx, ny];
    guideLines = e.altKey ? [] : lines;
  } else if (dragging.layer) {
    dragging.layer.x = dragging.was[0] + dx;
    dragging.layer.y = dragging.was[1] + dy;
  }
  drawThumbnail();
  showGuides();
}

function endDrag() {
  dragging = null;
  guideLines = [];
  showGuides();
}

/** The thin orange lines that say why something just snapped. */
function showGuides() {
  const box = $('snaplines');
  if (!box) return;
  box.innerHTML = '';
  for (const line of guideLines) {
    const el = document.createElement('div');
    if (line.vertical) {
      el.style.left = `${line.at * 100}%`;
      el.style.top = '0';
      el.style.width = '1.5px';
      el.style.height = '100%';
    } else {
      el.style.top = `${line.at * 100}%`;
      el.style.left = '0';
      el.style.height = '1.5px';
      el.style.width = '100%';
    }
    box.appendChild(el);
  }
}

$('preview').addEventListener('pointerdown', startDrag);
$('preview').addEventListener('pointermove', onDrag);
$('preview').addEventListener('pointerup', endDrag);
$('preview').addEventListener('pointercancel', endDrag);
$('preview').addEventListener('wheel', (e) => {
  if (mode !== 'thumb') return;
  const layer = layerById(picked);
  if (!layer || layer.locked) return;
  e.preventDefault();
  layer.scale = Math.min(2.6, Math.max(0.3, layer.scale * (e.deltaY > 0 ? 0.96 : 1.04)));
  buildSelected();
  drawThumbnail();
}, { passive: false });

// ---- the keyboard

window.addEventListener('keydown', (e) => {
  if (mode !== 'thumb') return;
  const typing = /input|textarea/i.test((e.target.tagName || ''));
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undo();
    return;
  }
  if (typing) return;
  const thing = selected();
  if (!thing || thing.locked) return;
  const step = (e.shiftKey ? 10 : 1) / THUMB.width;
  const stepDown = (e.shiftKey ? 10 : 1) / THUMB.height;
  const moves = {
    ArrowLeft: [-step, 0], ArrowRight: [step, 0],
    ArrowUp: [0, -stepDown], ArrowDown: [0, stepDown],
  };
  if (moves[e.key]) {
    e.preventDefault();
    if (!dragging) remember();
    const [dx, dy] = moves[e.key];
    if (blockById(picked)) thing.at = [thing.at[0] + dx, thing.at[1] + dy];
    else { thing.x += dx; thing.y += dy; }
    drawThumbnail();
  }
  if (e.key === 'Backspace' || e.key === 'Delete') {
    e.preventDefault();
    remember();
    const list = blockById(picked) ? T().blocks : T().layers;
    list.splice(list.indexOf(thing), 1);
    picked = null;
    buildItems();
    buildSelected();
    drawThumbnail();
  }
});

// ---- saved thumbnails
// A thumbnail is saved with its photographs and with any cut-outs already made
// from them, so opening an old one is instant and never needs the model again.
// Duplicating one is how a series gets made: open last month's, swap the photo,
// change three words.

let openedThumb = null;

async function packThumb() {
  const asBlob = (canvas, type, q) => new Promise((done) => canvas.toBlob(done, type, q));
  const layers = [];
  for (const layer of T().layers) {
    layers.push({
      name: layer.name, x: layer.x, y: layer.y, scale: layer.scale,
      cut: layer.cut, rim: layer.rim, rimWidth: layer.rimWidth, rimColor: layer.rimColor, hidden: layer.hidden,
      locked: layer.locked, seed: layer.seed, file: layer.file || null,
      cutPng: layer.cutImage ? await asBlob(layer.cutImage, 'image/png') : null,
    });
  }
  drawThumb(wctx, { ...T(), guides: false }, { guides: false });
  const preview = await asBlob(toOutput(work, { width: 480, height: 270 }), 'image/jpeg', 0.8);
  const first = T().blocks.find((b) => b.text);
  return {
    id: `t${Date.now()}${Math.floor(Math.random() * 1000)}`,
    name: (first ? first.text : 'untitled').slice(0, 60),
    savedAt: Date.now(),
    preview,
    version: 2,
    words: {
      blocks: JSON.parse(JSON.stringify(T().blocks)),
      palette: T().palette, scrim: T().scrim,
    },
    layers,
  };
}

/**
 * Put a saved thumbnail back on screen.
 *
 * Older saves hold one title, an accent word and a list of stickers, from
 * before everything became a block. Those are turned into blocks here so
 * nothing saved earlier is lost.
 */
function asBlocks(words) {
  if (words.blocks) return JSON.parse(JSON.stringify(words.blocks));
  const out = [];
  const spot = { left: [0.06, 0.34], right: [0.62, 0.34], top: [0.3, 0.17], bottom: [0.3, 0.7] };
  const at = spot[words.layout] || spot.left;
  if (words.main) {
    const accent = (words.accent || '').trim();
    const main = accent && words.main.toLowerCase().includes(accent.toLowerCase())
      ? words.main.slice(0, words.main.toLowerCase().indexOf(accent.toLowerCase())).trim()
      : words.main;
    if (main) out.push(newBlock('text', { text: main, at: [...at], weight: words.weight ?? 0.05, edge: words.edge || 'none' }));
    if (accent) {
      out.push(newBlock('text', {
        text: accent, color: '#ffd23f', at: [at[0], at[1] + 0.16],
        weight: words.weight ?? 0.05, edge: words.edge || 'none',
      }));
    }
  }
  (words.stickers || []).forEach((sticker, i) => {
    if (!sticker.text) return;
    out.push(newBlock('sticker', {
      text: sticker.text, back: sticker.color || '#fffdf6',
      at: [at[0], 0.76 - i * 0.105], tilt: (words.tilt || 0) * (i % 2 ? 1 : -1),
    }));
  });
  return out;
}

async function unpackThumb(record, { fresh = false } = {}) {
  const t = T();
  t.blocks = asBlocks(record.words);
  t.palette = record.words.palette || 'punch';
  t.scrim = record.words.scrim !== false;
  t.layers = [];
  for (const saved of record.layers) {
    const layer = {
      id: `L${++layerId}`, name: saved.name, file: saved.file,
      image: saved.file ? await readImage(saved.file) : null,
      cutImage: null, contour: null,
      cut: saved.cut, rim: saved.rim || (saved.outline ? 'pen' : 'none'),
      rimWidth: saved.rimWidth, rimColor: saved.rimColor, hidden: saved.hidden,
      locked: !!saved.locked, x: saved.x, y: saved.y, scale: saved.scale, seed: saved.seed,
    };
    if (saved.cutPng) {
      const cut = await readImage(saved.cutPng);
      layer.cutImage = toCanvas(cut);
      layer.contour = traceAlpha(layer.cutImage, { step: Math.max(2, Math.round(layer.cutImage.width / 400)), minRun: 30 });
    }
    if (!layer.image && layer.cutImage) layer.image = await readImage(saved.cutPng);
    t.layers.push(layer);
  }
  openedThumb = fresh ? null : record.id;
  picked = null;
  HISTORY.length = 0;
  if ($('tundo')) $('tundo').disabled = true;
  syncWhole();
  buildItems();
  buildSelected();
  drawThumbnail();
}

/** Push the loaded whole-thumbnail values back into their controls. */
function syncWhole() {
  if ($('tscrim')) $('tscrim').checked = !!T().scrim;
  if ($('tpalette')) {
    $('tpalette').querySelectorAll('.choice').forEach((b) => b.classList.toggle('on', b.dataset.v === T().palette));
  }
}

async function buildVault() {
  const box = $('tvault');
  if (!box) return;
  let rows = [];
  try {
    rows = await vault.all();
  } catch (err) {
    box.innerHTML = `<p class="hint">couldn't open the saved thumbnails: ${String(err.message || err)}</p>`;
    return;
  }
  box.innerHTML = '';
  if (!rows.length) {
    box.innerHTML = '<p class="hint">nothing saved yet.</p>';
    return;
  }
  for (const row of rows) {
    const card = document.createElement('div');
    card.className = 'saved';
    card.innerHTML = `
      <img alt="">
      <div class="nm"></div>
      <div class="when"></div>
      <div class="acts">
        <button class="mini open">open</button>
        <button class="mini copy">copy</button>
        <button class="mini kill">×</button>
      </div>`;
    card.querySelector('.nm').textContent = row.name;
    card.querySelector('.when').textContent = new Date(row.savedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    if (row.preview) card.querySelector('img').src = URL.createObjectURL(row.preview);
    card.querySelector('.open').onclick = () => unpackThumb(row);
    card.querySelector('.copy').onclick = async () => {
      await unpackThumb(row, { fresh: true });
      busy('copied. swap the picture and change the words.');
    };
    card.querySelector('.kill').onclick = async () => {
      await vault.remove(row.id);
      if (openedThumb === row.id) openedThumb = null;
      buildVault();
    };
    box.appendChild(card);
  }
}

if ($('tsave')) {
  $('tsave').onclick = async () => {
    busy('saving…');
    try {
      const record = await packThumb();
      if (openedThumb) record.id = openedThumb;
      await vault.put(record);
      openedThumb = record.id;
      busy('saved');
      buildVault();
    } catch (err) {
      busy(`could not save: ${String(err.message || err)}`);
    }
  };
}

if ($('tnew')) {
  $('tnew').onclick = () => {
    remember();
    openedThumb = null;
    T().layers = [];
    T().blocks = [];
    picked = null;
    buildItems();
    buildSelected();
    drawThumbnail();
    busy('started fresh');
  };
}

// ---- how a brand new thumbnail starts out
T().blocks = [
  newBlock('text', { text: 'finals week', at: [0.06, 0.2], size: 0.16 }),
  newBlock('text', { text: 'at washu', at: [0.06, 0.4], size: 0.12, color: '#ffd23f' }),
  newBlock('sticker', { text: 'hour 11 :/', at: [0.06, 0.76] }),
];
buildItems();
buildSelected();
buildVault();
