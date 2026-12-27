export const levels = [
  { zh: '初鸣', en: 'First Chime', notes: [0, 4, 1], ms: 820 },
  { zh: '渡水', en: 'Crossing', notes: [1, 5, 4, 0], ms: 760 },
  { zh: '归舟', en: 'Homeward', notes: [0, 2, 4, 1, 0], ms: 710 },
  { zh: '流萤', en: 'Fireflies', notes: [4, 5, 7, 5, 2, 4], ms: 660 },
  { zh: '星河', en: 'Star River', notes: [2, 4, 5, 3, 2, 1, 0], ms: 620 },
  { zh: '千年', en: 'A Thousand Years', notes: [0, 4, 1, 3, 2, 5, 6, 7], ms: 580 },
];

const semitones = [0, 2, 4, 5, 7, 9, 11, 12];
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
function mallet(samples, note) {
  let seed = 3019 + note,
    low = 0,
    high = 0,
    envelope = 0.18;
  for (let i = 0; i < rate * 0.032; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    high += 0.48 * (noise - high);
    low += 0.1 * (high - low);
    samples[i] += (high - low) * envelope * Math.min(1, i / 20);
    envelope *= 0.994;
  }
}

// One lazily rendered stereo buffer per pitch. Reflections are part of the
// buffer, so even a mid-phrase stop silences the whole lake with one fade.
function renderBell(context, note, pan) {
  const column = bell[note];
  const side = note === 2 || note === 3 || note >= 6;
  const hz = 440 * 2 ** ((semitones[note] - 9) / 12);
  const decay = (side ? 2.45 : 2.85) - 0.12 * column;
  const dry = new Float32Array(rate * 3);
  mallet(dry, note);
  mode(dry, 870 + column * 82, 0.12, 0.069, 0.0009);
  mode(dry, hz * 0.499, side ? 0.15 : 0.34, decay * 0.73, 0.012);
  mode(dry, hz, 0.91, decay, 0.006);
  mode(dry, hz + 1.52 + column * 0.23, 0.135, decay * 0.88, 0.014);
  mode(dry, hz * 2.008, side ? 0.35 : 0.21, decay * 0.57, 0.003);
  mode(dry, hz * 2.76, side ? 0.15 : 0.082, 0.65, 0.002);
  mode(dry, hz * 3.065, 0.087, 0.59, 0.004);
  mode(dry, hz * 4.12, side ? 0.082 : 0.043, 0.33, 0.0013);
  mode(dry, hz * 5.34, 0.031, 0.19, 0.002);

  const buffer = context.createBuffer(2, dry.length, rate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const balance = pan[column] + (side ? 0.032 : 0);
  const l = Math.sqrt(1 - balance) * 0.201;
  const r = Math.sqrt(1 + balance) * 0.201;
  let filtered = 0;
  for (let i = 0; i < dry.length; i++) {
    left[i] = dry[i] * l;
    right[i] = dry[i] * r;
    filtered += 0.24 * (dry[i] - filtered);
    dry[i] = filtered;
  }
  for (const [msL, msR, gain] of [
    [27, 34, 0.026],
    [66, 53, 0.018],
    [102, 128, 0.015],
    [207, 181, 0.011],
    [339, 366, 0.006],
  ]) {
    const dl = (rate * msL) / 1000,
      dr = (rate * msR) / 1000;
    for (let i = dl; i < dry.length; i++) left[i] += gain * dry[i - dl];
    for (let i = dr; i < dry.length; i++) right[i] += gain * dry[i - dr];
  }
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
    this.generation = 0;
  }

  setPortrait(portrait) {
    const pan = portrait ? portraitPan : landscapePan;
    if (pan === this.pan) return;
    this.pan = pan;
    // Stereo is baked into each buffer. Let existing tails ring out.
    this.buffers = [];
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
        this.buffers = [];
      }
      if (this.context.state !== 'running') await this.context.resume();
      return this.context.state === 'running' && !this.muted;
    } catch {
      return false;
    }
  }

  strike(note, velocity = 1) {
    if (!Number.isInteger(note) || note < 0 || note >= 8 || !(velocity > 0)) return;
    this.play([[0, note, Math.min(1, velocity)]]);
  }

  cue(kind) {
    if (Object.hasOwn(cues, kind)) this.play(cues[kind]);
  }

  async play(score) {
    if (this.muted) return;
    if (this.context?.state !== 'running') {
      const generation = this.generation,
        request = performance.now();
      if (!(await this.unlock()) || generation !== this.generation || performance.now() - request > 240)
        return;
    }
    const context = this.context;
    const start = context.currentTime;
    for (const [offset, note, velocity, speed = 1] of score) {
      while (this.voices.size >= 16) this.release(this.voices.values().next().value);
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = this.buffers[note] ??= renderBell(context, note, this.pan);
      source.playbackRate.value = speed;
      gain.gain.value = velocity;
      source.connect(gain);
      gain.connect(this.output);
      const voice = { source, gain };
      this.voices.add(voice);
      source.onended = () => {
        this.voices.delete(voice);
        source.disconnect();
        gain.disconnect();
      };
      source.start(start + offset);
    }
  }

  release(voice, fade = 0.026) {
    this.voices.delete(voice);
    const { source, gain } = voice;
    const now = this.context.currentTime;
    gain.gain.setValueAtTime(gain.gain.value, now);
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
