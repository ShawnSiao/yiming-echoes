import test from 'node:test';
import assert from 'node:assert/strict';
import { arrange } from '../src/music.js';
import { repertoire } from '../src/repertoire.js';

const songs = new Map(repertoire.map((song) => [song.id, arrange(song)]));
const pitches = (events) => events.map((event) => event.midi);
const music = (bars) => bars.flat().map(({ midi, beats }) => [midi, beats]);

test('each bilingual score has full measures, ordered sections and playable strikes', () => {
  assert.equal(songs.size, repertoire.length);
  assert.equal(repertoire[0].id, 'jasmine');
  for (const song of songs.values()) {
    assert.match(song.id, /^[a-z]+(-[a-z]+)*$/);
    for (const field of ['zh', 'en', 'creditZh', 'creditEn']) assert.ok(song[field].trim());
    assert.ok([2, 3, 4].includes(song.meter) && song.bpm > 0);
    assert.equal(song.sections[0].bar, 1);
    for (const part of song.sections) {
      assert.ok(part.en && part.zh && part.until > part.from);
      assert.equal(song.events[part.from].beat, (part.bar - 1) * song.meter);
    }
    for (const bar of song.bars) {
      assert.equal(
        bar.reduce((sum, event) => sum + event.beats, 0),
        song.meter,
        song.id,
      );
      for (const { beats, midi, mapping, slot } of bar) {
        assert.ok(beats > 0);
        if (midi === null) continue;
        assert.ok(Number.isInteger(midi) && midi >= 48 && midi <= 96);
        assert.equal(mapping[slot], midi);
      }
    }
  }
});

test('Jasmine Flower keeps all seven phrases, the octave descent and the final silence', () => {
  const { bars, attacks } = songs.get('jasmine');
  assert.equal(bars.length, 14);
  assert.equal(attacks.length, 67);
  assert.deepEqual(music(bars.slice(0, 2)), music(bars.slice(2, 4)));
  const cadences = bars.filter((_, i) => i % 2).map((bar) => bar.findLast((n) => n.midi !== null).midi);
  assert.deepEqual(cadences, [67, 67, 67, 60, 67, 60, 55]);
  assert.deepEqual(music(bars.slice(-1)), [
    [55, 2],
    [null, 2],
  ]);
});

test('Twinkle has six seven-note lines and Frère Jacques answers all four calls', () => {
  const { bars, attacks } = songs.get('twinkle');
  assert.equal(attacks.length, 42);
  assert.equal(bars.length, 12);
  assert.deepEqual(music(bars.slice(0, 4)), music(bars.slice(-4)));
  assert.deepEqual(pitches(bars.slice(4, 6).flat()), [67, 67, 65, 65, 64, 64, 62]);
  assert.deepEqual(music(bars.slice(4, 6)), music(bars.slice(6, 8)));
  const round = songs.get('frere-jacques');
  assert.equal(round.bars.length, 16);
  for (let i = 0; i < 16; i += 4) {
    assert.deepEqual(music(round.bars.slice(i, i + 2)), music(round.bars.slice(i + 2, i + 4)));
  }
});

test('Ode to Joy plays the low dominant and full eight-bar repeat before closing on D', () => {
  const { bars } = songs.get('ode-to-joy');
  assert.equal(bars.length, 24);
  assert.deepEqual(music(bars.slice(11, 12)), [
    [62, 1],
    [64, 1],
    [57, 2],
  ]);
  assert.deepEqual(music(bars.slice(8, 16)), music(bars.slice(16)));
  assert.deepEqual(music(bars.slice(-1)), [
    [64, 1.5],
    [62, 0.5],
    [62, 2],
  ]);
});

test('originals retain the pentatonic triple meter and the chromatic verse-chorus form', () => {
  const river = songs.get('river-lanterns');
  assert.equal(river.bars.length, 32);
  assert.equal(river.meter, 3);
  assert.deepEqual(new Set(pitches(river.attacks).map((n) => n % 12)), new Set([2, 4, 6, 9, 11]));
  const train = songs.get('last-train');
  assert.equal(train.bars.length, 40);
  assert.deepEqual(
    train.sections.map((s) => s.bar),
    [1, 5, 13, 21, 29, 37],
  );
  const notes = pitches(train.attacks);
  assert.ok(notes.includes(66) && notes.includes(70)); // F sharp and B flat
  assert.ok(Math.max(...notes) - Math.min(...notes) >= 24);
  assert.deepEqual(music(train.bars.slice(12, 16)), music(train.bars.slice(28, 32)));
  assert.notDeepEqual(music(train.bars.slice(16, 20)), music(train.bars.slice(32, 36)));
});
