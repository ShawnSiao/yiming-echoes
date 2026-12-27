import { parseNotation } from './notation.js';

// Bar lines align the solo part and the newly written chord reductions.
// Spaces within a chord bar divide its duration equally among the changes.
function solo(info, parts) {
  const harmony = [];
  const sections = parts.map(([zh, en, melody, chords]) => {
    const bar = harmony.length + 1;
    const sequence = chords.split('|').map((chord) => chord.trim());
    if (sequence.length !== melody.split('|').length)
      throw new Error(`${info.id}: ${en} needs one chord group per bar`);
    harmony.push(...sequence);
    return { bar, zh, en };
  });
  const score = parts.map(([, , melody]) => melody).join('|');
  return { ...info, notes: parseNotation(score, info.key, info.meter), sections, harmony };
}

// WoO 59, opening refrain and its two repeats. Nohl, Neue Briefe Beethovens,
// 1867, pp. 28–29. Treat each eighth in 3/8 as a beat. Keep the original
// D4 under the cadence, and pass the alternating E's to a single player.
// https://www.digitale-sammlungen.de/en/view/bsb10271074?page=50,51
const elise = `
  3'/ #2'/ 3'/ 7/ 2'/ 1'/ | 6 0/ 1/ 3/ 6/ | 7 0/ 3/ #5/ 7/ | 1' 0/ 3/ 3'/ #2'/ |
  3'/ #2'/ 3'/ 7/ 2'/ 1'/ | 6 0/ 1/ 3/ 6/ | 7 0/ 2/ 1'/ 7/`;
const eliseChords = 'E7 | Am | E7 | Am | E7 | Am | E7 | Am';
const turn = `
  3'. 5/ 4'/ 3'/ | 2'. 4/ 3'/ 2'/ | 1'. 3/ 2'/ 1'/ |
  7 0/ 3/ 3'/ 3/ | 3'/ 3'/ 3''/ #2'/ 3'/ #2'/ | 3'/ #2'/ 3'/ #2'/ 3'/ #2'/`;
const turnChords = 'C | G7 | Am | E7 | E | E';
const toTurn = "6 0/ 7/ 1'/ 2'/";

// Canon, P.37. Solo violin I, mm. 3–10 and 19–22, with a tonic close.
// One beat of the original ground occupies one full bar on this rack.
// Staatsbibliothek zu Berlin, Mus.ms. 16481/8, fol. 1.
// https://digital.staatsbibliothek-berlin.de/werkansicht/?PPN=PPN728499177
const ground = 'D | A | Bm | F#m | G | D | G | A';

// Menuet I, BWV Anh. 114. Anna Magdalena Bach's 1725 notebook, p. 44.
// Keep both repeats. Omit trills, giving the first cadence a measured appoggiatura.
// https://digital.staatsbibliothek-berlin.de/werkansicht/?PPN=PPN862771390&PHYSID=PHYS_0044
const danceA = `
  5 1/ 2/ 3/ 4/ | 5 1 1 | 6 4/ 5/ 6/ 7/ | 1' 1 1 |
  4 5/ 4/ 3/ 2/ | 3 4/ 3/ 2/ 1/ | 7, 1/ 2/ 3/ 1/ | 3 2- |
  5 1/ 2/ 3/ 4/ | 5 1 1 | 6 4/ 5/ 6/ 7/ | 1' 1 1 |
  4 5/ 4/ 3/ 2/ | 3 4/ 3/ 2/ 1/ | 2 3/ 2/ 1/ 7,/ | 1--`;
const danceAChords = 'G | G | Am | G | C | G | D7 D7 G | D | G | G | Am | G | C | G | D7 | G';
const danceB = `
  3' 1'/ 2'/ 3'/ 1'/ | 2' 5/ 6/ 7/ 5/ | 1' 6/ 7/ 1'/ 5/ | #4 3/ #4/ 2 |
  2/ 3/ #4/ 5/ 6/ 7/ | 1' 7 6 | 7 2 #4 | 5-- |
  5 1/ 7,/ 1 | 6 1/ 7,/ 1 | 5 4 3 | 2/ 1/ 7,/ 1/ 2 |
  5,/ 6,/ 7,/ 1/ 2/ 3/ | 4 3 2 | 3/ 5/ 1 7, | 1--`;
const danceBChords =
  'G | D | Em | A7 | A7 | Em D Em | D A7 A7 | D | G | C | G D7 Em | Am D7 D7 | G | Am Em Am | G G D7 | G';

export const classics = [
  solo(
    {
      id: 'elise',
      zh: '致爱丽丝',
      en: 'Für Elise',
      creditZh: '贝多芬 · 回旋主题 · 编钟自编',
      creditEn: 'Beethoven · Rondo refrain for bells',
      key: 'C',
      meter: 3,
      bpm: 126,
    },
    [
      ['弱起与主题', 'Opening', `0- 3'/ #2'/ | ${elise} | 6- 3'/ #2'/`, `- | ${eliseChords}`],
      ['主题反复', 'Repeat', `${elise} | ${toTurn}`, eliseChords],
      ['转调', 'Turn', turn, turnChords],
      ['主题再现', 'Return', `${elise} | ${toTurn}`, eliseChords],
      ['转调反复', 'Turn repeat', turn, turnChords],
      ['收束', 'Final return', `${elise} | 6--`, eliseChords],
    ],
  ),

  solo(
    {
      id: 'canon',
      zh: 'D 大调卡农',
      en: 'Canon in D',
      creditZh: '帕赫贝尔 · 主题与变奏 · 编钟自编',
      creditEn: 'Pachelbel · Theme and variations for bells',
      key: 'D',
      meter: 4,
      bpm: 128,
    },
    [
      ['主题', 'Theme', "3'--- | 2'--- | 1'--- | 7--- | 6--- | 5--- | 6--- | 7---", ground],
      ['应答', 'Answer', "1'--- | 7--- | 6--- | 5--- | 4--- | 3--- | 4--- | 2---", ground],
      [
        '变奏一',
        'Variation I',
        `
      1- 3- | 5- 4- | 3- 1- | 3- 2- | 1- 6,- | 1- 5- | 4- 6- | 5- 4-`,
        ground,
      ],
      [
        '变奏二',
        'Variation II',
        `
      3- 1- | 2- 7- | 1'- 3'- | 5'- 5- | 6- 4- | 5- 3- | 1- 1'- | 1'-- 7`,
        ground,
      ],
      [
        '快速变奏',
        'Running notes',
        `
      5' 3'/ 4'/ 5' 3'/ 4'/ | 5'/ 5/ 6/ 7/ 1'/ 2'/ 3'/ 4'/ |
      3' 1'/ 2'/ 3' 3/ 4/ | 5/ 6/ 5/ 4/ 5/ 3/ 4/ 5/ |
      4 6/ 5/ 4 3/ 2/ | 3/ 2/ 1/ 2/ 3/ 4/ 5/ 6/ |
      4 6/ 5/ 6 7/ 1'/ | 5/ 6/ 7/ 1'/ 2'/ 3'/ 4'/ 5'/`,
        ground,
      ],
      [
        '变奏与终止',
        'Answer and close',
        `
      3' 1'/ 2'/ 3' 2'/ 1'/ | 2'/ 7/ 1'/ 2'/ 3'/ 2'/ 1'/ 7/ |
      1' 6/ 7/ 1' 1/ 2/ | 3/ 4/ 3/ 2/ 3/ 1'/ 7/ 1'/ |
      6 1'/ 7/ 6 5/ 4/ | 5/ 4/ 3/ 4/ 5/ 6/ 7/ 1'/ |
      6 1'/ 7/ 1' 7/ 6/ | 7/ 1'/ 2'/ 1'/ 7/ 1'/ 6/ 7/ | 1'---`,
        `${ground} | D`,
      ],
    ],
  ),

  // K. 525, Allegro, mm. 1–17, resolving the response on G in bar 18.
  // Use the upper note of violin I double stops and leave out the grace notes.
  // https://kv.mozarteum.at/en/work/eine-kleine-nachtmusik-a-little-night-music-6049
  solo(
    {
      id: 'serenade',
      zh: 'G 大调弦乐小夜曲',
      en: 'Eine kleine Nachtmusik',
      creditZh: '莫扎特 · 第一乐章开篇主题 · 编钟自编',
      creditEn: 'Mozart · Opening theme from K. 525 for bells',
      key: 'G',
      meter: 4,
      bpm: 116,
    },
    [
      [
        '号角',
        'Fanfare',
        `
      1' 0/ 5/ 1' 0/ 5/ | 1'/ 5/ 1'/ 3'/ 5' 0 |
      4' 0/ 2'/ 4' 0/ 2'/ | 4'/ 2'/ 7/ 2'/ 5 0`,
        'G | G | D7 | D7',
      ],
      [
        '快板',
        'Allegro',
        `
      1'/ 0/ 1'. 3'/ 2'/ 1'/ | 1'/ 7/ 7. 2'/ 4'/ 7/ |
      2'/ 1'/ 1'. 3'/ 2'/ 1'/ | 1'/ 7/ 7. 2'/ 4'/ 7/ |
      1'/ 1'/ 7/ 6// 7// 1'/ 1'/ 2'/ 1'// 2'// | 3'/ 3'/ 4'/ 3'// 4'// 5' 0`,
        'G | D7 | G | D7 | G | G',
      ],
      [
        '应答',
        'Response',
        `
      5- 6- | 4 4 3 3 | 2 2 1/ 7,/ 6,/ 7,/ | 1/ 0/ 2/ 0/ 3/ 0/ 0 |
      5- 6- | 5/ 4/ 4/ 4/ 4/ 3/ 3/ 3/ | 2/ 1/ 1/ 1/ 1/ 7,/ 6,/ 7,/ | 1---`,
        'G C | D7 G | D7 | G | G C | D7 G | D7 | G',
      ],
    ],
  ),

  solo(
    {
      id: 'minuet',
      zh: 'G 大调小步舞曲',
      en: 'Minuet in G',
      creditZh: '佩措尔德 · 完整舞曲 · 编钟自编',
      creditEn: 'Petzold · Complete dance for bells',
      key: 'G',
      meter: 3,
      bpm: 110,
    },
    [
      ['第一段', 'First strain', danceA, danceAChords],
      ['第一段反复', 'First repeat', danceA, danceAChords],
      ['第二段', 'Second strain', danceB, danceBChords],
      ['第二段反复', 'Second repeat', danceB, danceBChords],
    ],
  ),
];
