import assert from 'node:assert/strict';
import test from 'node:test';
import { levels, Sound } from '../src/audio.js';

// Use real synthesized samples. Only the audio device and its clock are faked.
const node = { connect() {}, disconnect() {} };
class Device {
  state = 'running';
  currentTime = 1;
  sources = [];
  createDynamicsCompressor() {
    return { ...node, threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} };
  }
  createBuffer(count, length, sampleRate) {
    const data = Array.from({ length: count }, () => new Float32Array(length));
    return { sampleRate, duration: length / sampleRate, getChannelData: (i) => data[i] };
  }
  createGain() {
    return {
      ...node,
      gain: {
        events: [],
        setValueAtTime(value, time) {
          this.events.push([value, time]);
        },
        linearRampToValueAtTime(value, time) {
          this.events.push([value, time]);
        },
        cancelScheduledValues(time) {
          this.events = this.events.filter(([, at]) => at < time);
        },
      },
    };
  }
  createBufferSource() {
    const source = {
      ...node,
      playbackRate: {},
      connect(target) {
        this.level = target.gain;
      },
      start(time) {
        this.startAt = time;
      },
      stop(time) {
        this.stopAt = time;
      },
    };
    this.sources.push(source);
    return source;
  }
}

test('six phrases start on separate faces and build to the entire octave', () => {
  assert.deepEqual(
    levels.map((level) => level.notes.length),
    [3, 4, 5, 6, 7, 8],
  );
  assert.equal(new Set(levels[0].notes).size, 3);
  assert.ok(levels.slice(0, 2).every((level) => level.notes.every((n) => [0, 1, 4, 5].includes(n))));
  assert.ok(levels.every(({ ms, zh, en }) => ms > 0 && zh && en));
  assert.deepEqual(new Set(levels.flatMap((level) => level.notes)), new Set([0, 1, 2, 3, 4, 5, 6, 7]));
});

function amplitude(data, rate, hz) {
  const step = (2 * Math.PI * hz) / rate;
  let re = 0,
    im = 0;
  for (let i = 0; i < rate / 2; i++) {
    re += data[i] * Math.cos(i * step);
    im += data[i] * Math.sin(i * step);
  }
  return (4 * Math.hypot(re, im)) / rate;
}

const energy = (data) => data.reduce((sum, x) => sum + x * x, 0);

test('each stereo bell carries the intended pitch, body, brightness and position', async () => {
  globalThis.AudioContext = Device;
  const sound = new Sound();
  assert.equal(sound.context, undefined);
  await sound.unlock();
  const pitches = [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88, 523.25];
  pitches.forEach((hz, i) => {
    sound.strike(i);
    const buffer = sound.context.sources[i].buffer;
    const left = buffer.getChannelData(0),
      right = buffer.getChannelData(1);
    assert.equal(energy(left) > energy(right), i < 4);
    const mono = left.map((x, j) => (x + right[j]) / 2);
    const strength = (ratio) => amplitude(mono, buffer.sampleRate, hz * ratio);
    const pitch = strength(1);
    assert.ok(pitch > 0.07, 'fundamental at ' + hz + ' Hz');
    const side = [2, 3, 6, 7].includes(i);
    assert.equal(strength(0.499) / pitch < 0.2, side);
    assert.equal(strength(2.008) / pitch > 0.2, side);
    assert.ok(mono.every((x) => Math.abs(x) < 0.5));
    assert.ok(energy(mono.slice(-1000)) < 0.001);
  });
  sound.strike(0);
  assert.equal(sound.context.sources.at(-1).buffer, sound.context.sources[0].buffer);
});

test('both pitches follow their bell across portrait and landscape rotations', async () => {
  globalThis.AudioContext = Device;
  const sound = new Sound();
  sound.setPortrait(true);
  assert.equal(sound.context, undefined);
  await sound.unlock();
  const hit = (note) => {
    sound.strike(note);
    return sound.context.sources.at(-1).buffer;
  };
  for (const portrait of [true, false, true]) {
    sound.setPortrait(portrait);
    for (let note = 0; note < 8; note++) {
      const buffer = hit(note);
      const left = energy(buffer.getChannelData(0));
      const right = energy(buffer.getChannelData(1));
      assert.equal(left > right, portrait ? note % 2 === 0 : note < 4);
      sound.setPortrait(portrait);
      assert.equal(hit(note), buffer);
    }
  }
});

test('all 49 semitones have a pitched fundamental and bounded sample storage', async () => {
  globalThis.AudioContext = Device;
  const sound = new Sound();
  await sound.unlock();
  const { sources } = sound.context;
  for (let midi = 48; midi <= 96; midi++) {
    sound.pitch(midi);
    const { buffer, playbackRate, level } = sources.at(-1);
    const speed = playbackRate.value;
    assert.equal(level.value, 0.88);
    const hz = 440 * 2 ** ((midi - 69) / 12);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    const mono = left.map((x, i) => (x + right[i]) / 2);
    assert.ok(amplitude(mono, buffer.sampleRate, hz / speed) > 0.035, 'MIDI ' + midi);
    assert.ok(mono.every((x) => Math.abs(x) < 0.5));
    assert.ok(buffer.duration / speed > 1.7);
    assert.ok(sound.buffers.size <= 12);
    assert.ok(sound.voices.size <= 24);
  }
  for (const bad of [47, 97, 62.5, NaN]) sound.pitch(bad);
  sound.pitch(60, 0);
  sound.pitch(60, 1, 0, 0, 8);
  assert.equal(sources.length, 49);
  assert.equal(sources[0].buffer, sources[1].buffer);
  assert.ok(sources[0].buffer.duration > sources.at(-1).buffer.duration);
});

test('concert pitches retain game timbres while explicit slots relocate the same note', async () => {
  globalThis.AudioContext = Device;
  const sound = new Sound();
  await sound.unlock();
  const { sources } = sound.context;
  for (const [slot, midi] of [60, 62, 64, 65, 67, 69, 71, 72].entries()) {
    sound.strike(slot);
    sound.pitch(midi);
    assert.equal(sources.at(-1).buffer, sources.at(-2).buffer);
  }
  for (const portrait of [false, true]) {
    sound.setPortrait(portrait);
    for (let slot = 0; slot < 8; slot++) {
      sound.pitch(69, 1, 0, 0, slot);
      const { buffer } = sources.at(-1);
      const left = energy(buffer.getChannelData(0));
      const right = energy(buffer.getChannelData(1));
      assert.equal(left > right, portrait ? slot % 2 === 0 : slot < 4);
    }
  }
});

test('an explicit rack position pans both the bell and its reflected tail', async () => {
  globalThis.AudioContext = Device;
  const sound = new Sound();
  await sound.unlock();
  const { sources } = sound.context;
  sound.strike(0);
  for (const pan of [-2, -0.57, 0, 0.35, 2]) {
    sound.pitch(60, 0.9, 0, 0, 0, pan);
    const buffer = sources.at(-1).buffer;
    const left = energy(buffer.getChannelData(0));
    const right = energy(buffer.getChannelData(1));
    const measured = (right - left) / (left + right);
    assert.ok(Math.abs(measured - Math.max(-1, Math.min(1, pan))) < 1e-6);
  }
  sound.strike(0);
  assert.equal(sources.at(-1).buffer, sources[0].buffer);
});

test('the plucked strings stay in tune across four octaves with a short, smooth tail', async () => {
  globalThis.AudioContext = Device;
  const sound = new Sound();
  await sound.unlock();
  for (let midi = 48; midi <= 96; midi++) {
    sound.accompany(midi, 0.42);
    const { buffer, playbackRate } = sound.context.sources.at(-1);
    const left = buffer.getChannelData(0),
      right = buffer.getChannelData(1);
    const mono = left.map((x, i) => (x + right[i]) / 2);
    const hz = (440 * 2 ** ((midi - 69) / 12)) / playbackRate.value;
    const strength = (ratio) => amplitude(mono, buffer.sampleRate, hz * ratio);
    assert.ok(strength(1) > 0.03, 'string fundamental at ' + midi);
    assert.ok(strength(2) > strength(2.76) * 4);
    assert.ok(mono.every((x) => Math.abs(x) < 0.4));
    assert.ok(energy(mono.slice(-1000)) < 0.001);
  }
  assert.equal(sound.strings.size, 9);
  assert.equal(sound.buffers.size, 0);
  assert.equal(sound.voices.size, 24);
});

test('the bass supports the bell without burying it or overloading either channel', async () => {
  globalThis.AudioContext = Device;
  const sound = new Sound();
  await sound.unlock();
  sound.pitch(74, 0.82, 0.125, 1);
  sound.accompany(48, 0.46, 0.125, 0.5);
  const [bell, bass] = sound.context.sources;
  assert.equal(bell.startAt, bass.startAt);
  assert.ok(bass.stopAt > 1.625 && bass.stopAt < 1.85);
  for (const channel of [0, 1]) {
    const first = (voice) =>
      voice.buffer
        .getChannelData(channel)
        .slice(0, 8000)
        .map((x) => x * voice.level.value);
    const ring = first(bell),
      pluck = first(bass);
    const ratio = Math.sqrt(energy(pluck) / energy(ring));
    assert.ok(ratio > 0.2 && ratio < 0.8);
    assert.ok(ring.every((x, i) => Math.abs(x + pluck[i]) < 0.65));
  }
  sound.accompany(60, 4, 0.5);
  const loud = sound.context.sources.at(-1);
  assert.ok(loud.level.value < 0.7);
  sound.hush();
  assert.ok(sound.context.sources.every((source) => source.stopAt < source.startAt));
  sound.accompany(47);
  sound.accompany(97);
  sound.accompany(60, 0);
  sound.mute(true);
  sound.accompany(60);
  assert.equal(sound.context.sources.length, 3);
});

test('lookahead uses the device clock, damps at note-off, and cancels the metronome', async () => {
  globalThis.AudioContext = Device;
  const sound = new Sound();
  await sound.unlock();
  sound.pitch(58, 0.7, 0.125, 0.5);
  sound.click(true, 0.125);
  sound.click(false, 0.625);
  sound.click(false, 1.125);
  const [lead, accent, weak, next] = sound.context.sources;
  assert.equal(lead.startAt, 1.125);
  assert.equal(lead.startAt, accent.startAt);
  assert.deepEqual(lead.level.events[0], [0.7, 1.625]);
  assert.ok(lead.stopAt > 1.925 && lead.stopAt < 2.4);
  assert.equal(weak.startAt, 1.625);
  assert.ok(accent.level.value > weak.level.value);
  assert.ok(accent.buffer.duration < 0.2);
  assert.ok(energy(accent.buffer.getChannelData(0)) > 0);
  assert.equal(weak.buffer, next.buffer);
  assert.notEqual(accent.buffer, weak.buffer);
  sound.hush();
  for (const source of sound.context.sources) {
    assert.ok(source.stopAt < source.startAt);
    assert.ok(source.level.events.every(([value]) => value === 0));
  }
  sound.mute(true);
  sound.click();
  sound.pitch(60);
  assert.equal(sound.context.sources.length, 4);
});

test('a cut releases future strokes too, and unmute only allows fresh hits', async () => {
  globalThis.AudioContext = Device;
  const sound = new Sound();
  await sound.unlock();
  sound.cue('finish');
  const { sources } = sound.context;
  assert.ok(sources.some((s) => s.startAt > 3));
  sound.hush();
  assert.ok(sources.every((s) => s.stopAt > 1 && s.stopAt < 1.05));
  sound.strike(1);
  const count = sources.length;
  sound.mute(true);
  assert.equal(sources.at(-1).stopAt, 1);
  sound.cue('win');
  sound.strike(0);
  assert.equal(sources.length, count);
  sound.mute(false);
  sound.strike(2);
  assert.equal(sources.length, count + 1);
});

test('no Web Audio and delayed device activation both fail quietly', async () => {
  delete globalThis.AudioContext;
  const sound = new Sound();
  assert.equal(await sound.unlock(), false);
  let resume;
  globalThis.webkitAudioContext = class extends Device {
    state = 'suspended';
    resume() {
      return new Promise((resolve) => {
        resume = () => {
          this.state = 'running';
          resolve();
        };
      });
    }
  };
  sound.strike(0);
  sound.hush();
  resume();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(sound.context.sources.length, 0);
  delete globalThis.webkitAudioContext;
});
