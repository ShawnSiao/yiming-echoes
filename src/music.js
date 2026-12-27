// The Ming ritual cycle follows the six pitch sequences in Queli wenxian kao,
// Music VI.2, 明谱. In this playable arrangement Huangzhong is C4 and each
// pitch takes one beat. Neither the tuning nor the tempo is a historical claim.
// https://www.shidianguji.com/book/NA02160/chapter/1l3wpf72d7vi7
const chants = [
  '2654 2454 6542 5412 1245 6524 8654 5412',
  '2454 2142 6542 1242 4245 1254 2685 6542',
  '2412 6542 4245 4254 8644 5412 2685 6542',
  '4654 5421 8654 5421 2154 6524 4254 8654',
  '4245 2412 2654 4524 1242 6542 1245 8654',
  '2654 1242 8654 6542 4565 4254 8654 6542',
];
const pitchBySymbol = { 1: 60, 2: 62, 4: 65, 5: 67, 6: 69, 8: 72 };
const lu = { 60: '黄钟', 62: '太簇', 65: '仲吕', 67: '林钟', 69: '南吕', 72: '清黄' };
export const ming = {
  id: 'ming',
  zh: '释奠乐章',
  en: 'The Six Rites',
  creditZh: '明谱 · 《阙里文献考》六章',
  creditEn: 'Ming ritual music · Six movements',
  bpm: 64,
  meter: 4,
  key: 'F',
  notes: chants
    .join('')
    .replaceAll(' ', '')
    .split('')
    .map((n) => ({ midi: pitchBySymbol[n], beats: 1, lu: lu[pitchBySymbol[n]] })),
  sections: [
    ['迎神 · 咸和', 'Arrival · Xianhe'],
    ['奠币 · 宁和', 'Offering · Ninghe'],
    ['初献 · 安和', 'First libation · Anhe'],
    ['亚终献 · 景和', 'Libations · Jinghe'],
    ['彻馔 · 咸和', 'Clearing · Xianhe'],
    ['送神 · 咸和', 'Farewell · Xianhe'],
  ].map(([zh, en], i) => ({ bar: i * 8 + 1, zh, en })),
};
export const diatonic = [0, 2, 4, 5, 7, 9, 11, 12];
export const black = [1, 3, 6, 8, 10];

// Keep the repeated boundary C on the current rack whenever possible.
export function keyboardFor(midi, base = 60) {
  if (midi < base || midi > base + 12) base = Math.min(84, Math.floor(midi / 12) * 12);
  const slot = diatonic.findLastIndex((step) => base + step <= midi);
  const mapping = diatonic.map((step) => step + base);
  mapping[slot] = midi;
  return { base, slot, mapping };
}

export function arrange(song) {
  let beat = 0,
    order = 0,
    prev = 60;
  const bars = [],
    attacks = [];
  const events = song.notes.map(({ midi, beats, lu }, index) => {
    const measure = Math.floor(beat / song.meter);
    const instrument = keyboardFor(midi ?? prev, prev);
    if (midi !== null) prev = instrument.base;
    const event = { midi, beats, lu, index, measure, beat, order, ...instrument };
    (bars[measure] ??= []).push(event);
    beat += beats;
    if (midi !== null) {
      attacks.push(event);
      order++;
    }
    return event;
  });
  const sections = song.sections.map((part, i) => ({
    ...part,
    from: bars[part.bar - 1][0].index,
    until: bars[song.sections[i + 1]?.bar - 1]?.[0].index ?? events.length,
  }));
  return { ...song, bars, events, attacks, sections, total: beat };
}
export function sectionAt(score, index) {
  return score.sections.findLast((s) => s.from <= index) ?? score.sections[0];
}

export function spanOf(score, loop) {
  const from = loop?.from ?? 0,
    until = loop?.until ?? score.events.length;
  const start = score.events[from].beat,
    end = score.events[until]?.beat ?? score.total;
  return { from, until, start, end };
}

export function toPerformance(score, bpm) {
  return score.attacks.map((n) => ({
    midi: n.midi,
    time: (n.beat * 60000) / bpm,
    duration: (n.beats * 60000) / bpm,
  }));
}

export class BeatJudge {
  constructor(notes, bpm) {
    this.notes = notes;
    this.offset = 0;
    this.hits = 0;
    this.missed = 0;
    this.wrong = 0;
    this.tempo(bpm);
  }
  tempo(bpm) {
    this.seconds = 60 / bpm;
    this.window = Math.min(0.34, 0.19 / this.seconds);
  }
  expire(beat) {
    // A missed sixteenth should not steal the next note's on-time strike.
    while (this.offset < this.notes.length) {
      const n = this.notes[this.offset],
        next = this.notes[this.offset + 1];
      const limit = next ? Math.min(this.window, (next.beat - n.beat) / 2) : this.window;
      if (beat <= n.beat + limit) break;
      this.offset++;
      this.missed++;
    }
  }
  play(beat, pitch) {
    this.expire(beat);
    const target = this.notes[this.offset];
    const last = this.notes[this.offset - 1];
    const early = last ? Math.min(this.window, (target?.beat - last.beat) / 2) : this.window;
    if (!target || target.beat - beat > early || target.midi !== pitch) {
      this.wrong++;
      return false;
    }
    this.hits++;
    this.offset++;
    return true;
  }
  get accuracy() {
    return Math.round((100 * this.hits) / Math.max(1, this.notes.length + this.wrong));
  }
}
