// app.js
// The little editor: builds every cut of the intro from src/, shows it playing,
// and lets the text, colours and props be changed and the result downloaded.

import { still, FRAME } from '../src/still.js';
import { frames } from '../src/frames.js';
import { GROUPS, defaultSound, trigger, renderMix, toWav } from './sound.js';
import { banner, BANNER } from '../src/banner.js';
import { drawThumb, THUMB, LAYOUTS, PALETTES, contrastBehind, readContrast, coveredWarnings, toOutput, encode } from '../src/thumb.js';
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
  name: 'itsgracefu',
  titleColor: '',
  titleScale: 1,
  titleLines: 1,
  dress: '#1f2b4d',
  markings: '',
  pattern: 'dots',
  pajama: '',
  show: Object.fromEntries(Object.keys(PROP_NAMES).map((k) => [k, true])),
  sound: defaultSound(),
  banner: { name: 'grace fu', guide: true, gesture: 'boba', side: 'right', big: false },
  end: { text: 'thanks for watching', layout: 'subscribe' },
  thumb: {
    main: 'finals week at washu',
    accent: 'at washu',
    stickers: [{ id: 's1', text: 'hour 11 :/', color: '#fffdf6' }],
    weight: 0.05,
    leading: 1.04,
    edge: 'none',
    stickerEdge: false,
    tilt: 3,
    layout: 'left',
    palette: 'punch',
    scrim: true,
    grayscale: false,
    guides: true,
    layers: [],      // front of the picture first, as the list shows them
    nudge: {},       // how far the words have been dragged from the preset
  },
};
let mode = 'intro';
const music = { buffer: null, name: '', volume: 0.6, on: true };

/** Every cut of the intro, with the settings folded in. */
function cutList() {
  const cuts = frames({ episode: state.episode.trim().toLowerCase() || ' ', name: state.name.trim().toLowerCase() || 'itsgracefu' });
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
    screen: { name: state.name.trim().toLowerCase() || 'itsgracefu', subscribed: true, picked: 1, taken: true },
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

// ---- the speaker: one audio context, woken by the first press of play
let actx = null;
function audio() {
  if (!actx) actx = new AudioContext();
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
let lastFired = -1;
let musicNode = null;
function startMusic(at) {
  stopMusic();
  if (!state.sound.on || !music.on || !music.buffer || at >= music.buffer.duration) return;
  const a = audio();
  musicNode = a.createBufferSource();
  musicNode.buffer = music.buffer;
  const g = a.createGain();
  g.gain.value = music.volume * state.sound.master;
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
  if (playing && cut !== lastFired) {
    lastFired = cut;
    if (state.sound.on && cuts[cut]?.sfx) {
      const a = audio();
      for (const name of cuts[cut].sfx) trigger(a, a.destination, name, a.currentTime + 0.01, state.sound);
    }
  }
  const canvas = cache.get(cuts[cut]?.key);
  if (canvas && mode === 'intro') ctx.drawImage(canvas, 0, 0, PREVIEW.width, PREVIEW.height);
  if (!playing && mode === 'intro' && cuts[cut]) sharpen(JSON.parse(cuts[cut].key));
  else sharpToken++;
  $('clock').textContent = `${clock.toFixed(1)}s / ${total.toFixed(1)}s`;
  $('cutlabel').textContent = `cut ${cut + 1} of ${cuts.length}`;
  [...$('timeline').children].forEach((seg, k) => {
    seg.className = 'seg' + (k < cut ? ' done' : k === cut ? ' now' : '');
  });
}

function tick(now) {
  if (!playing) return;
  clock += (now - lastTick) / 1000;
  lastTick = now;
  if (clock >= total) {
    clock = total;
    playing = false;
    stopMusic();
    $('play').textContent = 'replay';
  }
  draw(cutAt(clock));
  if (playing) requestAnimationFrame(tick);
}

function play() {
  if (building) return;
  if (playing) {
    playing = false;
    stopMusic();
    $('play').textContent = 'play';
    return;
  }
  if (clock >= total - 0.01) clock = 0;
  lastFired = clock === 0 ? -1 : cutAt(clock);
  audio();
  startMusic(clock);
  playing = true;
  $('play').textContent = 'pause';
  lastTick = performance.now();
  requestAnimationFrame(tick);
}

function seekCut(i) {
  playing = false;
  stopMusic();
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
const DEMO = { drawing: 'scribble', pops: 'props', roller: 'boing', typing: 'key2', subscribe: 'chime', grab: 'pluck', reveal: 'sparkle' };
{
  const panel = $('soundpanel');
  const master = document.createElement('div');
  master.className = 'fxrow';
  master.innerHTML = `<input type="checkbox" checked title="sounds while playing"><span class="name">sounds while playing</span><input type="range" min="0" max="1" step="0.05" value="${state.sound.master}" title="master volume">`;
  master.children[0].onchange = (e) => (state.sound.on = e.target.checked);
  master.children[2].oninput = (e) => (state.sound.master = Number(e.target.value));
  panel.appendChild(master);

  for (const [key, group] of Object.entries(GROUPS)) {
    const fx = state.sound.fx[key];
    const row = document.createElement('div');
    row.className = 'fxrow';
    const tickbox = document.createElement('input');
    tickbox.type = 'checkbox';
    tickbox.checked = true;
    tickbox.onchange = () => (fx.on = tickbox.checked);
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = group.label;
    row.append(tickbox, name);
    if (group.variants) {
      const dots = document.createElement('span');
      dots.className = 'vdots';
      group.variants.forEach((label, v) => {
        const dot = document.createElement('button');
        dot.className = 'vdot' + (v === 0 ? ' on' : '');
        dot.title = label;
        dot.onclick = () => {
          fx.variant = v;
          dots.querySelectorAll('.vdot').forEach((d, k) => d.classList.toggle('on', k === v));
          hear(key);
        };
        dots.appendChild(dot);
      });
      row.appendChild(dots);
    }
    const vol = document.createElement('input');
    vol.type = 'range';
    vol.min = 0; vol.max = 1; vol.step = 0.05; vol.value = fx.volume;
    vol.title = 'volume';
    vol.oninput = () => (fx.volume = Number(vol.value));
    const demo = document.createElement('button');
    demo.className = 'mini';
    demo.textContent = '▸';
    demo.title = 'hear it';
    demo.onclick = () => hear(key);
    row.append(vol, demo);
    panel.appendChild(row);
  }
  function hear(key) {
    const a = audio();
    trigger(a, a.destination, DEMO[key], a.currentTime + 0.02, { ...state.sound, on: true, fx: { ...state.sound.fx, [key]: { ...state.sound.fx[key], on: true } } });
  }
}

$('soundstyle').querySelectorAll('.choice').forEach((b) => {
  b.onclick = () => {
    $('soundstyle').querySelectorAll('.choice').forEach((x) => x.classList.toggle('on', x === b));
    state.sound.style = b.dataset.v;
  };
});

$('musicfile').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    music.buffer = await audio().decodeAudioData(await file.arrayBuffer());
    music.name = file.name;
    music.on = true;
    $('musicname').textContent = file.name;
    $('musicrow').hidden = false;
  } catch {
    $('musicname').textContent = 'could not read that file';
    $('musicrow').hidden = false;
  }
};
$('musicvol').oninput = (e) => (music.volume = Number(e.target.value));
$('musicx').onclick = () => {
  music.buffer = null;
  $('musicrow').hidden = true;
  $('musicfile').value = '';
};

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
      soundtrack = await renderMix(list, { ...state.sound, on: true }, music, seconds);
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
// Everything here composes at 2560x1440 on an off-screen canvas, which is then
// shown in the preview, shrunk into the phone-sized one, and measured. The
// photos never leave the browser: nothing is uploaded and nothing is written
// into the repo.

const work = document.createElement('canvas');
work.width = THUMB.width;
work.height = THUMB.height;
const wctx = work.getContext('2d', { willReadFrequently: true });

// a second canvas with the words left off, so contrast is measured against
// what is actually behind them rather than against the words themselves
const under = document.createElement('canvas');
under.width = THUMB.width;
under.height = THUMB.height;
const uctx = under.getContext('2d', { willReadFrequently: true });

let lastLayout = null;

function thumbState(extra = {}) {
  return { ...state.thumb, ...extra };
}

function drawThumbnail() {
  const t = state.thumb;
  lastLayout = drawThumb(wctx, thumbState(), { guides: t.guides });
  ctx.clearRect(0, 0, PREVIEW.width, PREVIEW.height);
  ctx.drawImage(work, 0, 0, PREVIEW.width, PREVIEW.height);

  const phone = $('phone');
  const pctx = phone.getContext('2d');
  pctx.imageSmoothingQuality = 'high';
  pctx.clearRect(0, 0, phone.width, phone.height);
  pctx.drawImage(work, 0, 0, phone.width, phone.height);

  report();
}

/** Measure the contrast behind the words, and say what youtube will cover. */
function report() {
  const box = $('readout');
  if (!box || !lastLayout) return;
  const t = state.thumb;
  const colours = PALETTES[t.palette] || PALETTES.punch;
  drawThumb(uctx, thumbState({ main: '', stickers: [], grayscale: false }), { guides: false });

  const lines = [];
  const value = contrastBehind(uctx, lastLayout.main.box, colours.text);
  const verdict = readContrast(value);
  lines.push(`<div class="verdict ${verdict.level}">${verdict.note}</div>`);

  const boxes = { words: lastLayout.main.box };
  lastLayout.stickers.forEach((sticker, i) => { boxes[`sticker ${i + 1}`] = sticker; });
  const covered = coveredWarnings(boxes, THUMB.width, THUMB.height);
  for (const warning of covered) lines.push(`<div class="verdict warn">${warning}</div>`);
  if (!t.layers.length) lines.push('<div class="verdict">add a picture to get started</div>');
  box.innerHTML = lines.join('');
}

// ---- the pictures

let layerId = 0;

function busy(line) {
  const box = $('tbusy');
  if (box) box.textContent = line || '';
}

/** Add photos as layers, newest at the front. */
async function addPhotos(files) {
  for (const file of files) {
    try {
      busy(`opening ${file.name}…`);
      const img = await readImage(file);
      state.thumb.layers.unshift({
        id: `L${++layerId}`,
        name: file.name,
        file,
        image: img,
        cutImage: null,
        contour: null,
        cut: false,
        outline: true,
        hidden: false,
        x: 0,
        y: 0,
        scale: 1,
        seed: 3 + layerId,
      });
    } catch (err) {
      busy(String(err.message || err));
      return;
    }
  }
  busy('');
  // the first picture added is usually the background, so it starts behind
  if (state.thumb.layers.length === 1) state.thumb.layers[0].cut = false;
  buildLayers();
  drawThumbnail();
}

/** Lift the background off one layer, keeping the photo at full resolution. */
async function cutLayer(layer) {
  if (layer.cutImage) {
    layer.cut = true;
    buildLayers();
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
    // say what actually went wrong, rather than blaming the network for
    // everything and hiding the real reason
    layer.cut = false;
    const why = String((err && err.message) || err).slice(0, 140);
    busy(`the cut-out failed: ${why}. you can also lift the subject on your phone (long-press yourself in the photo), save that png, and add it here instead.`);
  }
  buildLayers();
  drawThumbnail();
}

/**
 * A picture lifted on a phone arrives already cut out. Spotting that saves the
 * whole model download, so every picture gets checked for transparency as it
 * comes in, whatever its name or type.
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
  // a stray soft edge is not a cut-out; a real one is mostly empty around you
  if (clear / looked < 0.08) return false;
  layer.cutImage = canvas;
  layer.contour = traceAlpha(canvas, { step: Math.max(2, Math.round(canvas.width / 400)), minRun: 30 });
  layer.cut = true;
  return true;
}

function buildLayers() {
  const box = $('tlayers');
  if (!box) return;
  box.innerHTML = '';
  state.thumb.layers.forEach((layer, i) => {
    const row = document.createElement('div');
    row.className = 'layer';
    row.innerHTML = `
      <div class="top">
        <canvas class="thumb" width="42" height="26"></canvas>
        <span class="nm"></span>
        <button class="mini up" title="bring forward">↑</button>
        <button class="mini down" title="send back">↓</button>
        <button class="mini kill" title="remove">×</button>
      </div>
      <div class="bits">
        <label><input type="checkbox" class="cut"> cut out</label>
        <label><input type="checkbox" class="line"> drawn edge</label>
        <label><input type="checkbox" class="hide"> hide</label>
      </div>
      <input type="range" class="zoom" min="0.3" max="2.6" step="0.02" title="size">`;
    row.querySelector('.nm').textContent = layer.name;
    const chip = row.querySelector('.thumb');
    const cctx = chip.getContext('2d');
    const src = layer.cut && layer.cutImage ? layer.cutImage : layer.image;
    cctx.drawImage(src, 0, 0, 42, 26);
    row.querySelector('.cut').checked = !!layer.cut;
    row.querySelector('.line').checked = !!layer.outline;
    row.querySelector('.hide').checked = !!layer.hidden;
    row.querySelector('.zoom').value = layer.scale;

    row.querySelector('.cut').onchange = (e) => {
      if (e.target.checked) cutLayer(layer);
      else { layer.cut = false; buildLayers(); drawThumbnail(); }
    };
    row.querySelector('.line').onchange = (e) => { layer.outline = e.target.checked; drawThumbnail(); };
    row.querySelector('.hide').onchange = (e) => { layer.hidden = e.target.checked; drawThumbnail(); };
    row.querySelector('.zoom').oninput = (e) => { layer.scale = parseFloat(e.target.value); drawThumbnail(); };
    row.querySelector('.up').onclick = () => move(i, -1);
    row.querySelector('.down').onclick = () => move(i, 1);
    row.querySelector('.kill').onclick = () => {
      state.thumb.layers.splice(i, 1);
      buildLayers();
      drawThumbnail();
    };
    row.onclick = (e) => {
      if (e.target.closest('button') || e.target.closest('input')) return;
      picked = layer.id;
      buildLayers();
    };
    if (layer.id === picked) row.classList.add('on');
    box.appendChild(row);
  });
}

let picked = null;

function move(i, by) {
  const list = state.thumb.layers;
  const to = i + by;
  if (to < 0 || to >= list.length) return;
  [list[i], list[to]] = [list[to], list[i]];
  buildLayers();
  drawThumbnail();
}

// ---- dragging on the picture itself
// The words move freely, but the font, sizes and colours do not, so the set
// still looks like one channel however the text is placed. Dragging anywhere
// else pans whichever picture is selected.

let dragging = null;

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

function startDrag(e) {
  if (mode !== 'thumb' || !lastLayout) return;
  const p = atCanvas(e);
  const pad = THUMB.height * 0.02;
  let what = null;
  for (const sticker of lastLayout.stickers) {
    if (inside(sticker, p, pad)) { what = `sticker:${sticker.id}`; break; }
  }
  if (!what && inside(lastLayout.main.box, p, pad)) what = 'main';
  const layer = state.thumb.layers.find((l) => l.id === picked) || state.thumb.layers[0];
  if (!what && !layer) return;
  dragging = { what, layer, from: p, was: what ? [...(state.thumb.nudge[what] || [0, 0])] : [layer.x, layer.y] };
  $('preview').setPointerCapture(e.pointerId);
  e.preventDefault();
}

function onDrag(e) {
  if (!dragging) return;
  const p = atCanvas(e);
  const dx = (p.x - dragging.from.x) / THUMB.width;
  const dy = (p.y - dragging.from.y) / THUMB.height;
  if (dragging.what) {
    // snap to the middle and to the preset, so things stay lined up
    const snap = (v, to) => (Math.abs(v - to) < 0.012 ? to : v);
    let nx = snap(dragging.was[0] + dx, 0);
    let ny = snap(dragging.was[1] + dy, 0);
    // and keep the words on the picture: dragged off the edge they are simply
    // gone from the thumbnail, with nothing on screen to say so
    const box = dragging.what.startsWith('sticker:')
      ? lastLayout.stickers.find((s) => `sticker:${s.id}` === dragging.what)
      : lastLayout.main.box;
    if (box) {
      const edge = 0.015;
      const was = state.thumb.nudge[dragging.what] || [0, 0];
      const left = (box.x / THUMB.width) - was[0];
      const top = (box.y / THUMB.height) - was[1];
      const w = box.w / THUMB.width;
      const h = box.h / THUMB.height;
      nx = Math.min(Math.max(nx, edge - left), 1 - edge - w - left);
      ny = Math.min(Math.max(ny, edge - top), 1 - edge - h - top);
    }
    state.thumb.nudge[dragging.what] = [nx, ny];
  } else if (dragging.layer) {
    dragging.layer.x = dragging.was[0] + dx;
    dragging.layer.y = dragging.was[1] + dy;
  }
  drawThumbnail();
}

function endDrag() {
  dragging = null;
}

$('preview').addEventListener('pointerdown', startDrag);
$('preview').addEventListener('pointermove', onDrag);
$('preview').addEventListener('pointerup', endDrag);
$('preview').addEventListener('pointercancel', endDrag);
$('preview').addEventListener('wheel', (e) => {
  if (mode !== 'thumb') return;
  const layer = state.thumb.layers.find((l) => l.id === picked) || state.thumb.layers[0];
  if (!layer) return;
  e.preventDefault();
  layer.scale = Math.min(2.6, Math.max(0.3, layer.scale * (e.deltaY > 0 ? 0.96 : 1.04)));
  buildLayers();
  drawThumbnail();
}, { passive: false });

// ---- the thumbnail's own controls

const thumbText = (id, key) => {
  const box = $(id);
  if (box) box.oninput = (e) => { state.thumb[key] = e.target.value; drawThumbnail(); };
};
thumbText('tmain', 'main');
thumbText('taccent', 'accent');
if ($('tweight')) {
  $('tweight').oninput = (e) => { state.thumb.weight = parseFloat(e.target.value); drawThumbnail(); };
}
if ($('tleading')) {
  $('tleading').oninput = (e) => { state.thumb.leading = parseFloat(e.target.value); drawThumbnail(); };
}
if ($('ttilt')) {
  $('ttilt').oninput = (e) => { state.thumb.tilt = parseFloat(e.target.value); drawThumbnail(); };
}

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
thumbChoice('tlayout', (v) => (state.thumb.layout = v));
thumbChoice('tedge', (v) => (state.thumb.edge = v));
thumbChoice('tpalette', (v) => (state.thumb.palette = v));

const thumbCheck = (id, key) => {
  const box = $(id);
  if (box) box.onchange = (e) => { state.thumb[key] = e.target.checked; drawThumbnail(); };
};
thumbCheck('tscrim', 'scrim');
thumbCheck('tgray', 'grayscale');
thumbCheck('tguides', 'guides');
thumbCheck('tstickeredge', 'stickerEdge');

if ($('tphoto')) {
  $('tphoto').onchange = async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    await addPhotos(files);
    // anything that arrived already cut out is spotted here, so the model is
    // never downloaded for a picture that does not need it
    let found = 0;
    for (const layer of state.thumb.layers) {
      if (!layer.cut && !layer.cutImage && (await traceExisting(layer))) found++;
    }
    if (found) {
      busy(`${found === 1 ? 'that picture was' : 'those pictures were'} already cut out, so no model needed`);
      buildLayers();
      drawThumbnail();
    }
  };
}

/** Send the thumbnail out at 1280x720, guides never included. */
async function downloadThumb(format) {
  const t = state.thumb;
  drawThumb(wctx, thumbState({ guides: false }), { guides: false });
  const out = toOutput(work);
  const { blob, type, quality, bytes } = await encode(out, { format });
  if (!blob) return;
  const name = (t.main || 'thumbnail').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  save(blob, `${name || 'thumbnail'}.${type}`);
  const kb = Math.round(bytes / 1024);
  $('tsize').textContent =
    type === 'png'
      ? `1280×720 png · ${kb} kb`
      : `1280×720 jpg at ${Math.round(quality * 100)}% · ${kb} kb, under youtube's 2mb`;
  drawThumbnail();
}

if ($('tjpg')) $('tjpg').onclick = () => downloadThumb('jpeg');
if ($('tpng')) $('tpng').onclick = () => downloadThumb('png');

// ---- the stickers
// The thumbnails worth copying carry two or three of these, scattered about
// rather than stacked in a column, so each one keeps its own position.

let stickerId = 1;

function buildStickers() {
  const box = $('tstickers');
  if (!box) return;
  box.innerHTML = '';
  state.thumb.stickers.forEach((sticker, i) => {
    const row = document.createElement('div');
    row.className = 'stick';
    row.innerHTML = `
      <input type="text" spellcheck="false">
      <input type="color" title="the sticker's colour">
      <input class="hex" type="text" spellcheck="false" maxlength="7" placeholder="#rrggbb" title="or type a hex code">
      <button class="mini kill" title="remove">×</button>`;
    const field = row.querySelector('input[type="text"]');
    const well = row.querySelector('input[type="color"]');
    const hex = row.querySelector('.hex');
    field.value = sticker.text;
    field.oninput = (e) => { sticker.text = e.target.value; drawThumbnail(); };
    well.value = sticker.color || '#fffdf6';
    hex.value = well.value;
    well.oninput = (e) => {
      sticker.color = e.target.value;
      hex.value = e.target.value;
      drawThumbnail();
    };
    hex.oninput = (e) => {
      const typed = e.target.value.trim();
      if (/^#[0-9a-f]{6}$/i.test(typed)) {
        sticker.color = typed;
        well.value = typed;
        drawThumbnail();
      }
    };
    row.querySelector('.kill').onclick = () => {
      delete state.thumb.nudge[`sticker:${sticker.id}`];
      state.thumb.stickers.splice(i, 1);
      buildStickers();
      drawThumbnail();
    };
    box.appendChild(row);
  });
}

if ($('taddchip')) {
  $('taddchip').onclick = () => {
    state.thumb.stickers.push({ id: `s${++stickerId}`, text: 'new sticker' });
    buildStickers();
    drawThumbnail();
  };
}
buildStickers();

// ---- saved thumbnails
// A thumbnail is saved with its photographs and with any cut-outs already made
// from them, so opening an old one is instant and never needs the model again.
// Duplicating one is how a series gets made: open last month's, swap the photo,
// change three words.

/** Turn the live state into something that can be written to the shelf. */
async function packThumb() {
  const t = state.thumb;
  const asBlob = (canvas, type, q) => new Promise((done) => canvas.toBlob(done, type, q));
  const layers = [];
  for (const layer of t.layers) {
    layers.push({
      name: layer.name,
      x: layer.x,
      y: layer.y,
      scale: layer.scale,
      cut: layer.cut,
      outline: layer.outline,
      hidden: layer.hidden,
      seed: layer.seed,
      file: layer.file || null,
      // keep the cut-out itself, so it never has to be worked out twice
      cutPng: layer.cutImage ? await asBlob(layer.cutImage, 'image/png') : null,
    });
  }
  drawThumb(wctx, thumbState({ guides: false }), { guides: false });
  const preview = await asBlob(toOutput(work, { width: 480, height: 270 }), 'image/jpeg', 0.8);
  return {
    id: `t${Date.now()}${Math.floor(Math.random() * 1000)}`,
    name: (t.main || 'untitled').slice(0, 60),
    savedAt: Date.now(),
    preview,
    words: {
      main: t.main, accent: t.accent, stickers: t.stickers,
      layout: t.layout, palette: t.palette, scrim: t.scrim, edge: t.edge,
      weight: t.weight, leading: t.leading, tilt: t.tilt,
      stickerEdge: t.stickerEdge, nudge: t.nudge,
    },
    layers,
  };
}

/** Put a saved thumbnail back on screen. */
async function unpackThumb(record, { fresh = false } = {}) {
  const t = state.thumb;
  Object.assign(t, JSON.parse(JSON.stringify(record.words)));
  t.layers = [];
  for (const saved of record.layers) {
    const layer = {
      id: `L${++layerId}`,
      name: saved.name,
      file: saved.file,
      image: saved.file ? await readImage(saved.file) : null,
      cutImage: null,
      contour: null,
      cut: saved.cut,
      outline: saved.outline,
      hidden: saved.hidden,
      x: saved.x,
      y: saved.y,
      scale: saved.scale,
      seed: saved.seed,
    };
    if (saved.cutPng) {
      const cut = await readImage(saved.cutPng);
      layer.cutImage = toCanvas(cut);
      layer.contour = traceAlpha(layer.cutImage, {
        step: Math.max(2, Math.round(layer.cutImage.width / 400)),
        minRun: 30,
      });
    }
    if (!layer.image && layer.cutImage) layer.image = await readImage(saved.cutPng);
    t.layers.push(layer);
  }
  openedThumb = fresh ? null : record.id;
  syncThumbControls();
  buildLayers();
  buildStickers();
  drawThumbnail();
}

let openedThumb = null;

/** Push the loaded values back into the panel's controls. */
function syncThumbControls() {
  const t = state.thumb;
  const set = (id, value) => { if ($(id)) $(id).value = value; };
  set('tmain', t.main);
  set('taccent', t.accent);
  set('tweight', t.weight);
  set('tleading', t.leading);
  set('ttilt', t.tilt);
  if ($('tscrim')) $('tscrim').checked = !!t.scrim;
  if ($('tstickeredge')) $('tstickeredge').checked = !!t.stickerEdge;
  for (const [box, value] of [['tlayout', t.layout], ['tpalette', t.palette], ['tedge', t.edge]]) {
    if (!$(box)) continue;
    $(box).querySelectorAll('.choice').forEach((b) => b.classList.toggle('on', b.dataset.v === value));
  }
}

/** Draw the shelf of everything saved so far. */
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
    const when = new Date(row.savedAt);
    card.querySelector('.when').textContent = when.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    if (row.preview) card.querySelector('img').src = URL.createObjectURL(row.preview);
    card.querySelector('.open').onclick = () => unpackThumb(row);
    card.querySelector('.copy').onclick = async () => {
      await unpackThumb(row, { fresh: true });
      state.thumb.main = `${row.words.main}`;
      syncThumbControls();
      drawThumbnail();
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
      // saving again over one that is open replaces it instead of piling up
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
    openedThumb = null;
    state.thumb.layers = [];
    state.thumb.nudge = {};
    state.thumb.stickers = [{ id: 's1', text: '', color: '#fffdf6' }];
    buildLayers();
    buildStickers();
    drawThumbnail();
    busy('started fresh');
  };
}

buildVault();
