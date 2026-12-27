import assert from 'node:assert/strict';
import test from 'node:test';
import { toMidi } from '../src/midi.js';

// Read the exported track independently, checking byte lengths and every status.
function readTrack(file) {
  assert.ok(file instanceof Uint8Array);
  const bytes = Buffer.from(file);
  assert.equal(bytes.toString('ascii', 0, 4), 'MThd');
  assert.equal(bytes.readUInt32BE(4), 6);
  assert.equal(bytes.readUInt16BE(8), 0);
  assert.equal(bytes.readUInt16BE(10), 1);
  const ppq = bytes.readUInt16BE(12);
  assert.equal(ppq, 480);
  assert.equal(bytes.toString('ascii', 14, 18), 'MTrk');
  assert.equal(bytes.readUInt32BE(18), bytes.length - 22);
  assert.deepEqual([...bytes.subarray(22, 26)], [0, 0xff, 0x51, 3]);
  const tempo = bytes.readUIntBE(26, 3);
  assert.deepEqual([...bytes.subarray(29, 32)], [0, 0xc0, 14]);
  let index = 32,
    tick = 0;
  const notes = [];
  while (index < bytes.length - 4) {
    let delta = 0,
      count = 0,
      byte;
    do {
      byte = bytes[index++];
      delta = delta * 128 + (byte & 127);
      assert.ok(++count <= 4);
    } while (byte & 128);
    tick += delta;
    const status = bytes[index++],
      pitch = bytes[index++],
      velocity = bytes[index++];
    assert.ok(status === 0x90 || status === 0x80);
    assert.ok(pitch < 128 && velocity < 128);
    if (status === 0x90) assert.ok(velocity > 0);
    notes.push([tick, status === 0x90 ? pitch : -pitch]);
  }
  assert.deepEqual([...bytes.subarray(index)], [0, 0xff, 0x2f, 0]);
  return { tempo, ppq, notes };
}

test('format 0 keeps leading silence, chords, explicit lengths and default half seconds', () => {
  const { tempo, notes } = readTrack(
    toMidi([
      { midi: 48, time: 125, duration: 625 },
      { midi: 96, time: 125 },
      { midi: 72, time: 750, duration: 125 },
    ]),
  );
  assert.equal(tempo, 625000);
  assert.deepEqual(notes, [
    [96, 48],
    [96, 96],
    [480, -96],
    [576, -48],
    [576, 72],
    [672, -72],
  ]);
});

test('a retrigger closes the old note first and leaves other bells ringing', () => {
  const { notes } = readTrack(
    toMidi(
      [
        { midi: 60, time: 0 },
        { midi: 67, time: 0, duration: 1000 },
        { midi: 60, time: 250, duration: 100 },
        { midi: 60, time: 250, duration: 500 },
      ],
      120,
    ),
  );
  assert.deepEqual(notes, [
    [0, 60],
    [0, 67],
    [240, -60],
    [240, 60],
    [720, -60],
    [960, -67],
  ]);
});

test('full-length export preserves absolute timing at a fractional tempo', () => {
  const events = Array.from({ length: 4096 }, (_, i) => ({ time: i * 171.63, midi: 60 + (i % 12) }));
  const { notes, ppq, tempo } = readTrack(toMidi(events, 113.25));
  assert.equal(notes.length, 8192);
  assert.equal(tempo, Math.round(60_000_000 / 113.25));
  const attacks = notes.filter(([, pitch]) => pitch > 0);
  assert.equal(attacks.length, events.length);
  attacks.forEach(([tick, pitch], i) => {
    assert.equal(pitch, events[i].midi);
    assert.ok(Math.abs((tick * tempo) / ppq / 1000 - events[i].time) <= tempo / ppq / 2000 + 1e-9);
  });
});

test('large deltas use four-byte VLQ and short taps last at least one tick', () => {
  const { notes } = readTrack(toMidi([{ time: 3_000_000, midi: 60, duration: 0 }], 120));
  assert.deepEqual(notes, [
    [2880000, 60],
    [2880001, -60],
  ]);
  assert.deepEqual(readTrack(toMidi([])).notes, []);
});

test('reject malformed pitches, timings, tempo and oversized takes', () => {
  for (const midi of [47, 97, 60.5]) assert.throws(() => toMidi([{ midi, time: 0 }]), RangeError);
  const first = { midi: 60, time: 1 };
  assert.throws(() => toMidi([first, { midi: 60, time: 0 }]), RangeError);
  assert.throws(() => toMidi([{ ...first, duration: -1 }]), RangeError);
  assert.throws(() => toMidi([{ ...first, time: 1e10 }]), RangeError);
  assert.throws(() => toMidi([first], 0), RangeError);
  assert.throws(() => toMidi(Array(4097).fill(first)), RangeError);
});

test('written scores keep their meter and the silence after the last note', () => {
  const bytes = toMidi([{ time: 0, midi: 62, duration: 500 }], 120, { meter: 3, total: 3 });
  assert.deepEqual([...bytes.slice(32, 40)], [0, 255, 88, 4, 3, 2, 24, 8]);
  // Two quarter rests = 960 ticks between release and End of Track.
  assert.deepEqual([...bytes.slice(-5)], [0x87, 0x40, 255, 47, 0]);
});
