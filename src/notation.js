export const keys = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const aliases = { 'C#': 'Db', 'D#': 'Eb', 'F#': 'Gb', 'G#': 'Ab', 'A#': 'Bb' };
const major = [0, 2, 4, 5, 7, 9, 11, 12];

function invalid(zh, en) {
  throw Object.assign(new Error(zh), { zh, en });
}

function keyName(key) {
  return String(key)
    .trim()
    .replace(/^[a-g]/, (s) => s.toUpperCase())
    .replace('♯', '#')
    .replace('♭', 'b');
}

export function tonic(key = 'C') {
  const name = keyName(key);
  const index = keys.indexOf(aliases[name] ?? name);
  if (index < 0) invalid('请选择有效的大调。', 'Choose a valid major key.');
  return 60 + index;
}

// Prefer sharp leading tones in the natural and sharp keys (D♯ → E and
// G♯ → A in Für Elise). Flat keys retain the flat spellings.
const inflection = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, -1, 0];
const flats = [0, -1, 0, -1, 0, 0, -1, 0, -1, 0, -1, 0];
const accidental = (delta) => (delta > 0 ? '♯' : delta < 0 ? '♭' : '');

export function degree(midi, key = 'C') {
  if (midi === null) return { number: 0, accidental: '', octave: 0 };
  if (!Number.isInteger(midi) || midi < 0 || midi > 127)
    invalid('请输入有效的 MIDI 音高。', 'Enter a valid MIDI pitch.');
  const offset = midi - tonic(key);
  const octave = Math.floor(offset / 12);
  const step = offset - octave * 12;
  const delta = (key === 'F' || keyName(key).includes('b') ? flats : inflection)[step];
  return { number: major.indexOf(step - delta) + 1, accidental: accidental(delta), octave };
}

export function pitchName(midi, key = 'C') {
  if (midi === null) return '—';
  const { number } = degree(midi, key);
  // Count letter names from the tonic to keep e.g. F♯ major's seventh E♯.
  const letters = 'CDEFGAB';
  const letter = (letters.indexOf(keyName(key)[0]) + number - 1) % 7;
  const delta = ((midi - major[letter] + 18) % 12) - 6;
  if (Math.abs(delta) > 1) return pitchName(midi); // Avoid double sharps/flats.
  return letters[letter] + accidental(delta) + (Math.floor((midi - delta) / 12) - 1);
}

function normalize(text) {
  return text
    .normalize('NFKC')
    .replace(/[‘’′]/g, "'")
    .replace(/[–—−]/g, '-')
    .replace(/♯/g, '#')
    .replace(/♭/g, 'b')
    .replace(/。/g, '.')
    .replace(/、/g, ' ')
    .replace(/‖/g, '|')
    .replace(/\.(\/{1,2})/g, '$1.')
    .trim();
}

// Durations are in quarter-note beats. A barline opts into explicit measure
// checks. Otherwise full bars wrap automatically without splitting a note.
export function parseNotation(text, key = 'C', meter = 4) {
  const base = tonic(key);
  if (!Number.isInteger(meter) || meter < 1 || meter > 12)
    invalid('每小节请填 1 至 12 拍。', 'Use 1 to 12 beats per measure.');
  const source = typeof text === 'string' ? normalize(text) : '';
  const explicit = source.includes('|');
  const bars = source.replace(/^\|+|\|+$/g, '').split(/\|+/);
  const notes = [];
  const token = /([#b]?)([0-8])('+|,+)?(\/{1,2})?(\.)?((?:\s*-)*)/y;
  let bar = 1;
  let used = 0;
  for (const part of bars) {
    for (let i = 0; i < part.length;) {
      if (/\s/.test(part[i])) {
        i++;
        continue;
      }
      if (!explicit && used === meter) {
        bar++;
        used = 0;
      }
      token.lastIndex = i;
      const match = token.exec(part);
      if (!match)
        invalid(
          `第 ${bar} 小节无法识别「${part[i]}」，请检查简谱。`,
          `Unexpected “${part[i]}” in measure ${bar}. Check the notation.`,
        );
      i = token.lastIndex;
      const [, sign, digit, octaves = '', slashes = '', dot, ties] = match;
      const n = Number(digit);
      if (!n && (sign || octaves))
        invalid(
          `第 ${bar} 小节的休止符 0 不能加升降号或八度记号。`,
          `Rest 0 cannot have accidentals or octave marks in measure ${bar}.`,
        );
      const octave = octaves.length * (octaves[0] === ',' ? -1 : 1);
      const alter = sign === '#' ? 1 : sign === 'b' ? -1 : 0;
      const midi = n ? base + major[n - 1] + octave * 12 + alter : null;
      if (midi !== null && (midi < 48 || midi > 96))
        invalid(
          `第 ${bar} 小节的音超出 C3 至 C7，请调整八度或调号。`,
          `Pitch outside C3–C7 in measure ${bar}. Change the octave or key.`,
        );
      const beats = (dot ? 1.5 : 1) / 2 ** slashes.length + ties.replace(/\s/g, '').length;
      used += beats;
      if (used > meter)
        invalid(
          `第 ${bar} 小节超过 ${meter} 拍，请缩短音符或调整小节线。`,
          `Measure ${bar} exceeds ${meter} beats. Shorten a note or adjust the barline.`,
        );
      if (notes.length >= 4096)
        invalid('每首最多可输入 4096 个音符及休止符。', 'Enter at most 4096 notes and rests.');
      notes.push({ midi, beats });
    }
    if (bar < bars.length) {
      if (used !== meter)
        invalid(
          `第 ${bar} 小节只有 ${used} 拍，请用 0 补满 ${meter} 拍。`,
          `Measure ${bar} has ${used} beats. Add rests (0) to fill ${meter} beats.`,
        );
      bar++;
      used = 0;
    }
  }
  if (!notes.length) invalid('请输入简谱，例如 1 2 3 5。', 'Enter a melody, such as 1 2 3 5.');
  if (used < meter) notes.push({ midi: null, beats: meter - used });
  return notes;
}
