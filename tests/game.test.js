import test from 'node:test';
import assert from 'node:assert/strict';
import { levels } from '../src/audio.js';
import { Round, interval, encode, decode } from '../src/score.js';
import { makeRack } from '../src/rack.js';
import { Box3, Vector3, Raycaster } from 'three';

test('every chapter is solvable with three stars without timing pressure', () => {
  for (const song of levels) {
    const round = new Round(song);
    assert.equal(round.stars, 0);
    for (const note of song.notes) assert.ok(round.answer(note));
    assert.ok(round.complete);
    assert.equal(round.stars, 3);
    assert.ok(!round.answer(song.notes[0]));
    assert.equal(round.stars, 3);
  }
});
test('a miss preserves the prefix, replay resets it, and help caps the score', () => {
  const round = new Round(levels[0]);
  round.answer(0);
  assert.equal(round.answer(1), false);
  assert.equal(round.next, 4);
  round.repeat();
  assert.equal(round.next, 0);
  round.answer(2);
  for (const note of levels[0].notes) round.answer(note);
  assert.equal(round.stars, 1);
  const second = new Round(levels[1]);
  second.repeat();
  second.song.notes.forEach((n) => second.answer(n));
  assert.equal(second.stars, 2);
});
test('shared challenges preserve the preview timing and pitches', () => {
  for (let n = 3; n <= 16; n++) {
    const events = Array.from({ length: n }, (_, i) => ({
      note: (i * 5) % 8,
      delay: i ? interval(i * i * 19) : 0,
    }));
    const game = decode(encode(events));
    assert.deepEqual(
      game.notes,
      events.map((e) => e.note),
    );
    assert.deepEqual(
      game.gaps,
      events.map((e) => e.delay),
    );
    assert.ok(game.gaps.slice(1).every((gap) => gap >= 350 && gap <= 1750));
  }
});
test('ignore malformed or overlong challenge URLs', () => {
  for (const s of ['', '11', '1f1f', '0e2e3e', '113591', '1c'.repeat(17), '1c2c3c<script>']) {
    assert.equal(decode(s), null);
  }
});
test('the full and compact racks suspend each bell through a hook', () => {
  for (const [xs, r] of [
    [[-3.55, -1.04, 1.22, 3.25], 5.33],
    [[-1.24, 1.24], 2.58],
  ]) {
    const rack = makeRack(xs, r);
    const bounds = new Box3().setFromObject(rack);
    assert.ok(bounds.max.x < r + 0.5 && bounds.min.x > -r - 0.5);
    for (const x of xs) {
      const ray = new Raycaster(new Vector3(x, 0, 0), new Vector3(0, -1, 0));
      const [hit] = ray.intersectObject(rack);
      assert.ok(hit.distance > 0 && hit.distance < 0.15);
    }
  }
});
