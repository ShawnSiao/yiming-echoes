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
    return { sampleRate, getChannelData: (i) => data[i] };
  }
  createGain() {
    return { ...node, gain: { setValueAtTime() {}, linearRampToValueAtTime() {} } };
  }
  createBufferSource() {
    const source = {
      ...node,
      playbackRate: {},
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
