const ppq = 480;
const tubularBells = 14; // General MIDI program 15, zero-based on the wire.

// Standard MIDI File delta times use one to four big-endian groups of 7 bits.
function writeDelta(track, ticks) {
  if (!Number.isSafeInteger(ticks) || ticks < 0 || ticks > 0x0fffffff) {
    throw new RangeError('MIDI event gap is out of range');
  }
  if (ticks >= 1 << 21) track.push(0x80 | (ticks >> 21));
  if (ticks >= 1 << 14) track.push(0x80 | ((ticks >> 14) & 0x7f));
  if (ticks >= 1 << 7) track.push(0x80 | ((ticks >> 7) & 0x7f));
  track.push(ticks & 0x7f);
}

function makeTrack(events, bpm, score, strings = false) {
  const tempo = Math.round(60_000_000 / bpm);
  if (!Number.isFinite(bpm) || tempo < 1 || tempo > 0xffffff) {
    throw new RangeError('Invalid MIDI tempo');
  }
  if (!Array.isArray(events) || events.length > (strings ? 32768 : 4096)) {
    throw new RangeError('Expected at most 4096 MIDI notes');
  }

  // Convert absolute milliseconds using the exact tempo written to the file.
  // Rounding each interval separately would move the beat over a long take.
  const ticks = (ms) => Math.round((ms * 1000 * ppq) / tempo);
  const messages = [];
  const releases = new Map();
  let previous = 0;
  for (const { midi, time, duration = 500, velocity } of events) {
    if (!Number.isInteger(midi) || midi < 48 || midi > 96) {
      throw new RangeError('Expected a bell pitch from MIDI 48 to 96');
    }
    if (!Number.isFinite(time) || time < previous || !Number.isFinite(duration) || duration < 0) {
      throw new RangeError('Expected ordered note times and nonnegative durations in milliseconds');
    }
    previous = time;
    const start = ticks(time);
    const end = Math.max(start + 1, ticks(time + duration));
    const last = releases.get(midi);
    // A key can only ring once on a given channel. Merge unisons on the
    // same tick and end an earlier strike before a retrigger of that key.
    if (last?.start === start) {
      last.tick = Math.max(last.tick, end);
      continue;
    }
    if (last) last.tick = Math.min(last.tick, start);
    const release = { tick: end, start, status: 0x80, midi };
    releases.set(midi, release);
    messages.push(
      {
        tick: start,
        status: 0x90,
        midi,
        level: strings ? Math.max(1, Math.min(127, Math.round(velocity * 127))) : 92,
      },
      release,
    );
  }
  messages.sort((a, b) => a.tick - b.tick || a.status - b.status);

  const track = strings
    ? [0, 0xc1, 107]
    : [0, 0xff, 0x51, 3, tempo >> 16, (tempo >> 8) & 0xff, tempo & 0xff, 0, 0xc0, tubularBells];
  if (score && !strings) track.push(0, 0xff, 0x58, 4, score.meter, 2, 24, 8);
  if (score?.key) {
    const name = strings ? 'Plucked strings' : 'Bell melody';
    track.push(0, 255, 3, name.length, ...new TextEncoder().encode(name));
    if (!strings) {
      const fifths =
        ['Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'].indexOf(score.key) -
        6;
      if (fifths >= -6) track.push(0, 255, 0x59, 2, fifths & 255, 0);
    }
  }
  let cursor = 0;
  for (const messagesNote of messages) {
    const { tick, status, midi } = messagesNote;
    writeDelta(track, tick - cursor);
    track.push(status + Number(strings), midi, messagesNote.level ?? 0);
    cursor = tick;
  }
  // Keep the last written rest so a MIDI loop lasts a whole number of bars.
  writeDelta(track, score ? Math.max(0, Math.round(score.total * ppq) - cursor) : 0);
  track.push(0xff, 0x2f, 0);

  return track;
}

// Solo exports stay format 0. Separate tracks let a DAW mute the backing
// without merging a simultaneous unison with the bell part.
export function toMidi(events, bpm = 96, score, backing = []) {
  const tracks = [makeTrack(events, bpm, score)];
  if (backing.length) {
    const notes = backing.map(({ midi, beat, beats, velocity }) => ({
      midi,
      time: (beat * 60000) / bpm,
      duration: (beats * 60000) / bpm,
      velocity,
    }));
    tracks.push(makeTrack(notes, bpm, score, true));
  }
  const file = new Uint8Array(14 + tracks.reduce((size, t) => size + 8 + t.length, 0));
  file.set([77, 84, 104, 100, 0, 0, 0, 6, 0, tracks.length - 1, 0, tracks.length, ppq >> 8, ppq & 255]);
  const view = new DataView(file.buffer);
  let pos = 14;
  for (const track of tracks) {
    file.set([77, 84, 114, 107], pos);
    view.setUint32(pos + 4, track.length);
    file.set(track, pos + 8);
    pos += 8 + track.length;
  }
  return file;
}
