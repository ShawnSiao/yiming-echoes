const natural = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// Third, fifth and (where present) the characteristic upper chord tone.
const intervals = {
  '': [4, 7],
  m: [3, 7],
  dim: [3, 6],
  aug: [4, 8],
  7: [4, 7, 10],
  m7: [3, 7, 10],
  maj7: [4, 7, 11],
  dim7: [3, 6, 9],
  m7b5: [3, 6, 10],
  sus2: [2, 7],
  sus4: [5, 7],
  6: [4, 7, 9],
  m6: [3, 7, 9],
};

function bassOf(name) {
  const alter = name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0;
  return 48 + ((natural[name[0]] + alter + 12) % 12);
}

function chord(symbol) {
  const token = symbol.replaceAll('♭', 'b').replaceAll('♯', '#').replace('°', 'dim');
  const parts = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(token);
  if (!parts || !Object.hasOwn(intervals, parts[2])) return null;
  const root = bassOf(parts[1]);
  const [third, fifth, seventh] = intervals[parts[2]];
  return {
    bass: parts[3] ? bassOf(parts[3]) : root,
    fifth: root + fifth,
    third: root + third < 57 ? root + third + 12 : root + third,
    color: root + (seventh ?? 12),
  };
}

// Each figure starts on its own harmony change, even with two or three
// different chords in a measure. All positions and gates are in score beats.
function figure(id, bar, span, chord, closing, busy, play) {
  const { bass, third, fifth, color } = chord;
  const pair = (at, gate, strength) => {
    play(at, third, gate, strength);
    play(at, color, gate * 0.9, strength * 0.74);
  };
  if (closing && span >= 2) {
    play(0, bass, span, 0.46);
    play(0.25, fifth, span - 0.25, 0.31);
    play(0.5, third, span - 0.5, 0.27);
    return;
  }
  if (span < 1.5) {
    play(0, bass, span * 0.8, 0.34);
    return;
  }
  if (id === 'elise') {
    // The answering half of each measure belongs to the bells alone.
    play(0, bass, 1.38, 0.43);
    play(0.5, fifth, 0.82, 0.31);
    play(1, color, 0.61, 0.26);
  } else if (span <= 2) {
    play(0, bass, 0.86, 0.41);
    pair(span / 2, 0.48, 0.25);
  } else if (id === 'canon') {
    // Keep the eight-bar bass audible as the texture opens and recedes.
    play(0, bass, 2.7, 0.49);
    if (bar >= 8 && !busy) {
      play(0.5, fifth, 1, 0.26);
      play(1, color, 0.9, 0.29);
      play(1.5, third, 0.8, 0.24);
      play(2, fifth, 1.35, 0.34);
      play(3, bar % 2 ? color : third, 0.86, 0.25);
    } else {
      play(1, fifth, 1.5, 0.3);
      play(2, third, 1.6, 0.32);
      if (!busy && bar % 2) play(3, color, 0.8, 0.22);
    }
  } else if (id === 'minuet' || id === 'birthday') {
    play(0, bass, 1.24, 0.45);
    pair(1, 0.59, 0.3);
    play(2, id === 'minuet' ? fifth : color, 0.44, 0.24);
  } else if (id === 'greensleeves' || id === 'scarborough') {
    // Paired groups of three, with less weight on the second pulse.
    for (let at = 0; at < span; at += 3) {
      const light = span > 3 ? at > 0 : bar % 2;
      play(at, bass, 2, light ? 0.36 : 0.46);
      play(at + 1, fifth, 1.2, 0.29);
      play(at + 2, light ? color : third, 0.8, 0.24);
    }
  } else if (id === 'serenade' || id === 'saints' || id === 'jingle-bells') {
    const lift = id === 'serenade' ? 0.5 : id === 'saints' ? 1.5 : 1;
    play(0, bass, 0.72, 0.44);
    pair(lift, 0.4, 0.28);
    play(2, fifth, 0.61, 0.34);
    pair(2 + lift, 0.34, 0.24);
  } else if (id === 'swan-lake' || id === 'amazing-grace' || id === 'auld-lang-syne') {
    play(0, bass, 2.4, 0.43);
    play(0.5, fifth, 1.6, 0.24);
    play(1, third, 1.45, 0.31);
    play(span - 1, color, 0.85, 0.22);
    if (id === 'swan-lake' && !busy) play(2.5, fifth, 0.67, 0.22);
  } else {
    play(0, bass, 1.65, 0.41);
    play(1, fifth, 1.1, 0.26);
    play(2, third, 0.92, 0.3);
    if (!busy) play(3, color, 0.84, 0.22);
  }
}

export function backing(score) {
  const { id, meter, total, harmony, bars, attacks } = score;
  if (!harmony?.length) return [];
  const result = [];
  const first = attacks?.[0]?.beat ?? 0;
  harmony.forEach((measure, bar) => {
    const symbols = measure.trim().split(/\s+/);
    const width = meter / symbols.length;
    const lead = bars?.[bar] ?? [];
    const busy = lead.length > meter * 1.5;
    symbols.forEach((symbol, i) => {
      const start = Math.max(first, bar * meter + i * width);
      const end = Math.min(total, bar * meter + (i + 1) * width);
      const voices = chord(symbol);
      if (!voices || start >= end) return;
      const play = (offset, note, length, level) => {
        const beat = start + offset;
        if (beat >= end) return;
        const melody = lead.find((n) => beat >= n.beat && beat < n.beat + n.beats)?.midi;
        // Drop close upper voices beneath a descending melody. Avoid a
        // doubled attack if the two fingers then land on the same string.
        const midi = melody != null && note >= 60 && note >= melody - 1 ? note - 12 : note;
        const last = result.at(-1);
        if (last?.beat === beat && last.midi === midi) return;
        const close = melody != null && Math.abs(midi - melody) <= 1;
        const velocity = level * (busy ? 0.8 : 1) * (close ? 0.56 : 1);
        result.push({ beat, beats: Math.min(length, end - beat), midi, velocity });
      };
      figure(id, bar, end - start, voices, bar > 0 && end === total, busy, play);
    });
  });
  return result.sort((a, b) => a.beat - b.beat);
}
