import { engraving } from './staff.js';
import { degree, pitchName } from './notation.js';

export const escapeText = (text) =>
  String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
export const prettyKey = (key) => key.replace('b', '♭');
export function timeString(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export function figure(midi, key = 'C', beats = 1) {
  const { number, accidental, octave } = degree(midi, key);
  const dots = '•'.repeat(Math.abs(octave));
  const unit = beats % 1 || 1;
  const lines = unit < 0.5 ? 2 : unit < 1 ? 1 : 0;
  const dotted = unit === 0.375 || unit === 0.75 || (beats >= 1.5 && unit === 0.5);
  const marks = dotted && unit === 0.5 ? 0 : lines;
  return (
    '<span class="digit" data-above="' +
    (octave > 0 ? dots : '') +
    '" data-below="' +
    (octave < 0 ? dots : '') +
    '">' +
    (accidental ? '<sup>' + accidental + '</sup>' : '') +
    number +
    (dotted ? '<i class="dotted">·</i>' : '') +
    (marks ? '<i class="underline u' + marks + '"></i>' : '') +
    '</span>'
  );
}

export function scoreBar(score, number, staff = false) {
  const ink = staff ? engraving(score.bars[number], score.key) : null;
  return (
    '<div class="measure' +
    (staff ? ' staff' : '') +
    '" data-measure="' +
    number +
    '"><span class="bar-num">' +
    (number + 1) +
    '</span>' +
    score.bars[number]
      .map((n, i) => {
        const label = pitchName(n.midi, score.key);
        const dashes = '–'.repeat(Math.max(0, Math.floor(n.beats) - 1));
        return (
          '<button data-music="note" data-index="' +
          n.index +
          '" title="' +
          (number + 1) +
          ' · ' +
          label +
          ' · ♩ × ' +
          n.beats +
          '" style="flex-grow:' +
          Math.max(0.72, Math.min(n.beats, 1.6)) +
          '">' +
          (staff
            ? ink[i]
            : '<span class="tone">' +
              figure(n.midi, score.key, n.beats) +
              (dashes ? '<span class="hold">' + dashes + '</span>' : '') +
              '</span>') +
          '<span class="written-pitch">' +
          (n.lu ? n.lu + ' ' : '') +
          label +
          '</span></button>'
        );
      })
      .join('') +
    '</div>'
  );
}

export function bellLabels(pads, pitches, key = 'C', labels = true, fixed = false) {
  for (const [i, p] of pads.entries()) {
    p.hidden = i >= pitches.length;
    if (p.hidden) {
      p.removeAttribute('data-pitch');
      continue;
    }
    p.classList.toggle('side', fixed ? !!(i % 2) : [2, 3, 6, 7].includes(i));
    const midi = pitches[i],
      text = pitchName(midi, key);
    p.dataset.pitch = midi;
    p.ariaLabel = text + ' · ' + (i + 1);
    p.innerHTML =
      (labels ? figure(midi, key) : String(i + 1)) + '<span class="pad-pitch">' + text + '</span>';
  }
}

export function drawKeys(start, key, octaves = 1, focus = start) {
  const white = [0, 2, 4, 5, 7, 9, 11],
    black = [1, 3, 6, 8, 10];
  const whites = [],
    blacks = [],
    total = 7 * octaves + 1;
  for (let i = 0; i <= 12 * octaves; i++) {
    const midi = start + i,
      n = pitchName(midi, key),
      dark = black.includes(i % 12),
      step = midi - focus;
    const shortcut = dark ? 'WETYU'[black.indexOf(step)] : 'ASDFJKL;'[[...white, 12].indexOf(step)];
    const left = ((100 * whites.length) / total).toFixed(4);
    const position = dark ? 'style="left:' + left + '%;width:' + Math.min(9.4, 72 / total) + '%"' : '';
    (dark ? blacks : whites).push(
      '<button aria-label="' +
        n +
        '" data-piano="' +
        midi +
        '" class="' +
        (dark ? 'ebony' : 'ivory') +
        '" ' +
        position +
        '><b>' +
        n +
        '</b>' +
        (shortcut ? '<kbd>' + shortcut + '</kbd>' : '') +
        '</button>',
    );
  }
  return whites.join('') + blacks.join('');
}
export function drawPage(score, target, width, staff = false) {
  const cost = (bar) =>
    Math.max(4, bar.length) * (bar[0].lu ? 59 : width < 520 ? 29 : 36) + (width < 520 ? 18 : 28);
  const page = [];
  let used = 0;
  for (let i = 0; i < score.bars.length; i++) {
    const add = cost(score.bars[i]);
    if ((used + add > width || page.length === 4) && page.length) {
      if (page.includes(target)) break;
      page.length = 0;
      used = 0;
    }
    page.push(i);
    used += add;
  }
  return page.map((i) => scoreBar(score, i, staff)).join('');
}
