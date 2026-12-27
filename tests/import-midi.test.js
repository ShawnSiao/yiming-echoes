import test from 'node:test';
import assert from 'node:assert/strict';
import { readMidi } from '../src/import-midi.js';
import { toMidi } from '../src/midi.js';
import { arrange, toPerformance } from '../src/music.js';
import { standards } from '../src/standards.js';

// Small independent SMF fixtures at 96 ticks per quarter, including events
// the in-game exporter does not currently write.
function file(tracks, format = tracks.length === 1 ? 0 : 1, division = 96) {
  const header = [77, 84, 104, 100, 0, 0, 0, 6, 0, format, 0, tracks.length, division >> 8, division & 255];
  const chunks = tracks.flatMap((track) => {
    const size = track.length + 4;
    return [77, 84, 114, 107, 0, size >> 16, (size >> 8) & 255, size & 255, ...track, 0, 255, 47, 0];
  });
  return new Uint8Array([...header, ...chunks]);
}

const songName = (name) => {
  const text = new TextEncoder().encode(name);
  return [0, 255, 3, text.length, ...text];
};
const bilingual = (error) => Boolean(error.zh && error.en && error.message === error.zh);

test('toMidi round trips every attack, duration and closing rest in all six settings', () => {
  for (const setting of standards) {
    const score = arrange(setting);
    const events = toPerformance(score, score.bpm);
    const { song, tracks, selected } = readMidi(toMidi(events, score.bpm, score), score.zh);
    assert.equal(song.id, 'imported');
    assert.equal(song.zh, score.zh);
    assert.equal(song.en, score.zh);
    assert.equal(song.meter, score.meter);
    assert.equal(song.bpm, score.bpm);
    assert.equal(song.key, score.key);
    assert.deepEqual(tracks, [{ index: 0, name: 'Bell melody' }]);
    assert.equal(selected, 0);
    assert.deepEqual(song.accompaniment, []);
    const imported = arrange(song);
    assert.equal(imported.total, score.total);
    assert.deepEqual(toPerformance(imported, song.bpm), events);
  }
});

test('format 1 keeps the conductor settings, original track numbers and non-drum backing', () => {
  const conductor = [
    0,
    255,
    81,
    3,
    11,
    113,
    176, // 750,000 µs, 80 BPM
    0,
    255,
    88,
    4,
    6,
    3,
    24,
    8, // 6/8 occupies three quarters
    0,
    255,
    89,
    2,
    254,
    1, // G minor, two flats
    96,
    255,
    81,
    3,
    7,
    161,
    32, // subsequent tempo change ignored
  ];
  const bass = [...songName('Bass'), 0, 145, 36, 64, 130, 32, 129, 36, 0];
  const melody = [
    ...songName('主旋律'),
    0,
    192,
    14,
    0,
    208,
    8,
    0,
    240,
    3,
    1,
    2,
    247, // program, pressure and SysEx
    0,
    144,
    95,
    72,
    0,
    105,
    110, // running status, highest note folds to 93
    96,
    95,
    0,
    0,
    105,
    0, // note-on with zero velocity releases both
    0,
    60,
    100,
    96,
    128,
    60,
    0,
    0,
    153,
    42,
    64,
    24,
    137,
    42,
    0, // mixed percussion
  ];
  const drums = [0, 153, 35, 127, 96, 137, 35, 0];
  const bytes = file([conductor, bass, melody, drums]);
  const { selected, tracks, song } = readMidi(bytes);
  assert.equal(selected, 2);
  assert.deepEqual(tracks, [
    { index: 1, name: 'Bass' },
    { index: 2, name: '主旋律' },
  ]);
  assert.equal(song.bpm, 80);
  assert.equal(song.meter, 3);
  assert.equal(song.key, 'Bb');
  assert.deepEqual(song.notes, [
    { midi: 93, beats: 1 },
    { midi: 60, beats: 1 },
    { midi: null, beats: 1 },
  ]);
  assert.deepEqual(song.accompaniment, [
    { midi: 48, beat: 0, beats: 3, velocity: 64 / 127 },
    { midi: 95, beat: 0, beats: 1, velocity: 72 / 127 },
  ]);
  const other = readMidi(bytes, 'Bass practice', 1);
  assert.deepEqual(other.song.notes, [{ midi: 48, beats: 3 }]);
  assert.deepEqual(
    other.song.accompaniment.map((n) => n.midi),
    [93, 95, 60],
  );
  assert.throws(() => readMidi(bytes, 'Drums', 3), bilingual);
});

test('ensemble exports keep simultaneous bell and string unisons on separate tracks', () => {
  const melody = [
    { midi: 60, time: 500, duration: 500 },
    { midi: 67, time: 1000, duration: 1000 },
  ];
  const backing = [
    { midi: 48, beat: 0, beats: 2, velocity: 40 / 127 },
    { midi: 60, beat: 1, beats: 1.5, velocity: 52 / 127 },
  ];
  const bytes = toMidi(melody, 120, { meter: 4, total: 4 }, backing);
  const { song, tracks, selected } = readMidi(bytes);
  assert.equal(selected, 0);
  assert.equal(tracks.length, 2);
  assert.deepEqual(toPerformance(arrange(song), song.bpm), melody);
  assert.deepEqual(song.accompaniment, backing);
});

test('onsets snap to sixteenths and a sustained note across a barline only prompts one strike', () => {
  const bytes = toMidi(
    [
      { midi: 62, time: 1500, duration: 2200 },
      { midi: 67, time: 3130, duration: 190 },
      { midi: 55, time: 3500, duration: 0 },
    ],
    120,
    { meter: 4, total: 12 },
  );
  const score = arrange(readMidi(bytes).song);
  assert.deepEqual(
    score.attacks.map((n) => [n.midi, n.beat, n.beats]),
    [
      [62, 3, 1],
      [67, 6.25, 0.5],
      [55, 7, 0.25],
    ],
  );
  assert.equal(score.bars.length, 3);
  for (const bar of score.bars)
    assert.equal(
      bar.reduce((n, event) => n + event.beats, 0),
      4,
    );
});

test('a polyphonic recording uses only one guide note per onset and retains other voices', () => {
  const recorded = toMidi(
    [
      { time: 0, midi: 60, duration: 1000 },
      { time: 0, midi: 72, duration: 1000 },
      { time: 0, midi: 67, duration: 1000 },
      { time: 260, midi: 76, duration: 1000 },
    ],
    120,
  );
  const { song } = readMidi(recorded);
  assert.equal(song.zh, 'My MIDI');
  assert.equal(song.key, 'C');
  assert.equal(song.meter, 4);
  assert.deepEqual(song.notes, [
    { midi: 72, beats: 0.5 },
    { midi: 76, beats: 2 },
    { midi: null, beats: 1.5 },
  ]);
  assert.deepEqual(
    song.accompaniment.map((n) => [n.midi, n.beats]),
    [
      [60, 2],
      [67, 2],
    ],
  );
});

test('512 bars and 4096 melody strikes fit, oversized files and long silences are rejected', () => {
  const take = Array.from({ length: 4096 }, (_, i) => ({ time: i * 250, midi: 60, duration: 250 }));
  const score = arrange(readMidi(toMidi(take, 120)).song);
  assert.equal(score.bars.length, 512);
  assert.equal(score.attacks.length, 4096);
  assert.equal(score.sections.length, 64);
  const tooMany = Array.from({ length: 4097 }, () => [24, 144, 60, 64]).flat();
  assert.throws(() => readMidi(file([tooMany])), bilingual);
  assert.throws(() => readMidi(toMidi([{ time: 1024000, midi: 60 }], 120)), bilingual);
  assert.throws(() => readMidi(new Uint8Array(2 * 1024 * 1024 + 1)), bilingual);
});

test('malformed, empty, percussion-only, asynchronous and timecode inputs give bilingual errors', () => {
  const note = [0, 144, 60, 64, 96, 128, 60, 0];
  for (const bytes of [
    null,
    new Uint8Array(),
    new Uint8Array([1, 2, 3, 4]),
    file([note]).slice(0, -1),
    file([[]]),
    file([[0, 153, 42, 100]]),
    file([note], 2),
    file([note], 1, 0xe728),
    file([[0, 255, 81, 3, 0, 0, 0, ...note]]),
    file([[0, 240, 127, ...note]]),
    file([[0, 60, 127]]),
    file([[0, 144, 60, 250]]),
    file([[128, 128, 128, 128, ...note]]),
  ])
    assert.throws(() => readMidi(bytes), bilingual);
});
