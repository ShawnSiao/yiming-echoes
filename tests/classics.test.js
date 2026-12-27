import test from 'node:test';
import assert from 'node:assert/strict';
import { classics } from '../src/classics.js';
import { backing } from '../src/ensemble.js';
import { arrange } from '../src/music.js';
import { parseNotation } from '../src/notation.js';

const scores = new Map(classics.map((song) => [song.id, arrange(song)]));
const excerpt = (score, first, last) =>
  score.bars
    .slice(first - 1, last)
    .flat()
    .map(({ midi, beats }) => ({ midi, beats }));

test('classical settings fit sixteen pitches and every chord starts at its written beat', () => {
  assert.equal(scores.size, 4);
  for (const score of scores.values()) {
    const { id, bars, meter, harmony, attacks, sections } = score;
    const backingBeats = new Set(backing(score).map((event) => event.beat));
    for (const field of ['zh', 'en', 'creditZh', 'creditEn']) assert.ok(score[field].trim(), id);
    assert.ok(new Set(attacks.map((event) => event.midi)).size <= 16, id);
    for (const event of attacks) {
      assert.ok(Number.isInteger(event.midi) && event.midi >= 48 && event.midi <= 96);
      assert.equal(event.mapping[event.slot], event.midi);
    }
    assert.equal(sections[0].bar, 1);
    for (const part of sections) {
      assert.ok(part.zh && part.en && part.from < part.until);
      assert.equal(score.events[part.from].beat, (part.bar - 1) * meter);
    }
    assert.equal(bars.length, harmony.length, id);
    for (const [bar, events] of bars.entries()) {
      assert.equal(
        events.reduce((sum, event) => sum + event.beats, 0),
        meter,
        id,
      );
      const chords = harmony[bar].split(' ');
      assert.equal(meter % chords.length, 0);
      chords.forEach((symbol, i) => {
        const beat = bar * meter + (i * meter) / chords.length;
        assert.equal(backingBeats.has(beat), symbol !== '-', `${id} bar ${bar + 1} chord ${symbol}`);
      });
    }
  }
});

test('Für Elise keeps its pickup, contrasting phrase, second repeat and A-minor close', () => {
  const score = scores.get('elise');
  assert.equal(score.bars.length, 45);
  assert.equal(score.attacks[0].beat, 2);
  assert.deepEqual(excerpt(score, 1, 2), parseNotation("0- 3'/ #2'/ | 3'/ #2'/ 3'/ 7/ 2'/ 1'/", 'C', 3));
  assert.deepEqual(excerpt(score, 2, 8), excerpt(score, 10, 16));
  assert.deepEqual(excerpt(score, 18, 23), excerpt(score, 32, 37));
  assert.deepEqual(excerpt(score, 2, 8), excerpt(score, 38, 44));
  assert.deepEqual(excerpt(score, 45, 45), [{ midi: 69, beats: 3 }]);
});

test('the Canon accelerates over six statements of the ground and lands on D', () => {
  const score = scores.get('canon');
  assert.equal(score.bars.length, 49);
  for (let start = 0; start < 48; start += 8) {
    assert.deepEqual(score.harmony.slice(start, start + 8), ['D', 'A', 'Bm', 'F#m', 'G', 'D', 'G', 'A']);
  }
  assert.deepEqual(
    excerpt(score, 1, 8).map((n) => n.midi),
    [78, 76, 74, 73, 71, 69, 71, 73],
  );
  assert.deepEqual(excerpt(score, 33, 33), parseNotation("5' 3'/ 4'/ 5' 3'/ 4'/", 'D'));
  assert.equal(excerpt(score, 33, 48).length, 112);
  assert.deepEqual(excerpt(score, 49, 49), [{ midi: 74, beats: 4 }]);
});

test('the serenade keeps the fanfare rests, quick turns and answering phrase', () => {
  const score = scores.get('serenade');
  assert.equal(score.bars.length, 18);
  assert.deepEqual(excerpt(score, 1, 2), parseNotation("1' 0/ 5/ 1' 0/ 5/ | 1'/ 5/ 1'/ 3'/ 5' 0", 'G'));
  for (const bar of [6, 8]) assert.equal(score.bars[bar - 1].at(-1).midi, 78);
  assert.equal(excerpt(score, 9, 10).filter((n) => n.beats === 0.25).length, 6);
  assert.deepEqual(excerpt(score, 11, 11), excerpt(score, 15, 15));
  assert.deepEqual(excerpt(score, 16, 16), parseNotation('5/ 4/ 4/ 4/ 4/ 3/ 3/ 3/', 'G'));
  assert.deepEqual(excerpt(score, 18, 18), [{ midi: 67, beats: 4 }]);
});

test('both sixteen-bar strains of the Petzold minuet play twice, including the turn to D', () => {
  const score = scores.get('minuet');
  assert.equal(score.bars.length, 64);
  assert.deepEqual(excerpt(score, 1, 16), excerpt(score, 17, 32));
  assert.deepEqual(excerpt(score, 33, 48), excerpt(score, 49, 64));
  assert.deepEqual(excerpt(score, 36, 36), parseNotation('#4 3/ #4/ 2', 'G', 3));
  assert.deepEqual(
    [16, 40, 64].map((bar) => score.bars[bar - 1].at(-1).midi),
    [67, 74, 67],
  );
});
