import assert from 'node:assert/strict';
import test from 'node:test';
import { backing } from '../src/ensemble.js';
import { arrange } from '../src/music.js';
import { standards } from '../src/standards.js';

const part = (id, meter, harmony) => backing({ id, meter, harmony, total: meter * harmony.length });

test('unaccompanied music and written rests stay silent', () => {
  assert.deepEqual(backing({ total: 16, meter: 4 }), []);
  assert.deepEqual(part('elise', 3, ['-', '-']), []);
  const notes = part('elise', 3, ['-', 'Am', 'E7', 'Am']);
  assert.deepEqual(
    notes.slice(0, 6).map((n) => n.beat),
    [3, 3.5, 4, 6, 6.5, 7],
  );
  assert.deepEqual(
    notes.slice(0, 6).map((n) => n.midi),
    [57, 64, 69, 52, 59, 62],
  );
});

test('the transposed chord voices include accidentals, sevenths, diminished fifths and inversions', () => {
  const chords = ['B♭', 'F#m', 'G7', 'Cdim', 'Dbmaj7', 'Bbm7', 'C/E', 'F'];
  const notes = part('test', 4, chords);
  const pitches = (bar) => notes.filter((n) => Math.floor(n.beat / 4) === bar).map((n) => n.midi % 12);
  assert.deepEqual(pitches(0), [10, 5, 2, 10]);
  assert.deepEqual(pitches(1), [6, 1, 9, 6]);
  assert.deepEqual(pitches(2), [7, 2, 11, 5]);
  assert.deepEqual(pitches(3), [0, 6, 3, 0]);
  assert.deepEqual(pitches(4), [1, 8, 5, 0]);
  assert.deepEqual(pitches(5), [10, 5, 1, 8]);
  assert.equal(pitches(6)[0], 4);
});

test('the ground bass repeats through the canon as the upper strings grow more active', () => {
  const changes = 'D A Bm F#m G D G A'.split(' ');
  const notes = part('canon', 4, [...changes, ...changes, 'D']);
  const bass = notes.filter((n) => n.beat % 4 === 0).map((n) => n.midi);
  const line = [50, 57, 59, 54, 55, 50, 55, 57];
  assert.deepEqual(bass, [...line, ...line, 50]);
  assert.ok(
    notes.filter((n) => n.beat < 32).length < notes.filter((n) => n.beat >= 32 && n.beat < 64).length,
  );
  assert.equal(notes.at(-1).beat + notes.at(-1).beats, 68);
});

test('minuet, serenade and marching figures leave different spaces for the melody', () => {
  const beats = (id, meter) => [...new Set(part(id, meter, ['G']).map((n) => n.beat))];
  assert.deepEqual(beats('minuet', 3), [0, 1, 2]);
  assert.deepEqual(beats('serenade', 4), [0, 0.5, 2, 2.5]);
  assert.deepEqual(beats('saints', 4), [0, 1.5, 2, 3.5]);
  assert.deepEqual(beats('greensleeves', 6), [0, 1, 2, 3, 4, 5]);
});

test('chord divisions work for uneven beat fractions and silent half measures', () => {
  const notes = part('test', 4, ['D  G   A', '- D']);
  assert.deepEqual(
    notes.slice(0, 4).map((n) => n.beat),
    [0, 4 / 3, 8 / 3, 6],
  );
  assert.ok(notes.slice(0, 3).every((n, i) => n.beat + n.beats <= ((i + 1) * 4) / 3));
});

test('the six folk arrangements observe pickups, every chord boundary and the final release', () => {
  for (const song of standards) {
    const score = arrange(song);
    const notes = backing(score);
    assert.ok(notes.length > 0);
    assert.equal(notes[0].beat, score.attacks[0].beat);
    assert.equal(notes.at(-1).beat + notes.at(-1).beats, score.total);
    for (const [i, n] of notes.entries()) {
      assert.ok(!i || notes[i - 1].beat <= n.beat);
      assert.ok(Number.isInteger(n.midi) && n.midi >= 48 && n.midi <= 96);
      assert.ok(n.velocity > 0 && n.velocity <= 0.5 && n.beats > 0);
    }
    for (const [bar, chord] of song.harmony.entries()) {
      const changes = chord.split(/\s+/);
      const step = song.meter / changes.length;
      changes.forEach((symbol, i) => {
        const start = bar * song.meter + i * step;
        const end = start + step;
        const slice = notes.filter((n) => n.beat >= start && n.beat < end);
        if (symbol !== '-' && end > score.attacks[0].beat) assert.ok(slice.length, song.id + ' ' + symbol);
        assert.ok(slice.every((n) => n.beat + n.beats <= end));
      });
    }
  }
});
