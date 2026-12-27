import test from 'node:test';
import assert from 'node:assert/strict';
import { arrange, BeatJudge, keyboardFor, ming, sectionAt, spanOf, toPerformance } from '../src/music.js';
import { parseNotation } from '../src/notation.js';
import { repertoire } from '../src/repertoire.js';
import { Transport } from '../src/transport.js';

const scores = [...repertoire, ming].map(arrange);
const custom = (text) =>
  arrange({
    notes: parseNotation(text),
    meter: 4,
    bpm: 120,
    sections: [{ bar: 1 }, { bar: 2 }],
  });

// Drive the same interval and high-resolution clock used by the app. Small
// ticks let the scheduler queue its sounds ahead of their audible start.
function clock(t) {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'] });
  t.mock.method(performance, 'now', Date.now);
  return (time) => {
    const target = Math.round(time);
    assert.ok(target >= Date.now());
    while (Date.now() < target) t.mock.timers.tick(Math.min(9, target - Date.now()));
  };
}

function player(score) {
  const sounds = [],
    clicks = [],
    pulses = [],
    finished = [];
  const sound = {
    unlock() {},
    hush() {},
    pitch(midi, velocity, delay, duration, slot) {
      sounds.push({ midi, time: performance.now() + delay * 1000, duration: duration * 1000, slot });
    },
    click(strong, delay) {
      clicks.push({ strong, time: performance.now() + delay * 1000 });
    },
  };
  const transport = new Transport(
    sound,
    () => {},
    (note) => pulses.push(note.midi),
    (mode) => finished.push(mode),
  );
  transport.load(score);
  return { transport, sounds, clicks, pulses, finished };
}

test('all seven scores can be followed on the eight displayed targets, including after a wrong note', () => {
  assert.equal(scores.length, 7);
  for (const score of scores) {
    const { transport, finished } = player(score);
    const expected = score.notes.filter((n) => n.midi !== null);
    const start = transport.cursor;
    assert.equal(transport.answer(expected[0].midi + 1), false);
    assert.equal(transport.cursor, start);
    for (const [order, { midi }] of expected.entries()) {
      assert.equal(transport.mode, 'guide', score.id);
      const { mapping, slot } = transport.current;
      assert.equal(mapping.length, 8);
      assert.equal(mapping[slot], midi, `${score.id} note ${order + 1}`);
      assert.ok(transport.answer(mapping[slot]));
    }
    assert.equal(transport.wrongs, 1);
    assert.equal(transport.mode, 'finished');
    assert.deepEqual(finished, ['guide']);
    transport.seek(0);
    assert.equal(transport.wrongs, 0);
    assert.equal(transport.current.midi, expected[0].midi);
  }
});

test('the Ming score has six independently addressable eight-bar movements', () => {
  const score = arrange(ming);
  assert.equal(score.sections.length, 6);
  assert.equal(score.attacks.length, 192);
  assert.deepEqual(
    new Set(score.attacks.map((n) => n.lu)),
    new Set(['黄钟', '太簇', '仲吕', '林钟', '南吕', '清黄']),
  );
  for (const [i, section] of score.sections.entries()) {
    const from = i * 32,
      until = from + 32;
    assert.deepEqual(spanOf(score, section), { from, until, start: from, end: until });
    assert.equal(sectionAt(score, from), section);
    assert.equal(sectionAt(score, until - 1), section);
  }
});

test('a shared C stays on its current rack and accidentals retune just one target', () => {
  for (const base of [48, 60, 72, 84]) {
    const natural = keyboardFor(base, base).mapping;
    assert.equal(keyboardFor(base + 12, base).slot, 7);
    for (let midi = 48; midi <= 96; midi++) {
      const layout = keyboardFor(midi, base);
      assert.equal(layout.mapping[layout.slot], midi);
      assert.equal(new Set(layout.mapping).size, 8);
      if (midi < base || midi > base + 12) continue;
      assert.equal(layout.base, base);
      const expected = natural.slice();
      expected[layout.slot] = midi;
      assert.deepEqual(layout.mapping, expected);
    }
  }
});

test('custom scores skip rests for practice but retain their time and note lengths in performance', () => {
  const score = custom("0 1, #4/ b7/ 0 | 1''' 0 2/");
  assert.deepEqual(toPerformance(score, 120), [
    { midi: 48, time: 500, duration: 500 },
    { midi: 66, time: 1000, duration: 250 },
    { midi: 70, time: 1250, duration: 250 },
    { midi: 96, time: 2000, duration: 500 },
    { midi: 62, time: 3000, duration: 250 },
  ]);
  const { transport, finished } = player(score);
  transport.setLoop(score.sections[0]);
  for (const midi of [48, 66, 70, 48, 66, 70]) {
    assert.equal(transport.current.midi, midi);
    assert.ok(transport.answer(midi));
  }
  assert.deepEqual(finished, []);
  transport.seek(score.sections[1].from);
  assert.equal(transport.loop, null);
  assert.ok(transport.answer(96));
  assert.ok(transport.answer(62));
  assert.deepEqual(finished, ['guide']);
});

test('rhythm scoring distinguishes early input, wrong pitch and missed notes at different tempos', () => {
  const notes = [
    { beat: 1, midi: 60 },
    { beat: 2, midi: 62 },
    { beat: 3, midi: 64 },
  ];
  for (const [bpm, inside, outside] of [
    [60, 0.18, 0.2],
    [180, 0.33, 0.35],
  ]) {
    const judge = new BeatJudge(notes, bpm);
    assert.equal(judge.play(1 - outside, 60), false);
    assert.equal(judge.play(1, 61), false);
    assert.ok(judge.play(1 + inside, 60));
    judge.expire(2 + outside);
    assert.ok(judge.play(3 - inside, 64));
    assert.equal(judge.hits, 2);
    assert.equal(judge.missed, 1);
    assert.equal(judge.wrong, 2);
    assert.equal(judge.accuracy, 40);
  }
});

test('every demo queues the written pitches, durations and visual cues without accumulating drift', (t) => {
  const advanceTo = clock(t);
  for (const score of scores) {
    const { transport, sounds, clicks, pulses, finished } = player(score);
    transport.schedule('demo', 0);
    const start = sounds[0].time;
    advanceTo(start + (score.total * 60000) / score.bpm + 25);
    const expected = toPerformance(score, score.bpm);
    assert.equal(sounds.length, expected.length, score.id);
    for (const [i, note] of expected.entries()) {
      assert.equal(sounds[i].midi, note.midi);
      assert.equal(sounds[i].slot, score.attacks[i].slot);
      assert.ok(Math.abs(sounds[i].time - start - note.time) < 0.01, score.id);
      assert.ok(Math.abs(sounds[i].duration - note.duration) < 0.01);
    }
    assert.deepEqual(
      pulses,
      expected.map((n) => n.midi),
    );
    assert.deepEqual(clicks, []);
    assert.deepEqual(finished, ['demo']);
  }
});

test('rhythm has one full count-in, includes rests, scores strikes, and never auto-plays notes', (t) => {
  const advanceTo = clock(t);
  const score = custom('0 1 2/ 3/ 4 | 0- 5 0');
  const { transport, sounds, clicks, finished } = player(score);
  transport.schedule('rhythm', 0);
  const firstClick = clicks[0].time;
  for (const { midi, time } of toPerformance(score, score.bpm)) {
    advanceTo(firstClick + 2000 + time);
    assert.ok(transport.answer(midi));
  }
  advanceTo(firstClick + 6040);
  assert.equal(transport.judge.hits, 5);
  assert.equal(transport.judge.accuracy, 100);
  assert.deepEqual(
    clicks.map((c) => Math.round(c.time - firstClick)),
    Array.from({ length: 12 }, (_, i) => 500 * i),
  );
  assert.deepEqual(
    clicks.filter((c) => c.strong).map((c) => Math.round(c.time - firstClick)),
    [0, 2000, 4000],
  );
  assert.deepEqual(sounds, []);
  assert.deepEqual(finished, ['rhythm']);
});

test('selecting the closing rest of Jasmine Flower allows the last strike to finish practice', () => {
  const score = scores.find((s) => s.id === 'jasmine');
  const { transport, finished } = player(score);
  transport.seek(score.events.length - 1);
  assert.equal(transport.current.midi, 55);
  assert.ok(transport.answer(55));
  assert.deepEqual(finished, ['guide']);
});

test('each demo loop keeps its opening rest, stays in its section and starts on time', (t) => {
  const advanceTo = clock(t);
  const score = custom('0 1 2 3 | 4 5 6 0');
  const { transport, sounds, finished } = player(score);
  transport.setLoop(score.sections[0]);
  transport.schedule('demo', transport.range.start);
  advanceTo(5900);
  assert.deepEqual(
    sounds.map((n) => n.midi),
    [60, 62, 64, 60, 62, 64, 60, 62, 64],
  );
  const times = sounds.map((n) => Math.round(n.time - sounds[0].time));
  assert.deepEqual(times, [0, 500, 1000, 2000, 2500, 3000, 4000, 4500, 5000]);
  assert.deepEqual(finished, []);
  transport.stop();
  advanceTo(10000);
  assert.equal(sounds.length, 9);
});

test('pausing and resuming rhythm preserves the beat, hits and errors without another count-in', (t) => {
  const advanceTo = clock(t);
  const score = custom('0 1 2 3 | 4 5 6 0');
  const { transport, clicks, finished } = player(score);
  transport.schedule('rhythm', 0);
  advanceTo(clicks[0].time + 2500);
  assert.equal(transport.answer(61), false);
  assert.ok(transport.answer(60));
  advanceTo(clicks[0].time + 2600);
  const beat = transport.beat;
  transport.pause();
  const count = clicks.length;
  advanceTo(Date.now() + 5000);
  assert.equal(transport.mode, 'paused');
  assert.equal(clicks.length, count);
  assert.deepEqual(finished, []);
  transport.schedule('rhythm');
  assert.ok(Math.abs(transport.beat - beat) < 0.2);
  assert.equal(transport.judge.hits, 1);
  assert.equal(transport.judge.wrong, 1);
  advanceTo(Date.now() + (2 - transport.beat) * 500);
  assert.ok(transport.answer(62));
  advanceTo(Date.now() + 3100);
  assert.equal(transport.judge.hits, 2);
  assert.equal(transport.judge.missed, 4);
  assert.equal(transport.judge.accuracy, 29);
  assert.deepEqual(finished, ['rhythm']);
});

test('sixteenth notes tolerate a missed attack without treating chords as consecutive correct notes', () => {
  const phrase = Array.from({ length: 8 }, (_, i) => ({ beat: i / 4, midi: 60 + i }));
  const judge = new BeatJudge(phrase, 120);
  for (let i = 1; i < 8; i++) assert.ok(judge.play(i / 4, 60 + i));
  assert.equal(judge.missed, 1);
  const chords = new BeatJudge(phrase, 120);
  for (let i = 0; i < 8; i += 2) {
    assert.ok(chords.play(i / 4, 60 + i));
    assert.equal(chords.play(i / 4, 61 + i), false);
  }
  assert.equal(chords.hits, 4);
});

test('a silent opening section cannot trap the player in Follow', () => {
  const score = custom('0--- | 1 2 3 4');
  const { transport } = player(score);
  transport.setLoop(score.sections[0]);
  assert.equal(transport.loop, null);
  assert.equal(transport.current.midi, 60);
});
