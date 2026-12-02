// sound.js
// Every effect is synthesised from scratch — tiny waveforms with the right
// attack and fall, the way the drawings are paths. Nothing is recorded or
// downloaded, so nothing here can ever get a copyright claim.

/** The panel's groups: which effects they own, their variants, their starting volume. */
export const GROUPS = {
  drawing: { label: 'pencil & colour', fx: ['scribble', 'wash'], volume: 0.5 },
  pops: { label: 'things popping in', fx: ['props'], volume: 0.9, variants: ['round', 'bubbly', 'woody'] },
  roller: { label: 'the roller', fx: ['pull', 'pull2', 'boing', 'settle'], volume: 0.8 },
  typing: { label: 'typing', fx: ['key2'], volume: 0.7 },
  subscribe: { label: 'the subscribe click', fx: ['click', 'chime'], volume: 0.9, variants: ['ding', 'two notes', 'twinkle'] },
  grab: { label: 'taking the dress', fx: ['tick', 'pluck', 'tok'], volume: 0.8 },
  reveal: { label: 'the reveal', fx: ['sparkle'], volume: 0.8 },
};

export function defaultSound() {
  const fx = {};
  for (const [key, g] of Object.entries(GROUPS)) fx[key] = { on: true, volume: g.volume, variant: 0 };
  return { on: true, master: 0.8, fx };
}

const groupOf = {};
for (const [key, g] of Object.entries(GROUPS)) for (const f of g.fx) groupOf[f] = key;

// ------------------------------------------------------------------ helpers
const noises = new WeakMap();
function noise(ctx) {
  if (!noises.has(ctx)) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noises.set(ctx, buffer);
  }
  return noises.get(ctx);
}

function envelope(ctx, out, t, attack, fall, peak) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0001), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + fall);
  g.connect(out);
  return g;
}

function tone(ctx, out, { t, type = 'sine', from, to, bend = 0.08, attack = 0.004, fall = 0.2, peak = 0.3, pan = 0 }) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to && to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + bend);
  let sink = envelope(ctx, out, t, attack, fall, peak);
  if (pan && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    p.connect(sink);
    sink = p;
  }
  osc.connect(sink);
  osc.start(t);
  osc.stop(t + attack + fall + 0.05);
}

function hiss(ctx, out, { t, freq = 2000, q = 1, sweep = 0, attack = 0.01, fall = 0.15, peak = 0.2 }) {
  const src = ctx.createBufferSource();
  src.buffer = noise(ctx);
  src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(freq, t);
  if (sweep) bp.frequency.exponentialRampToValueAtTime(Math.max(60, freq + sweep), t + attack + fall);
  bp.Q.value = q;
  src.connect(bp);
  bp.connect(envelope(ctx, out, t, attack, fall, peak));
  src.start(t);
  src.stop(t + attack + fall + 0.05);
}

// ------------------------------------------------------------------ effects
const EFFECTS = {
  scribble(ctx, out, t) {
    for (let i = 0; i < 7; i++) {
      hiss(ctx, out, { t: t + i * 0.038 + Math.random() * 0.012, freq: 1900 + Math.random() * 1600, q: 2.5, attack: 0.004, fall: 0.028, peak: 0.12 });
    }
  },
  wash(ctx, out, t) {
    hiss(ctx, out, { t, freq: 1300, sweep: -850, q: 0.8, attack: 0.02, fall: 0.24, peak: 0.16 });
  },
  props(ctx, out, t, variant) {
    const notes = [520, 650, 800];
    notes.forEach((f, i) => {
      const at = t + i * 0.07;
      if (variant === 1) tone(ctx, out, { t: at, from: f * 0.6, to: f * 1.5, bend: 0.06, fall: 0.12, peak: 0.26 }); // bubbly: chirp up
      else if (variant === 2) {
        tone(ctx, out, { t: at, type: 'triangle', from: f * 1.4, to: f, bend: 0.02, fall: 0.07, peak: 0.3 }); // woody knock
        hiss(ctx, out, { t: at, freq: 2600, q: 1.2, attack: 0.002, fall: 0.025, peak: 0.1 });
      } else tone(ctx, out, { t: at, from: f * 1.3, to: f * 0.45, bend: 0.09, fall: 0.14, peak: 0.3 }); // round pop down
    });
  },
  pull(ctx, out, t) {
    tone(ctx, out, { t, type: 'sawtooth', from: 150, to: 360, bend: 0.16, attack: 0.02, fall: 0.16, peak: 0.07 });
    hiss(ctx, out, { t, freq: 900, sweep: 700, q: 2, attack: 0.02, fall: 0.14, peak: 0.07 });
  },
  pull2(ctx, out, t) {
    tone(ctx, out, { t, type: 'sawtooth', from: 200, to: 480, bend: 0.14, attack: 0.02, fall: 0.15, peak: 0.08 });
  },
  boing(ctx, out, t) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const wobble = [330, 200, 300, 225, 275, 240, 262, 250];
    osc.frequency.setValueCurveAtTime(wobble, t, 0.3);
    osc.connect(envelope(ctx, out, t, 0.006, 0.32, 0.26));
    osc.start(t);
    osc.stop(t + 0.4);
  },
  settle(ctx, out, t) {
    hiss(ctx, out, { t, freq: 520, sweep: -240, q: 0.7, attack: 0.03, fall: 0.17, peak: 0.1 });
  },
  key2(ctx, out, t) {
    for (const at of [t, t + 0.055]) {
      const f = 1700 + Math.random() * 900;
      tone(ctx, out, { t: at, type: 'square', from: f, to: f * 0.9, bend: 0.015, fall: 0.022, peak: 0.08 });
      hiss(ctx, out, { t: at, freq: 3400, q: 1, attack: 0.001, fall: 0.015, peak: 0.07 });
    }
  },
  click(ctx, out, t) {
    hiss(ctx, out, { t, freq: 2300, q: 3, attack: 0.001, fall: 0.018, peak: 0.3 });
    hiss(ctx, out, { t: 0.035 + t, freq: 1800, q: 3, attack: 0.001, fall: 0.014, peak: 0.2 });
  },
  chime(ctx, out, t, variant) {
    if (variant === 1) {
      tone(ctx, out, { t, from: 1046, fall: 0.3, peak: 0.16 });
      tone(ctx, out, { t: t + 0.12, from: 1318, fall: 0.55, peak: 0.2 });
      tone(ctx, out, { t: t + 0.12, from: 2637, fall: 0.4, peak: 0.05 });
    } else if (variant === 2) {
      [1318, 1568, 2093].forEach((f, i) => tone(ctx, out, { t: t + i * 0.07, from: f, fall: 0.45, peak: 0.12, pan: (i - 1) * 0.4 }));
    } else {
      tone(ctx, out, { t, from: 1318, fall: 0.6, peak: 0.2 });
      tone(ctx, out, { t, from: 2637, fall: 0.45, peak: 0.06 });
    }
  },
  tick(ctx, out, t) {
    tone(ctx, out, { t, type: 'square', from: 1400, to: 1250, bend: 0.015, fall: 0.02, peak: 0.07 });
  },
  pluck(ctx, out, t) {
    // a short burst of noise rung through a narrow filter: a plucked string
    hiss(ctx, out, { t, freq: 740, q: 22, attack: 0.002, fall: 0.3, peak: 0.5 });
    hiss(ctx, out, { t, freq: 1480, q: 20, attack: 0.002, fall: 0.2, peak: 0.16 });
  },
  tok(ctx, out, t) {
    tone(ctx, out, { t, from: 640, to: 540, bend: 0.012, fall: 0.055, peak: 0.3 });
    hiss(ctx, out, { t, freq: 1200, q: 1.4, attack: 0.001, fall: 0.03, peak: 0.12 });
  },
  sparkle(ctx, out, t) {
    [1568, 1760, 2093, 2349, 2637].forEach((f, i) => {
      tone(ctx, out, { t: t + i * 0.05, from: f, fall: 0.22, peak: 0.1, pan: ((i % 3) - 1) * 0.5 });
    });
  },
};

/** Schedule one effect, honouring the panel's switches. */
export function trigger(ctx, out, name, t, sound) {
  const group = sound.fx[groupOf[name]];
  if (!sound.on || !group || !group.on) return;
  const g = ctx.createGain();
  g.gain.value = group.volume * sound.master;
  g.connect(out);
  EFFECTS[name]?.(ctx, g, Math.max(t, ctx.currentTime || 0), group.variant || 0);
}

/** The whole soundtrack, rendered off-screen: effects at their cuts, music underneath. */
export async function renderMix(cuts, sound, music, seconds) {
  const rate = 48000;
  const ctx = new OfflineAudioContext(2, Math.ceil((seconds + 0.5) * rate), rate);
  let t = 0.02;
  for (const cut of cuts) {
    for (const name of cut.sfx || []) trigger(ctx, ctx.destination, name, t, sound);
    t += cut.hold;
  }
  if (music && music.buffer && music.on) {
    const src = ctx.createBufferSource();
    src.buffer = music.buffer;
    const g = ctx.createGain();
    g.gain.setValueAtTime(music.volume * sound.master, 0);
    g.gain.setValueAtTime(music.volume * sound.master, Math.max(0.01, seconds - 0.4));
    g.gain.linearRampToValueAtTime(0.0001, seconds + 0.4);
    src.connect(g);
    g.connect(ctx.destination);
    src.start(0);
    src.stop(seconds + 0.45);
  }
  return ctx.startRendering();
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
