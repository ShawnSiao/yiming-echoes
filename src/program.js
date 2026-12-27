import { classics } from './classics.js';
import { arrange, ming } from './music.js';
import { repertoire } from './repertoire.js';
import { standards } from './standards.js';
import { tuning } from './voicing.js';
import { backing } from './ensemble.js';

const star = ['C', 'F C', 'F C', 'G7 C'];
const joy = [
  'D',
  'G A',
  'D',
  'A',
  'D',
  'G A',
  'D',
  'A D',
  'A D',
  'G D',
  'G A',
  'A',
  'D',
  'G A',
  'D',
  'A D',
];
const harmony = {
  twinkle: [...star, 'C G', 'C G', 'C G', 'C G', ...star],
  'ode-to-joy': [...joy, ...joy.slice(8)],
  'frere-jacques': Array(4).fill(['F', 'F', 'F', 'F']).flat(),
  jasmine: ['C', 'G', 'C', 'G', 'C', 'F C', 'G C', 'C', 'C G', 'F C', 'G Am', 'G C', 'G Am', 'G'],
  'river-lanterns': 'D D G D D G D A D G D A D A G D D G D A D G D A D G D D A D G D'.split(' '),
  'last-train':
    'C Am F G C Am F G C D7 G G Am F C G Am F G C Am D7 F G Bb C Am G Am F C G Am F G C C Am F C'.split(
      ' ',
    ),
};
export function prepare(song, category = 'mine') {
  const score = arrange({ ...song, category, harmony: song.harmony ?? harmony[song.id] });
  score.tuning = tuning(score);
  score.accompaniment = song.accompaniment ?? backing(score);
  score.accentMap = new Map();
  for (const n of score.accompaniment) {
    if (!score.accentMap.has(n.beat)) score.accentMap.set(n.beat, []);
    score.accentMap.get(n.beat).push(n);
  }
  return score;
}
export const songs = [
  ...classics.map((s) => prepare(s, 'classical')),
  ...standards.map((s) => prepare(s, 'folk')),
  ...[ming, ...repertoire].map((s) =>
    prepare(
      s,
      ['ode-to-joy'].includes(s.id)
        ? 'classical'
        : ['twinkle', 'frere-jacques'].includes(s.id)
          ? 'folk'
          : 'china',
    ),
  ),
];
