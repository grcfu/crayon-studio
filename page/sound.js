// sound.js
// Every effect is synthesised from scratch — tiny waveforms with the right
// attack and fall, the way the drawings are paths. Nothing is recorded or
// downloaded, so nothing here can ever get a copyright claim.

/** The panel's groups: which effects they own, their variants, their starting volume. */
export const GROUPS = {
  drawing: { label: 'pencil & colour', fx: ['scribble', 'wash'], volume: 0.5 },
  pops: { label: 'things popping in', fx: ['props'], volume: 0.9, variants: ['pop', 'bubble', 'tap'] },
  roller: { label: 'the roller', fx: ['pull', 'pull2', 'boing', 'settle'], volume: 0.8 },
  typing: { label: 'typing', fx: ['key2'], volume: 0.7 },
  subscribe: { label: 'the subscribe click', fx: ['click', 'chime'], volume: 0.9, variants: ['ding', 'two notes', 'twinkle'] },
  grab: { label: 'taking the dress', fx: ['tick', 'pluck', 'tok'], volume: 0.8 },
  reveal: { label: 'the reveal', fx: ['sparkle'], volume: 0.8 },
};

export function defaultSound() {
  const fx = {};
  for (const [key, g] of Object.entries(GROUPS)) fx[key] = { on: true, volume: g.volume, variant: 0 };
  return { on: true, style: 'studio', master: 0.8, fx };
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

// ------------------------------------------------- room, weight and shimmer

// A little hall, made the same way as everything else: noise that dies away.
// Sending a copy of each sound into it is what stops them sounding stuck to
// the speaker — it is most of the difference between a beep and an effect.
const rooms = new WeakMap();
function room(ctx) {
  if (!rooms.has(ctx)) {
    const len = Math.floor(ctx.sampleRate * 1.5);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.4;
    }
    const conv = ctx.createConvolver();
    conv.buffer = ir;
    const damp = ctx.createBiquadFilter();
    damp.type = 'highpass';
    damp.frequency.value = 420;
    const wet = ctx.createGain();
    wet.gain.value = 0.85;
    conv.connect(damp);
    damp.connect(wet);
    wet.connect(ctx.destination);
    rooms.set(ctx, conv);
  }
  return rooms.get(ctx);
}

/** A bus that goes both straight out and into the room. */
function place(ctx, out, amount = 0.25) {
  const bus = ctx.createGain();
  bus.connect(out);
  if (amount > 0) {
    const send = ctx.createGain();
    send.gain.value = amount;
    bus.connect(send);
    send.connect(room(ctx));
  }
  return bus;
}

/** The low thump underneath a hit — felt more than heard. */
function sub(ctx, out, { t, from = 150, to = 45, fall = 0.35, peak = 0.4 }) {
  tone(ctx, out, { t, type: 'sine', from, to, bend: fall * 0.5, attack: 0.005, fall, peak });
}

/** Air moving: noise swept through a filter, up for a lift, down for a settle. */
function whoosh(ctx, out, { t, from = 400, to = 4000, fall = 0.4, peak = 0.2, q = 0.9 }) {
  const src = ctx.createBufferSource();
  src.buffer = noise(ctx);
  src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = q;
  bp.frequency.setValueAtTime(from, t);
  bp.frequency.exponentialRampToValueAtTime(to, t + fall);
  src.connect(bp);
  bp.connect(envelope(ctx, out, t, fall * 0.35, fall * 0.8, peak));
  src.start(t);
  src.stop(t + fall * 1.4);
}

/** A struck bell: the note, a bright partial, a breath of air above it. */
function bell(ctx, out, { t, freq, fall = 0.9, peak = 0.18, pan = 0 }) {
  tone(ctx, out, { t, type: 'sine', from: freq, fall, peak, pan });
  tone(ctx, out, { t, type: 'sine', from: freq * 2.76, fall: fall * 0.45, peak: peak * 0.3, pan });
  tone(ctx, out, { t, type: 'sine', from: freq * 5.4, fall: fall * 0.2, peak: peak * 0.09, pan });
}

// --------------------------------------------------- the paper kit (quiet)
// Small, dry, close-up sounds: pencil on paper, a knock on wood.
const PAPER = {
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

// ------------------------------------------------- the studio kit (default)
// Editing-app sounds: every cue has a crack at the front, a body under it and
// a tail of room behind it. Pops drop in pitch, moves are whooshes, and the
// reveal gets a lift, a thump and a shimmer, the way a transition does.
const STUDIO = {
  scribble(ctx, out, t) {
    const bus = place(ctx, out, 0.18);
    for (let i = 0; i < 6; i++) {
      hiss(ctx, bus, { t: t + i * 0.04 + Math.random() * 0.01, freq: 2400 + Math.random() * 1800, q: 1.6, attack: 0.003, fall: 0.03, peak: 0.09 });
    }
  },
  wash(ctx, out, t) {
    const bus = place(ctx, out, 0.38);
    whoosh(ctx, bus, { t, from: 2800, to: 430, fall: 0.44, peak: 0.19, q: 0.7 });
    sub(ctx, bus, { t: t + 0.13, from: 95, to: 48, fall: 0.3, peak: 0.16 });
  },
  props(ctx, out, t, variant) {
    const bus = place(ctx, out, 0.3);
    [660, 880, 1170].forEach((f, i) => {
      const at = t + i * 0.06;
      if (variant === 1) {
        // bubble: round, wet, jumping upward
        tone(ctx, bus, { t: at, from: f * 0.5, to: f * 1.9, bend: 0.045, attack: 0.002, fall: 0.1, peak: 0.26 });
        hiss(ctx, bus, { t: at, freq: 3600, q: 2, attack: 0.001, fall: 0.012, peak: 0.05 });
      } else if (variant === 2) {
        // tap: dry and close, barely any room
        tone(ctx, bus, { t: at, type: 'triangle', from: f * 1.2, to: f * 0.8, bend: 0.02, attack: 0.001, fall: 0.05, peak: 0.26 });
      } else {
        // pop: a click, then the pitch falling away fast underneath it
        hiss(ctx, bus, { t: at, freq: 5200, q: 1.1, attack: 0.0008, fall: 0.012, peak: 0.12 });
        tone(ctx, bus, { t: at, from: f * 2, to: f * 0.55, bend: 0.05, attack: 0.002, fall: 0.12, peak: 0.3 });
      }
    });
  },
  pull(ctx, out, t) {
    const bus = place(ctx, out, 0.28);
    whoosh(ctx, bus, { t, from: 320, to: 2200, fall: 0.3, peak: 0.16, q: 1.3 });
  },
  pull2(ctx, out, t) {
    const bus = place(ctx, out, 0.28);
    whoosh(ctx, bus, { t, from: 520, to: 3200, fall: 0.26, peak: 0.17, q: 1.3 });
  },
  boing(ctx, out, t) {
    const bus = place(ctx, out, 0.32);
    tone(ctx, bus, { t, type: 'sine', from: 430, to: 190, bend: 0.12, attack: 0.003, fall: 0.3, peak: 0.26 });
    tone(ctx, bus, { t: t + 0.06, type: 'sine', from: 300, to: 240, bend: 0.1, attack: 0.004, fall: 0.22, peak: 0.12 });
  },
  settle(ctx, out, t) {
    const bus = place(ctx, out, 0.3);
    sub(ctx, bus, { t, from: 150, to: 45, fall: 0.3, peak: 0.32 });
    hiss(ctx, bus, { t, freq: 900, sweep: -500, q: 0.8, attack: 0.004, fall: 0.1, peak: 0.08 });
  },
  key2(ctx, out, t) {
    // one crisp tap per cut, so fast typing clatters instead of smearing
    const bus = place(ctx, out, 0.12);
    hiss(ctx, bus, { t, freq: 4200, q: 1.6, attack: 0.0008, fall: 0.012, peak: 0.1 });
    tone(ctx, bus, { t, type: 'triangle', from: 1500, to: 1200, bend: 0.01, attack: 0.001, fall: 0.03, peak: 0.1 });
  },
  click(ctx, out, t) {
    const bus = place(ctx, out, 0.22);
    hiss(ctx, bus, { t, freq: 3000, q: 2.4, attack: 0.0008, fall: 0.016, peak: 0.26 });
    tone(ctx, bus, { t, from: 900, to: 1500, bend: 0.012, attack: 0.001, fall: 0.04, peak: 0.16 });
  },
  chime(ctx, out, t, variant) {
    const bus = place(ctx, out, 0.55);
    if (variant === 1) {
      bell(ctx, bus, { t, freq: 1046, fall: 0.7, peak: 0.16 });
      bell(ctx, bus, { t: t + 0.13, freq: 1568, fall: 1.2, peak: 0.18 });
    } else if (variant === 2) {
      [1318, 1760, 2093, 2637].forEach((f, i) => bell(ctx, bus, { t: t + i * 0.06, freq: f, fall: 0.8, peak: 0.1, pan: ((i % 3) - 1) * 0.5 }));
    } else {
      bell(ctx, bus, { t, freq: 1318, fall: 1.3, peak: 0.2 });
      sub(ctx, bus, { t, from: 120, to: 60, fall: 0.25, peak: 0.12 });
    }
  },
  tick(ctx, out, t) {
    const bus = place(ctx, out, 0.18);
    hiss(ctx, bus, { t, freq: 3800, q: 2.2, attack: 0.001, fall: 0.015, peak: 0.14 });
  },
  pluck(ctx, out, t) {
    const bus = place(ctx, out, 0.35);
    hiss(ctx, bus, { t, freq: 880, q: 18, attack: 0.002, fall: 0.28, peak: 0.4 });
    bell(ctx, bus, { t, freq: 880, fall: 0.5, peak: 0.07 });
  },
  tok(ctx, out, t) {
    const bus = place(ctx, out, 0.25);
    tone(ctx, bus, { t, type: 'sine', from: 700, to: 420, bend: 0.03, attack: 0.001, fall: 0.07, peak: 0.3 });
    hiss(ctx, bus, { t, freq: 2200, q: 1.5, attack: 0.001, fall: 0.02, peak: 0.1 });
  },
  sparkle(ctx, out, t) {
    // the hero moment: a lift into it, a thump on the landing, shimmer after
    const bus = place(ctx, out, 0.5);
    whoosh(ctx, bus, { t, from: 700, to: 7000, fall: 0.3, peak: 0.13, q: 1.1 });
    sub(ctx, bus, { t: t + 0.16, from: 170, to: 42, fall: 0.5, peak: 0.4 });
    [1568, 2093, 2637, 3136].forEach((f, i) => {
      bell(ctx, bus, { t: t + 0.16 + i * 0.045, freq: f, fall: 1.1 - i * 0.12, peak: 0.12, pan: ((i % 3) - 1) * 0.45 });
    });
  },
};

const STYLES = { studio: STUDIO, paper: PAPER };

/** Schedule one effect, honouring the panel's switches. */
export function trigger(ctx, out, name, t, sound) {
  const group = sound.fx[groupOf[name]];
  if (!sound.on || !group || !group.on) return;
  const g = ctx.createGain();
  g.gain.value = group.volume * sound.master;
  g.connect(out);
  const set = STYLES[sound.style] || STUDIO;
  set[name]?.(ctx, g, Math.max(t, ctx.currentTime || 0), group.variant || 0);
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
