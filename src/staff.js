import { pitchName } from './notation.js';

// The staff uses Bravura at four spaces per em. Key accidentals are written
// on the notes themselves, so every page can also be read in isolation.
const glyph = (x, y, c) => '<text class="bravura" x="' + x + '" y="' + y + '">&#x' + c + ';</text>';
const line = (x1, y1, x2, y2) => '<path d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '"/>';
export const treble =
  '<svg class="treble" aria-hidden="true" viewBox="0 0 26 90">' + glyph(1, 52, 'E050') + '</svg>';
const signs = { '♭': 'E260', '♯': 'E262', '♮': 'E261' };
const part = (str) => {
  const [, name, sign, octave] = str.match(/^([A-G])([♯♭]?)(\d)$/);
  return { name, sign, step: Number(octave) * 7 + 'CDEFGAB'.indexOf(name) };
};
export function engraving(bar, key) {
  const accidentals = new Map();
  return bar.map((n) => {
    const { midi, beats } = n;
    const size = beats >= 4 ? 0 : beats >= 2 ? 1 : beats >= 1 ? 2 : beats >= 0.5 ? 3 : 4;
    const dot = beats === [6, 3, 1.5, 0.75, 0.375][size];
    let marks = '';
    if (midi === null)
      marks += glyph(-5, size === 0 ? 36 : 44, ['E4E3', 'E4E4', 'E4E5', 'E4E6', 'E4E7'][size]);
    else {
      const { step, sign } = part(pitchName(midi, key));
      const octave = step < 25 ? -1 : step > 44 ? 1 : 0;
      const y = 60 - 4 * (step - 30 - 7 * octave);
      if (octave)
        marks +=
          '<text class="octave" text-anchor="middle" y="' +
          (octave < 0 ? 74 : 10) +
          '">' +
          (octave < 0 ? '8vb' : '8va') +
          '</text>';
      for (let i = 68; i <= y; i += 8) marks += line(-8, i, 8, i);
      for (let i = 20; i >= y; i -= 8) marks += line(-8, i, 8, i);
      if (sign !== (accidentals.get(step) ?? '')) marks += glyph(-13, y, signs[sign || '♮']);
      accidentals.set(step, sign);
      const up = y > 44;
      const code = size === 0 ? 'E1D2' : (0xe1d3 + (size - 1) * 2 + Number(!up)).toString(16);
      marks += glyph(size === 0 ? -6 : -4.7, y, code);
    }
    if (dot) {
      const raw = midi === null ? 42 : 60 - 4 * (part(pitchName(midi, key)).step - 30);
      const y = raw > 80 ? raw - 28 : raw < 4 ? raw + 28 : raw;
      marks += '<circle cx="9" cy="' + (y % 8 === 4 ? y - 4 : y) + '" r="1.4"/>';
    }
    return (
      '<span class="engraving"><svg aria-hidden="true" viewBox="-16 0 32 90">' + marks + '</svg></span>'
    );
  });
}
