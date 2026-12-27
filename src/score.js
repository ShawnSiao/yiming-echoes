// A challenge contains only scale steps and inter-onset intervals.
// One digit for the note followed by a base-36 number of 50 ms ticks.
export const interval = (ms) => Math.min(1750, Math.max(350, Math.round(ms / 50) * 50));
export function encode(notes) {
  return notes
    .map(({ note, delay }) => note + 1 + Math.max(0, Math.min(35, Math.round(delay / 50))).toString(36))
    .join('');
}
export function decode(code) {
  if (!/^(?:[1-8][0-9a-z]){3,16}$/.test(code)) return null;
  const notes = [],
    gaps = [];
  for (let i = 0; i < code.length; i += 2) {
    notes.push(Number(code[i]) - 1);
    gaps.push(i ? interval(parseInt(code[i + 1], 36) * 50) : 0);
  }
  return { en: 'A Friend’s Echo', zh: '好友的回声', notes, gaps };
}
export class Round {
  constructor(song) {
    this.song = song;
    this.count = 0;
    this.assists = 0;
  }
  get complete() {
    return this.count === this.song.notes.length;
  }
  get stars() {
    return !this.complete ? 0 : this.assists === 0 ? 3 : this.assists < 3 ? 2 : 1;
  }
  get next() {
    return this.song.notes[this.count];
  }
  answer(note) {
    if (this.complete) return false;
    if (note !== this.next) {
      this.assists++;
      return false;
    }
    this.count++;
    return true;
  }
  repeat() {
    this.assists++;
    this.count = 0;
  }
}
