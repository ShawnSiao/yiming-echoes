import test from 'node:test';
import assert from 'node:assert/strict';
import { backing } from '../src/ensemble.js';
import { readMidi } from '../src/import-midi.js';
import { toMidi } from '../src/midi.js';
import { toPerformance } from '../src/music.js';
import { prepare, songs } from '../src/program.js';
import { Transport } from '../src/transport.js';
import { soundPosition } from '../src/voicing.js';

test('all seventeen scores fit a fixed rack and prepare the written accompaniment', () => {
  assert.equal(songs.length, 17);
  assert.equal(new Set(songs.map((song) => song.id)).size, songs.length);
  for (const score of songs) {
    const { id, tuning, attacks, accompaniment, accentMap } = score;
    assert.ok([8, 12, 16, 18].includes(tuning.length), id);
    assert.deepEqual(
      tuning,
      [...new Set(tuning)].sort((a, b) => a - b),
      id,
    );
    assert.ok(tuning[0] >= 48 && tuning.at(-1) <= 96, id);
    for (const { midi, base, mapping, slot } of attacks) {
      // Identify each pan position by its rack index, even across changes of octave.
      const position = soundPosition(midi, base, tuning, (index) => index);
      assert.equal(tuning[position.pan], midi, id);
      assert.equal(mapping[slot], midi, id);
      assert.equal(position.slot, slot, id);
    }
    assert.equal(accompaniment.length > 0, id !== 'ming', id);
    assert.deepEqual(accompaniment, backing(score), id);
    assert.deepEqual([...accentMap.values()].flat(), accompaniment, id);
    for (const [beat, notes] of accentMap) {
      for (const note of notes) {
        assert.equal(note.beat, beat, id);
        assert.ok(note.beats > 0 && beat >= 0 && beat + note.beats <= score.total, id);
      }
    }
  }
});

// A MIDI retrigger closes the previous note of that pitch on its own channel.
// The importer snaps both endpoints to sixteenths, not the gate in isolation.
function importedBacking(events) {
  const next = new Map();
  const snap = (beat) => Math.round(beat * 4) / 4;
  return events
    .toReversed()
    .map(({ midi, beat, beats, velocity }) => {
      const release = Math.min(beat + beats, next.get(midi) ?? Infinity);
      next.set(midi, beat);
      return {
        midi,
        beat: snap(beat),
        beats: Math.max(0.25, snap(release) - snap(beat)),
        velocity: Math.round(velocity * 127) / 127,
      };
    })
    .sort((a, b) => a.beat - b.beat || a.midi - b.midi);
}

test('solo and ensemble MIDI round trips preserve keys, bell positions, attacks, gates and rests', () => {
  for (const score of songs) {
    const { id, bpm, meter, key, total } = score;
    const melody = toPerformance(score, bpm);
    for (const strings of [[], score.accompaniment]) {
      const bytes = toMidi(melody, bpm, score, strings);
      const { tracks, selected, song } = readMidi(bytes, id);
      const result = prepare(song);
      assert.equal(bytes[9], strings.length ? 1 : 0, id);
      assert.equal(tracks.length, strings.length ? 2 : 1, id);
      assert.equal(selected, 0, id);
      assert.equal(result.key, key, id);
      assert.equal(result.bpm, bpm, id);
      assert.equal(result.meter, meter, id);
      assert.equal(result.total, total, id);
      assert.deepEqual(result.tuning, score.tuning, id);
      assert.deepEqual(toPerformance(result, bpm), melody, id);
      assert.deepEqual(result.accompaniment, importedBacking(strings), id);
    }
  }
});

test('the demo schedules both parts on one clock and Solo keeps every melody attack without backing', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'] });
  t.mock.method(performance, 'now', Date.now);
  for (const score of songs) {
    const { id, attacks, tuning, total, bpm } = score;
    const ms = 60000 / bpm;
    for (const ensemble of [true, false]) {
      const bells = [],
        strings = [],
        flashes = [],
        finished = [];
      const record = (output) => (midi, velocity, delay, duration, slot, pan) => {
        output.push({
          midi,
          velocity,
          time: performance.now() + delay * 1000,
          duration: duration * 1000,
          slot,
          pan,
        });
      };
      const sound = { unlock() {}, hush() {}, pitch: record(bells), accompany: record(strings) };
      const transport = new Transport(
        sound,
        () => {},
        (event) => flashes.push(event.midi),
        (mode) => finished.push(mode),
      );
      transport.load(score);
      transport.pan = (midi) => soundPosition(midi, 60, tuning, (index) => index).pan;
      transport.ensemble = ensemble;
      transport.schedule('demo', 0);
      const start = transport.zero;
      while (Date.now() < start + total * ms + 25) t.mock.timers.tick(18);
      assert.deepEqual(finished, ['demo'], id);
      assert.deepEqual(
        flashes,
        attacks.map((note) => note.midi),
        id,
      );
      for (const [actual, expected] of [
        [bells, attacks],
        [strings, ensemble ? score.accompaniment : []],
      ]) {
        assert.equal(actual.length, expected.length, id);
        for (const [i, { midi, beat, beats, velocity }] of expected.entries()) {
          const note = actual[i];
          const context = `${id} ${actual === bells ? 'bell' : 'backing'} at beat ${beat}`;
          assert.equal(note.midi, midi, context);
          assert.ok(Math.abs(note.time - start - beat * ms) < 0.01, context);
          assert.ok(Math.abs(note.duration - beats * ms) < 0.01, context);
          if (actual === bells) {
            assert.equal(tuning[note.pan], midi, context);
            assert.equal(note.slot, attacks[i].slot, context);
          } else assert.equal(note.velocity, velocity, context);
        }
      }
    }
  }
});
