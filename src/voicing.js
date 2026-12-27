import { diatonic, keyboardFor } from './music.js';
import { tonic } from './notation.js';

export const grandScale = (base) =>
  Array.from({ length: 16 }, (_, i) => base + 12 * Math.floor(i / 7) + diatonic[i % 7]);

// Keep a pitch on the same physical bell through octave leaps and accidentals.
// For a short melody fill spare places with nearby notes in its key.
export function tuning(score) {
  const used = new Set(score.attacks.map((n) => n.midi));
  const slots = [8, 12, 16, 18].find((n) => n >= used.size);
  if (!slots) return null;
  const low = Math.min(...used),
    high = Math.max(...used),
    center = (low + high) / 2;
  const distance = (pitch) => Math.max(0, low - pitch, pitch - high) * 8 + Math.abs(center - pitch);
  const other = Array.from({ length: 49 }, (_, i) => i + 48)
    .filter((n) => !used.has(n) && diatonic.includes((n - tonic(score.key) + 36) % 12))
    .sort((a, b) => distance(a) - distance(b));
  return [...used, ...other.slice(0, slots - used.size)].sort((a, b) => a - b);
}

// Compact mode preserves the original center / edge fingering.
export function soundPosition(midi, base, layout, panAt) {
  const slot = keyboardFor(midi, base).slot;
  const index = layout?.indexOf(midi) ?? -1;
  return { slot, pan: index >= 0 ? panAt(index) : undefined };
}
