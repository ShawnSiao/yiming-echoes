export const levels = [
  { zh: '初鸣', en: 'First Chime', notes: [0, 4, 1], ms: 820 },
  { zh: '渡水', en: 'Crossing', notes: [1, 5, 4, 0], ms: 760 },
  { zh: '归舟', en: 'Homeward', notes: [0, 2, 4, 1, 0], ms: 710 },
  { zh: '流萤', en: 'Fireflies', notes: [4, 5, 7, 5, 2, 4], ms: 660 },
  { zh: '星河', en: 'Star River', notes: [2, 4, 5, 3, 2, 1, 0], ms: 620 },
  { zh: '千年', en: 'A Thousand Years', notes: [0, 4, 1, 3, 2, 5, 6, 7], ms: 580 },
];

const semitones = [0, 2, 4, 5, 7, 9, 11, 12];
// Accidentals use the lower of the two adjacent natural notes.
const nearestSlot = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const bell = [0, 1, 0, 1, 2, 3, 2, 3];
const landscapePan = [-0.48, -0.22, 0.22, 0.48];
const portraitPan = [-0.4, 0.4, -0.4, 0.4];
const rate = 32000;

// Each mode is a damped sine. The recurrence needs no per-sample trig.
function mode(samples, hz, amplitude, decay, attack) {
  const step = (2 * Math.PI * hz) / rate;
  const damping = 0.001 ** (1 / (decay * rate));
  const a = 2 * damping * Math.cos(step);
  const b = damping * damping;
  const rise = 1 / (rate * attack);
  let previous = 0,
    current = amplitude * Math.sin(step);
  const end = Math.min(samples.length, Math.ceil(decay * rate * 1.2));
  for (let i = 0; i < end; i++) {
    samples[i] += current * Math.min(1, i * rise);
    const next = a * current - b * previous;
    previous = current;
    current = next;
  }
}

// A short, band-limited knock from the wood, ahead of the bronze bloom.
function mallet(samples, note, amplitude = 0.18) {
  let seed = 3019 + note,
    low = 0,
    high = 0,
    envelope = amplitude;
  for (let i = 0; i < rate * 0.032; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    high += 0.48 * (noise - high);
    low += 0.1 * (high - low);
    samples[i] += (high - low) * envelope * Math.min(1, i / 20);
    envelope *= 0.994;
  }
}

// Each register has its own resonance. Thin the sub-octave below C4 and
// soften the upper partials above C5, preserving the original eight tones.
function renderBell(context, note, pan, midi, position) {
  const column = bell[note];
  const side = note === 2 || note === 3 || note >= 6;
  const hz = 440 * 2 ** ((midi - 69) / 12);
  const low = Math.max(0, (60 - midi) / 12);
  const high = Math.max(0, (midi - 72) / 24);
  const sheen = 1 + 0.26 * low - 0.72 * high;
  const decay = ((side ? 2.45 : 2.85) - 0.12 * column) * (1 + 0.22 * low - 0.26 * high);
  const dry = new Float32Array(rate * (3 + 0.62 * low - 0.72 * high));
  mallet(dry, note);
  mode(dry, 870 + column * 82, 0.12, 0.069, 0.0009);
  mode(dry, hz * 0.499, (side ? 0.15 : 0.34) * (1 - 0.58 * low), decay * 0.73, 0.012);
  mode(dry, hz, 0.91 - 0.22 * high + 0.06 * low, decay, 0.006);
  mode(dry, hz + 1.52 + column * 0.23, 0.135 - 0.05 * high, decay * 0.88, 0.014);
  mode(dry, hz * 2.008, (side ? 0.35 : 0.21) * sheen, decay * 0.57, 0.003);
  mode(dry, hz * 2.76, (side ? 0.15 : 0.082) * sheen, 0.65, 0.002);
  mode(dry, hz * 3.065, 0.087 * sheen, 0.59, 0.004);
  mode(dry, hz * 4.12, (side ? 0.082 : 0.043) * sheen, 0.33, 0.0013);
  mode(dry, hz * 5.34, 0.031 * sheen, 0.19, 0.002);

  const buffer = context.createBuffer(2, dry.length, rate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const balance = position === undefined ? pan[column] + (side ? 0.032 : 0) : 0;
  const l = Math.sqrt(1 - balance) * 0.201;
  const r = Math.sqrt(1 + balance) * 0.201;
  let filtered = 0;
  for (let i = 0; i < dry.length; i++) {
    left[i] = dry[i] * l;
    right[i] = dry[i] * r;
    filtered += 0.24 * (dry[i] - filtered);
    dry[i] = filtered;
  }
  // At some transpositions the reflections reinforce the opposite ear.
  // Keep the direct strike prominent enough to locate the two inner bells.
  const room = midi === 60 + semitones[note] ? 1 : 0.75;
  for (const [msL, msR, amount] of [
    [27, 34, 0.026],
    [66, 53, 0.018],
    [102, 128, 0.015],
    [207, 181, 0.011],
    [339, 366, 0.006],
  ]) {
    const gain = amount * room;
    const dl = (rate * msL) / 1000,
      dr = (rate * msR) / 1000;
    for (let i = dl; i < dry.length; i++) left[i] += gain * dry[i - dl];
    for (let i = dr; i < dry.length; i++) right[i] += gain * dry[i - dr];
  }
  if (position !== undefined) {
    // Pan the whole resonating instrument, including its reflections.
    const l = Math.sqrt(1 - position) / 2;
    const r = Math.sqrt(1 + position) / 2;
    for (let i = 0; i < dry.length; i++) {
      const mono = left[i] + right[i];
      left[i] = mono * l;
      right[i] = mono * r;
    }
  }
  return buffer;
}

// A finger-plucked string and a short wooden soundboard response. Plucking
// one fifth along the string suppresses every fifth harmonic. The higher
// modes lose energy first, leaving a much rounder tail than the bells.
function renderString(context, midi) {
  const hz = 440 * 2 ** ((midi - 69) / 12);
  const register = (midi - 48) / 48;
  const decay = 2.22 - register;
  const buffer = context.createBuffer(2, Math.ceil(rate * (decay + 0.14)), rate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  mallet(left, midi, 0.028);
  mode(left, 192, 0.024, 0.126, 0.004);
  mode(left, 356, 0.013, 0.072, 0.002);
  mode(left, hz + 1.15, 0.024, decay * 0.79, 0.025);
  for (const n of [1, 2, 3, 4, 6, 7]) {
    const gain = ((0.31 - 0.08 * register) * Math.sin((n * Math.PI) / 5)) / (n * n);
    const partial = hz * n * (1 + (n * n - 1) * 0.000055);
    mode(left, partial, gain, decay / n ** 0.88, 0.0035 / Math.sqrt(n));
  }
  // Keep bass just left of center, with the answering strings to the right.
  const balance = Math.min(0.26, (midi - 56) * 0.026);
  const l = Math.sqrt(1 - balance),
    r = Math.sqrt(1 + balance);
  for (let i = left.length - 1; i >= 0; i--) {
    right[i] = left[i] * r + (i >= 928 ? left[i - 928] * 0.078 : 0);
    left[i] = left[i] * l + (i >= 1312 ? left[i - 1312] * 0.063 : 0);
  }
  return buffer;
}

// A small, centered wooden block with a higher accent on the downbeat.
function renderClick(context, strong) {
  const buffer = context.createBuffer(1, rate * 0.16, rate);
  const wood = buffer.getChannelData(0);
  const hz = strong ? 1030 : 775;
  mallet(wood, strong ? 9 : 8);
  mode(wood, hz, 0.4, 0.128, 0.0014);
  mode(wood, hz * 1.82, 0.115, 0.061, 0.001);
  mode(wood, hz * 2.67, 0.052, 0.034, 0.0008);
  return buffer;
}

// Seconds, scale index, strength, optional playback rate. The final cadence
// quotes the opening three strokes over a low open fifth.
const cues = {
  win: [
    [0.12, 1, 0.29, 2],
    [0.285, 4, 0.32, 2],
  ],
  miss: [
    [0.06, 4, 0.23, 0.5],
    [0.205, 0, 0.18, 0.5],
  ],
  finish: [
    [0.12, 0, 0.52, 0.5],
    [0.16, 4, 0.28, 0.5],
    [0.27, 0, 0.57],
    [0.53, 4, 0.59],
    [0.78, 1, 0.57],
    [0.92, 2, 0.36],
    [1.05, 5, 0.56],
    [1.32, 4, 0.53],
    [1.77, 0, 0.59],
    [1.81, 4, 0.36],
    [1.87, 7, 0.62],
    [2.23, 4, 0.19, 2],
  ],
};

export class Sound {
  constructor() {
    this.muted = false;
    this.pan = landscapePan;
    this.voices = new Set();
    this.buffers = new Map();
    this.strings = new Map();
    this.clicks = [];
    this.generation = 0;
  }

  setPortrait(portrait) {
    const pan = portrait ? portraitPan : landscapePan;
    if (pan === this.pan) return;
    this.pan = pan;
    // Stereo is baked into each buffer. Let existing tails ring out.
    this.buffers.clear();
  }

  async unlock() {
    if (this.muted) return false;
    try {
      if (!this.context || this.context.state === 'closed') {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return false;
        const context = new Audio({ latencyHint: 'interactive' });
        const output = context.createDynamicsCompressor();
        output.threshold.value = -8;
        output.knee.value = 7;
        output.ratio.value = 8;
        output.attack.value = 0.002;
        output.release.value = 0.16;
        output.connect(context.destination);
        this.context = context;
        this.output = output;
      }
      if (this.context.state !== 'running') await this.context.resume();
      return this.context.state === 'running' && !this.muted;
    } catch {
      return false;
    }
  }

  strike(note, velocity = 1) {
    this.pitch(60 + semitones[note], velocity, 0, 0, note);
  }

  // Nearby semitones share a waveform, keeping the rate shift within three
  // semitones so the hammer attack and reflections retain their time scale.
  pitch(midi, velocity = 0.88, delay = 0, beatsSeconds = 0, slot, pan) {
    if (!Number.isInteger(midi) || midi < 48 || midi > 96) return;
    if (!Number.isFinite(velocity) || velocity <= 0 || !Number.isFinite(delay)) return;
    slot ??= midi >= 72 && midi % 12 === 0 ? 7 : nearestSlot[midi % 12];
    if (!Number.isInteger(slot) || slot < 0 || slot >= 8) return;
    const base = 60 + semitones[slot];
    const root = Math.max(48, Math.min(96, base + 6 * Math.round((midi - base) / 6)));
    const speed = 2 ** ((midi - root) / 12);
    this.schedule((start) => {
      const position = Number.isFinite(pan) ? Math.max(-1, Math.min(1, pan)) : undefined;
      const buffer = this.tone(slot, root, position);
      this.startVoice(buffer, start + Math.max(0, delay), Math.min(1, velocity), speed, beatsSeconds);
    });
  }

  accompany(midi, velocity = 0.36, delaySeconds = 0, durationSeconds = 0) {
    if (!Number.isInteger(midi) || midi < 48 || midi > 96) return;
    if (!Number.isFinite(velocity) || velocity <= 0 || !Number.isFinite(delaySeconds)) return;
    this.schedule((start) => {
      // Nine possible samples across the whole instrument, separate from the
      // bell cache so an arpeggio cannot evict the melody's attack samples.
      const root = Math.round(midi / 6) * 6;
      if (!this.strings.has(root)) this.strings.set(root, renderString(this.context, root));
      const speed = 2 ** ((midi - root) / 12);
      this.startVoice(
        this.strings.get(root),
        start + Math.max(0, delaySeconds),
        Math.min(0.68, velocity),
        speed,
        durationSeconds,
        0.16,
      );
    });
  }

  click(strong = false, delay = 0) {
    if (!Number.isFinite(delay)) return;
    this.schedule((start) => {
      const buffer = (this.clicks[strong ? 1 : 0] ??= renderClick(this.context, strong));
      this.startVoice(buffer, start + Math.max(0, delay), strong ? 0.27 : 0.19);
    });
  }

  cue(kind) {
    if (!Object.hasOwn(cues, kind)) return;
    this.schedule((start) => {
      for (const [offset, note, velocity, speed] of cues[kind]) {
        this.startVoice(this.tone(note), start + offset, velocity, speed);
      }
    });
  }

  tone(slot, root = 60 + semitones[slot], position) {
    const index = root * 8 + slot;
    const key = position === undefined ? index : index + ':' + position;
    let buffer = this.buffers.get(key);
    if (buffer) this.buffers.delete(key);
    else {
      if (this.buffers.size >= 12) this.buffers.delete(this.buffers.keys().next().value);
      buffer = renderBell(this.context, slot, this.pan, root, position);
    }
    this.buffers.set(key, buffer);
    return buffer;
  }

  async schedule(emit) {
    if (this.muted) return;
    if (this.context?.state !== 'running') {
      const generation = this.generation,
        request = performance.now();
      if (!(await this.unlock()) || generation !== this.generation || performance.now() - request > 240)
        return;
    }
    emit(this.context.currentTime);
  }

  startVoice(buffer, start, velocity, speed = 1, beatsSeconds = 0, release) {
    while (this.voices.size >= 24) this.release(this.voices.values().next().value);
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    gain.gain.value = velocity;
    source.connect(gain);
    gain.connect(this.output);
    const voice = { source, gain, start };
    this.voices.add(voice);
    source.onended = () => {
      this.voices.delete(voice);
      source.disconnect();
      gain.disconnect();
    };
    source.start(start);
    if (Number.isFinite(beatsSeconds) && beatsSeconds > 0 && beatsSeconds < buffer.duration / speed) {
      // The damper touches at note-off. Let the room and bronze decay together.
      const contact = start + beatsSeconds;
      const end = contact + (release ?? 0.32 + 0.38 * Math.min(1, beatsSeconds));
      gain.gain.setValueAtTime(velocity, contact);
      gain.gain.linearRampToValueAtTime(0, end);
      source.stop(end);
    }
  }

  release(voice, fade = 0.026) {
    this.voices.delete(voice);
    const { source, gain, start } = voice;
    const now = this.context.currentTime;
    const amplitude = start > now ? 0 : gain.gain.value;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(amplitude, now);
    gain.gain.linearRampToValueAtTime(0, now + fade);
    source.stop(now + fade);
  }

  hush() {
    this.generation++;
    for (const voice of this.voices) this.release(voice, this.muted ? 0 : 0.026);
  }

  mute(muted) {
    this.muted = !!muted;
    if (this.muted) this.hush();
  }
}
