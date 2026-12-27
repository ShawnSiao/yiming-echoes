import { parseNotation } from './notation.js';

// Write the parts in the same numbered notation a player can enter. Join them
// before parsing so a short bar at a section boundary cannot acquire padding.
function piece(info, parts) {
  let bar = 1;
  const sections = parts.map(([zh, en, music]) => {
    const section = { bar, zh, en };
    bar += music.split('|').length;
    return section;
  });
  const score = parts.map(([, , music]) => music).join('|');
  return { ...info, sections, notes: parseNotation(score, info.key, info.meter) };
}

const starVerse = '1 1 5 5 | 6 6 5- | 4 4 3 3 | 2 2 1-';
const joyMiddle = '2 2 3 1 | 2 3/ 4/ 3 1 | 2 3/ 4/ 3 2 | 1 2 5,-';
const joyReturn = '3 3 4 5 | 5 4 3 2 | 1 1 2 3 | 2. 1/ 1-';

export const repertoire = [
  // Seven phrases of the old folk air, transposed for the bells. Historical
  // witness: John Barrow, Travels in China (1804), p. 316, “Moo-Lee-Wha”.
  // https://www.gutenberg.org/files/28729/28729-h/28729-h.htm#Page_316
  piece(
    {
      id: 'jasmine',
      zh: '茉莉花',
      en: 'Jasmine Flower',
      creditZh: '中国民歌 · 1804 年记谱 · 编钟自编',
      creditEn: 'Chinese folk tune · 1804 version for bells',
      key: 'C',
      meter: 4,
      bpm: 84,
    },
    [
      [
        '起句',
        'Opening',
        `
      3 3/ 5/ 6/ 1'/ 1'/ 6/ | 5 5/ 6/ 5 0 |
      3 3/ 5/ 6/ 1'/ 1'/ 6/ | 5 5/ 6/ 5 0`,
      ],
      [
        '承句',
        'Answer',
        `
      5 5 5 3/ 5/ | 6 6 5- |
      3 2/ 3/ 5 3/ 2/ | 1 1/ 2/ 1-`,
      ],
      [
        '转句',
        'Turn',
        `
      3/ 2/ 1/ 3/ 2. 3/ | 5 6/ 1'/ 5-`,
      ],
      [
        '收句',
        'Close',
        `
      2 3/ 5/ 2/ 3/ 1/ 6,/ | 5,- 6, 1 |
      2. 3/ 1/ 2/ 1/ 6,/ | 5,- 0-`,
      ],
    ],
  ),

  piece(
    {
      id: 'twinkle',
      zh: '小星星',
      en: 'Twinkle, Twinkle, Little Star',
      creditZh: '法国民谣 · 编钟自编',
      creditEn: 'French folk tune · Bell setting',
      key: 'C',
      meter: 4,
      bpm: 96,
    },
    [
      ['起句', 'Opening', starVerse],
      ['中段', 'Middle', '5 5 4 4 | 3 3 2- | 5 5 4 4 | 3 3 2-'],
      ['再现', 'Return', starVerse],
    ],
  ),

  // Symphony No. 9, IV, bars 92–115. Play out the repeat of bars 9–16.
  // https://austria-forum.org/af/Wissenssammlungen/Musik_Kolleg/Beethoven/Symphonie_Nr._9
  piece(
    {
      id: 'ode-to-joy',
      zh: '欢乐颂',
      en: 'Ode to Joy',
      creditZh: '贝多芬《第九交响曲》主题 · 编钟自编',
      creditEn: 'Beethoven · Symphony No. 9 theme for bells',
      key: 'D',
      meter: 4,
      bpm: 116,
    },
    [
      ['主题', 'Theme', '3 3 4 5 | 5 4 3 2 | 1 1 2 3 | 3. 2/ 2-'],
      ['应答', 'Answer', joyReturn],
      ['中段', 'Middle', joyMiddle],
      ['再现', 'Return', joyReturn],
      ['中段反复', 'Middle repeat', joyMiddle],
      ['终句', 'Final return', joyReturn],
    ],
  ),

  piece(
    {
      id: 'river-lanterns',
      zh: '江上流灯',
      en: 'River Lanterns',
      creditZh: '古风原创 · 五声编钟曲',
      creditEn: 'Original · Pentatonic bell solo',
      key: 'D',
      meter: 3,
      bpm: 78,
    },
    [
      [
        '引子',
        'Prelude',
        `
      1,- 0 | 5,. 6,/ 1 | 2- 1/ 2/ | 3- 0`,
      ],
      [
        '放灯',
        'Launching',
        `
      1 3/ 2/ 1 | 5,. 6,/ 1 | 2 5 3/ 2/ | 3- 0 |
      1 3/ 2/ 1 | 6, 1/ 2/ 3 | 5. 3/ 2/ 3/ | 2--`,
      ],
      [
        '随波',
        'Downstream',
        `
      3 5/ 6/ 5 | 6. 5/ 3 | 2 3/ 5/ 6 | 1'- 6/ 5/ |
      6 1'/ 2'/ 1' | 6/ 5/ 3 5/ 6/ | 5 2 3/ 2/ | 1- 0`,
      ],
      [
        '回望',
        'Looking back',
        `
      1 3/ 2/ 1 | 5,. 6,/ 1 | 2 5 3/ 2/ | 3- 5/ 6/ |
      1' 6/ 5/ 3 | 5 3/ 2/ 1 | 6,. 1/ 2/ 3/ | 1--`,
      ],
      [
        '远灯',
        'Distant lights',
        `
      5,- 6,/ 1/ | 3. 2/ 1 | 5, 2 6, | 1,--`,
      ],
    ],
  ),

  piece(
    {
      id: 'last-train',
      zh: '末班电车',
      en: 'The Last Train',
      creditZh: '现代原创 · 编钟独奏',
      creditEn: 'Original · Contemporary bell solo',
      key: 'C',
      meter: 4,
      bpm: 108,
    },
    [
      [
        '前奏',
        'Intro',
        `
      1, 5,/ 1/ 0/ 3/ 2 | 6, 3/ 5/ 0/ 6/ 5 |
      4, 1/ 3/ 0/ 2/ 1 | 5, 2 7,/ 2/ 3/ 5/`,
      ],
      [
        '主歌',
        'Verse',
        `
      3. 2/ 1 0/ 5,/ | 6, 1/ 2/ 3 5 | 4. 3/ 2 1/ 2/ | 7,- 0/ 2/ 3/ 5/ |
      3. 2/ 1 0/ 3/ | 6 5/ 3/ 2 3/ #4/ | 5. 6/ 7 5 | 2- 0/ 3/ 5/ 7/`,
      ],
      [
        '副歌',
        'Chorus',
        `
      1'. 7/ 6/ 5/ 3 | 4 6/ 5/ 0/ 3/ 2 | 3 5/ 6/ 5 3/ 1/ | 2- 0/ 3/ 5/ 7/ |
      1'. 7/ 6/ 5/ 3 | 4 6/ 1'/ 2' 1'/ 6/ | 5 3/ 2/ 1 7,/ 2/ | 1-- 0`,
      ],
      [
        '桥段',
        'Bridge',
        `
      6, 3 0/ 6/ 5 | #4 2 6, 2 | 4 2 0/ 4/ 6 | 5 2 7, 5, |
      b7, 4 0/ b7/ 6 | 5 3/ 1/ 0/ 3/ 5 | 6 1'/ 2'/ 3' 2'/ 1'/ | 7- 0/ 3/ 5/ 7/`,
      ],
      [
        '副歌再现',
        'Final chorus',
        `
      1'. 7/ 6/ 5/ 3 | 4 6/ 5/ 0/ 3/ 2 | 3 5/ 6/ 5 3/ 1/ | 2- 0/ 3/ 5/ 7/ |
      1'. 2'/ 3' 2'/ 1'/ | 6 1'/ 6/ 5 4/ 3/ | 2 5/ 7/ 2' 7 | 1'-- 0`,
      ],
      [
        '尾声',
        'Coda',
        `
      1, 5,/ 1/ 0/ 3/ 2 | 4, 1/ 3/ 0/ 2/ 1 | 5, 2 7,/ 2/ 5, | 1---`,
      ],
    ],
  ),

  piece(
    {
      id: 'frere-jacques',
      zh: '雅克兄弟',
      en: 'Frère Jacques',
      creditZh: '法国轮唱曲 · 编钟自编',
      creditEn: 'French round · Solo bell setting',
      key: 'F',
      meter: 2,
      bpm: 106,
    },
    [
      ['呼唤', 'Call', '1 2 | 3 1 | 1 2 | 3 1'],
      ['问句', 'Question', '3 4 | 5- | 3 4 | 5-'],
      ['晨钟', 'Morning bells', '5/ 6/ 5/ 4/ | 3 1 | 5/ 6/ 5/ 4/ | 3 1'],
      ['回声', 'Echo', '1 5, | 1- | 1 5, | 1-'],
    ],
  ),
];
