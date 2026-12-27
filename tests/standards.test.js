import test from 'node:test';
import assert from 'node:assert/strict';
import { arrange } from '../src/music.js';
import { parseNotation } from '../src/notation.js';
import { standards } from '../src/standards.js';

const scores = new Map(standards.map((song) => [song.id, arrange(song)]));

test('the six bell settings have complete measures, playable phrases and aligned chord changes', () => {
  assert.equal(scores.size, 6);
  for (const score of scores.values()) {
    const { id, bars, attacks, harmony, sections, meter } = score;
    for (const field of ['zh', 'en', 'creditZh', 'creditEn']) assert.ok(score[field].trim(), id);
    assert.equal(harmony.length, bars.length, id);
    assert.equal(sections[0].bar, 1);
    assert.ok(new Set(attacks.map((n) => n.midi)).size <= 16);
    for (const note of attacks) {
      assert.ok(note.midi >= 48 && note.midi <= 96);
      assert.equal(note.mapping[note.slot], note.midi);
    }
    for (const { from, until, zh, en } of sections) {
      assert.ok(zh && en && attacks.some((n) => n.index >= from && n.index < until), id);
    }
    for (const [i, bar] of bars.entries()) {
      assert.equal(
        bar.reduce((sum, n) => sum + n.beats, 0),
        meter,
        id,
      );
      const changes = harmony[i].split(' ');
      assert.equal(meter % changes.length, 0);
      for (const chord of changes) assert.match(chord, /^[A-G][b#]?(m|7|dim)?$/);
    }
  }
});

test('Jingle Bells includes the whole verse and both endings of the refrain', () => {
  const { bars, sections } = scores.get('jingle-bells');
  assert.deepEqual(
    sections.map((s) => s.bar),
    [1, 9, 17, 25],
  );
  assert.equal(bars.length, 32);
  const line = (index) =>
    bars
      .slice(index, index + 2)
      .flat()
      .map(({ midi, beats }) => ({ midi, beats }));
  assert.deepEqual(line(0), parseNotation('5, 3 2 1 | 5,-- 5,/ 5,/'));
  assert.deepEqual(line(16), parseNotation('3 3 3- | 3 3 3-'));
  assert.deepEqual(line(24), line(16));
  assert.deepEqual(line(22), parseNotation('3 2 2 3 | 2- 5-'));
  assert.deepEqual(line(30), parseNotation('5 5 4 2 | 1-- 0'));
});

test('pickups and final pitches survive re-barring and octave changes', () => {
  for (const [id, measures, pickupBeat, closingPitch] of [
    ['amazing-grace', 17, 2, 55],
    ['greensleeves', 33, 2, 64],
    ['auld-lang-syne', 17, 3, 65],
    ['birthday', 9, 2, 65],
    ['saints', 32, 1, 60],
  ]) {
    const { bars, attacks } = scores.get(id);
    assert.equal(bars.length, measures, id);
    assert.equal(attacks[0].beat, pickupBeat, id);
    assert.equal(attacks.at(-1).midi, closingPitch, id);
  }
  const green = scores.get('greensleeves');
  assert.equal(green.meter, 3);
  assert.deepEqual(
    green.bars[14].map((n) => n.midi),
    [63, 61, 63],
  );
  const party = scores.get('birthday').attacks;
  assert.deepEqual(
    party.slice(0, 2).map((n) => n.beats),
    [0.75, 0.25],
  );
  assert.equal(party[14].midi - party[13].midi, 12);
  const saints = scores.get('saints').attacks;
  assert.deepEqual(
    saints.slice(0, 4).map((n) => n.midi),
    [60, 64, 65, 67],
  );
  assert.deepEqual(
    saints
      .filter((n) => n.measure >= 16)
      .slice(0, 4)
      .map((n) => n.midi),
    [72, 76, 77, 79],
  );
});
