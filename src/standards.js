import { parseNotation } from './notation.js';

// One traversal of each tune, with newly voiced chord changes for the bells.
// Initial rests place pickups on the beat they lead from. Internal pickups
// stay in the preceding measure so a continuous performance keeps its pulse.
function setting(info, phrases) {
  const harmony = [],
    sections = [],
    melody = [];
  for (const [zh, en, notes, chords] of phrases) {
    sections.push({ zh, en, bar: harmony.length + 1 });
    melody.push(notes);
    harmony.push(...chords.split('|').map((chord) => chord.trim()));
  }
  return { ...info, sections, harmony, notes: parseNotation(melody.join('|'), info.key, info.meter) };
}

const sleigh = '3 3 3- | 3 3 3- | 3 5 1 2 | 3--- | 4 4 4 4 | 4 3 3 3/ 3/';
const farewell = '5. 3/ 3 1 | 2. 1/ 2 3 | 1. 6,/ 6, 5,';
const greenAnswer = '2- 7, | 5,. 6,/ 7,';
const greenHalf = '1- 6, | 6,. #5,/ 6, | 7,- #5,';
const greenEnd = '1. 7,/ 6, | #5,. #4,/ #5,';

export const standards = [
  // Pierpont's song in the familiar later verse/refrain form.
  // https://en.wikisource.org/wiki/Page:College_Songs_(Waite,_1887).djvu/76
  setting(
    {
      id: 'jingle-bells',
      zh: '铃儿响叮当',
      en: 'Jingle Bells',
      creditZh: '詹姆斯·皮尔庞特 · 编钟自编',
      creditEn: 'James Pierpont · Bell setting',
      key: 'C',
      meter: 4,
      bpm: 136,
    },
    [
      [
        '主歌 · 雪橇',
        'Verse · Sleigh ride',
        `5, 3 2 1 | 5,-- 5,/ 5,/ | 5, 3 2 1 | 6,-- 0 |
         6, 4 3 2 | 7,-- 0 | 5, 5, 4 2 | 3-- 0`,
        'C | C | C | F | Dm | G7 | G7 | C',
      ],
      [
        '主歌 · 铃声',
        'Verse · Sleigh bells',
        `5, 3 2 1 | 5,-- 0 | 5, 3 2 1 | 6,-- 6, |
         6, 4 3 2 | 5 5 5 5 | 6 5 4 2 | 1- 0 5,`,
        'C | C | C | F | Dm | G | D7 G7 | C G7',
      ],
      [
        '副歌 · 起句',
        'Chorus · Call',
        `${sleigh} | 3 2 2 3 | 2- 5-`,
        'C | C | C | C | F | F C | C G | D7 G7',
      ],
      [
        '副歌 · 收句',
        'Chorus · Answer',
        `${sleigh} | 5 5 4 2 | 1-- 0`,
        'C | C | C | C7 | F | F C | G7 | C',
      ],
    ],
  ),

  // NEW BRITAIN. The last low G answers the long closing note.
  // https://www.loc.gov/collections/amazing-grace/articles-and-essays/timeline/
  // https://hymnary.org/tune/new_britain
  setting(
    {
      id: 'amazing-grace',
      zh: '奇异恩典',
      en: 'Amazing Grace',
      creditZh: '美国传统曲调《新不列颠》· 编钟自编',
      creditEn: 'New Britain · American hymn tune',
      key: 'G',
      meter: 3,
      bpm: 72,
    },
    [
      ['起句', 'Opening', '0- 5, | 1- 3/ 1/ | 3- 2 | 1- 6, | 5,- 5,', 'D | G | G | C | G'],
      ['上行', 'Ascent', '1- 3/ 1/ | 3- 2 | 5-- | 0- 3', 'G | Em | D | D7'],
      ['回落', 'Descent', '5- 3/ 5/ | 3- 1 | 6,- 1/ 6,/ | 5,- 5,', 'G | Em | C | G'],
      ['低钟回声', 'Low bell echo', '1- 3/ 1/ | 3- 2 | 1-- | 1,- 0', 'G | G G D7 | G | G'],
    ],
  ),

  // Chappell's 6/8 air rebarred in 3/4. Each original dotted-quarter pulse
  // is one triple bar here. G major is the signature for the E minor melody.
  // https://en.wikisource.org/wiki/Page:Popular_Music_of_the_Olden_Time,_Volume_1.pdf/264
  setting(
    {
      id: 'greensleeves',
      zh: '绿袖子',
      en: 'Greensleeves',
      creditZh: '英格兰民谣 · 三拍子改编',
      creditEn: 'English folk air · Triple-time setting',
      key: 'G',
      meter: 3,
      bpm: 144,
    },
    [
      [
        '主歌 · 问',
        'Verse · Question',
        `0- 6, | 1- 2 | 3. 4/ 3 | ${greenAnswer} | ${greenHalf} | 3,- 6,`,
        'Em | Em | Em | D | D | Em | Em | B7 | B7',
      ],
      [
        '主歌 · 答',
        'Verse · Reply',
        `1- 2 | 3. 4/ 3 | ${greenAnswer} | ${greenEnd} | 6,-- | 6,- 0`,
        'Em | Em | D | D | Em | B7 | Em | Em',
      ],
      [
        '副歌 · 高钟',
        'Refrain · High bells',
        `5-- | 5. #4/ 3 | ${greenAnswer} | ${greenHalf} | 3,--`,
        'G | G | D | D | Em | Em | B7 | B7',
      ],
      [
        '副歌 · 归调',
        'Refrain · Return',
        `5-- | 5. #4/ 3 | ${greenAnswer} | ${greenEnd} | 6,-- | 6,- 0`,
        'G | G | D | D | Em | B7 | Em | Em',
      ],
    ],
  ),

  // The Scottish air associated with the song in Thomson's 1799 collection.
  // https://burnsc21.glasgow.ac.uk/online-exhibitions/auld-lang-syne/
  setting(
    {
      id: 'auld-lang-syne',
      zh: '友谊地久天长',
      en: 'Auld Lang Syne',
      creditZh: '苏格兰民谣 · 编钟自编',
      creditEn: 'Scottish air · Bell setting',
      key: 'F',
      meter: 4,
      bpm: 84,
    },
    [
      [
        '主歌',
        'Verse',
        `0-- 5, | 1. 1/ 1 3 | 2. 1/ 2 3 | 1. 1/ 3 5 | 6-- 6 |
         ${farewell} | 1-- 6`,
        'C | F | C7 | F | Bb | F | C7 | Bb C7 | F',
      ],
      [
        '副歌',
        'Chorus',
        `5. 3/ 3 1 | 2. 1/ 2 6 | 5. 3/ 3 5 | 6-- 6 |
         ${farewell} | 1-- 0`,
        'F | C7 | F | Bb | F | Gm C7 | Bb C7 | F',
      ],
    ],
  ),

  // Hill's 1893 tune, with the now-familiar repeated-note pickups.
  // https://imslp.org/wiki/Happy_Birthday_to_You_(Hill,_Mildred)
  setting(
    {
      id: 'birthday',
      zh: '祝你生日快乐',
      en: 'Happy Birthday to You',
      creditZh: '米尔德里德·希尔 · 编钟自编',
      creditEn: 'Mildred J. Hill · Bell setting',
      key: 'F',
      meter: 3,
      bpm: 98,
    },
    [
      [
        '祝福',
        'Greeting',
        '0- 5,/. 5,// | 6, 5, 1 | 7,- 5,/. 5,// | 6, 5, 2 | 1- 5,/. 5,//',
        'C | F | C7 | C7 | F',
      ],
      ['八度跳进', 'Octave leap', '5 3 1 | 7, 6, 4/. 4// | 3 1 2 | 1- 0', 'F | Bb | F F C7 | F'],
    ],
  ),

  // Traditional spiritual. The second pass answers an octave higher with
  // displaced attacks, shorter rests and an octave drop at the cadence.
  // https://hymnary.org/tune/o_when_the_saints_go_march_traditional
  setting(
    {
      id: 'saints',
      zh: '圣徒进行曲',
      en: 'When the Saints Go Marching In',
      creditZh: '美国传统灵歌 · 编钟自编',
      creditEn: 'American spiritual · Bell setting',
      key: 'C',
      meter: 4,
      bpm: 128,
    },
    [
      [
        '行进',
        'March',
        `0 1 3 4 | 5-- 0 | 0 1 3 4 | 5-- 0 |
         0 1 3 4 | 5- 3- | 1- 3- | 2-- 0`,
        'C | C | C | C | C | C | C | G7',
      ],
      [
        '应答',
        'Response',
        `0 3 3 2 | 1-- 1 | 3- 5 5 | 5 4-- |
         0 3 4 5 | 3- 1- | 2--- | 1-- 0`,
        'G7 | C | C7 | F | F | C | G7 | C',
      ],
      [
        '高钟再奏',
        'Upper bells',
        `0 1' 3' 4' | 5'- 0 5/ 3/ | 0 1' 3' 4' | 5'- 0 3/ 5/ |
         0 1' 3' 4' | 5'. 3'/ 0 3' | 1'- 3'- | 2'-- 0`,
        'C | C | C | C | C | C | Am | G7',
      ],
      [
        '尾奏',
        'Final response',
        `0 3' 3' 2' | 1'-- 1' | 3'. 5'/ 0 5' | 5' 4'-- |
         0 3' 4' 5' | 3'- 1'- | 2'-- 5 | 1'- 1-`,
        'G7 | C | C7 | F | F | C | G7 | C',
      ],
    ],
  ),
];
