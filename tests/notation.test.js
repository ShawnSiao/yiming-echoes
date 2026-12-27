import test from 'node:test';
import assert from 'node:assert/strict';
import { degree, keys, parseNotation, pitchName, tonic } from '../src/notation.js';

test('all twelve major scales transpose with a movable tonic and a high 1', () => {
  assert.equal(keys.length, 12);
  for (const [index, key] of keys.entries()) {
    const root = 60 + index;
    assert.equal(tonic(key), root);
    const scale = parseNotation('1234 | 5678', key);
    assert.deepEqual(
      scale.map((n) => n.midi),
      [0, 2, 4, 5, 7, 9, 11, 12].map((d) => d + root),
    );
    scale.forEach(({ midi, beats }, i) => {
      assert.equal(beats, 1);
      assert.deepEqual(degree(midi, key), { number: (i % 7) + 1, accidental: '', octave: i === 7 ? 1 : 0 });
    });
  }
});

test('letter names follow the key signature and scientific octave numbering', () => {
  assert.equal(tonic('B♭'), 70);
  assert.equal(tonic('F♯'), 66);
  assert.equal(pitchName(60), 'C4');
  assert.equal(pitchName(66), 'F♯4');
  assert.equal(pitchName(66, 'G'), 'F♯4');
  assert.equal(pitchName(70, 'F'), 'B♭4');
  assert.equal(pitchName(71, 'Gb'), 'C♭5');
  assert.equal(pitchName(72, 'C#'), 'B♯4');
  assert.equal(pitchName(null), '—');
  assert.deepEqual(degree(66, 'G'), { number: 7, accidental: '', octave: -1 });
  assert.deepEqual(degree(72), { number: 1, accidental: '', octave: 1 });
  assert.deepEqual(degree(66), { number: 4, accidental: '♯', octave: 0 });
  assert.deepEqual(degree(70), { number: 7, accidental: '♭', octave: 0 });
  assert.deepEqual(degree(null), { number: 0, accidental: '', octave: 0 });
});

test('every displayed degree in the instrument range can be played back in its key', () => {
  for (const key of keys) {
    for (let midi = 48; midi <= 96; midi++) {
      const { number, accidental, octave } = degree(midi, key);
      const marks = (octave < 0 ? ',' : "'").repeat(Math.abs(octave));
      const input = accidental + number + marks;
      assert.equal(parseNotation(input, key)[0].midi, midi, `${input} in ${key}`);
    }
  }
});

test('Chinese punctuation, short notation, accidentals and octave marks can be mixed', () => {
  const score = parseNotation('｜１，、＃４ ♭７ １’｜\n５／５／４。３／８‖');
  assert.deepEqual(score, parseNotation("1, #4 b7 1' | 5/ 5/ 4. 3/ 8"));
  assert.deepEqual(
    score.map((n) => n.midi),
    [48, 66, 70, 72, 67, 67, 65, 64, 72],
  );
  assert.equal(parseNotation('2,,', 'B')[0].midi, 49);
});

test('dots, extensions and rests keep exact quarter-note durations', () => {
  const notes = parseNotation('1/. 2// 3/4/ 0 - | 5—— 0');
  assert.deepEqual(
    notes.map((n) => n.beats),
    [0.75, 0.25, 0.5, 0.5, 2, 3, 1],
  );
  assert.deepEqual(parseNotation('1./ 2// 3/4/ 0- | 5-- 0'), notes);
  assert.equal(notes[4].midi, null);
  assert.equal(notes[6].midi, null);
  assert.deepEqual(parseNotation("1'''---"), [{ midi: 96, beats: 4 }]);
});

test('implicit measures wrap at the meter, and only the last measure gets rest padding', () => {
  const notes = parseNotation('1 2 3 5 6/', 'D', 3);
  assert.deepEqual(notes, parseNotation('123 | 56/ |', 'D', 3));
  assert.deepEqual(notes.at(-1), { midi: null, beats: 1.5 });
  assert.deepEqual(parseNotation('0000'), Array(4).fill({ midi: null, beats: 1 }));
});

test('input errors explain the offending measure in Chinese and English', () => {
  for (const [source, measure] of [
    ['12345 | 6', 1],
    ['123 | 5678', 1],
    ['1234 | 12 3 4-', 2],
    ['1234 123 4-', 2],
    ['1234 | 1 2 9 0', 2],
    ['#0', 1],
    ["0'", 1],
    ['1///', 1],
    ['1,,', 1],
    ["2'''", 1],
    ['-1', 1],
  ]) {
    assert.throws(
      () => parseNotation(source),
      (error) => {
        assert.match(error.zh, new RegExp(`第 ${measure} 小节`));
        assert.match(error.en, new RegExp(`measure ${measure}`, 'i'));
        return true;
      },
      source,
    );
  }
  for (const args of [[' '], ['||'], [null], ['1', 'H'], ['1', 'C', 0]]) {
    assert.throws(
      () => parseNotation(...args),
      (error) => Boolean(error.zh && error.en),
    );
  }
});

test('long scores remain playable up to 4096 events without silent truncation', () => {
  const full = '1234'.repeat(1024);
  assert.equal(parseNotation(full).length, 4096);
  assert.throws(() => parseNotation(full + '5'), /4096/);
});
