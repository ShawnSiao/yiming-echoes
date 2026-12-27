const maxBytes = 2 * 1024 * 1024;
const keyByFifths = ['B', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];

function reject(zh = 'MIDI 数据不完整或格式有误。', en = 'The MIDI file is incomplete or malformed.') {
  throw Object.assign(new Error(zh), { zh, en });
}

// Standard MIDI files use big-endian integers and 1–4 byte variable lengths.
// The reader is bounded by the current chunk, including while reading metadata.
function decode(bytes) {
  if (!(bytes instanceof Uint8Array)) reject();
  if (bytes.length > maxBytes)
    reject('请选择不超过 2 MiB 的 MIDI 文件。', 'Choose a MIDI file up to 2 MiB.');
  let pos = 0,
    limit = bytes.length;
  const byte = () => {
    if (pos >= limit) reject();
    return bytes[pos++];
  };
  const word = () => byte() * 256 + byte();
  const uint32 = () => word() * 65536 + word();
  const tag = () => String.fromCharCode(byte(), byte(), byte(), byte());
  const variable = () => {
    let value = 0;
    for (let i = 0; i < 4; i++) {
      const b = byte();
      value = value * 128 + (b & 127);
      if (b < 128) return value;
    }
    reject();
  };
  if (tag() !== 'MThd') reject('请选择标准 MIDI 文件。', 'Choose a Standard MIDI File.');
  const header = uint32();
  if (header < 6 || header + pos > limit) reject();
  const format = word(),
    count = word(),
    ppq = word();
  if (format > 1 || (format === 0 && count !== 1) || !ppq || ppq & 0x8000)
    reject('仅支持按拍计时的 MIDI 0 型或 1 型文件。', 'Use a format 0 or 1 MIDI file with PPQ timing.');
  if (!count || count > 128) reject('请选择 1 至 128 轨的文件。', 'Choose a file with 1–128 tracks.');
  pos = 8 + header;

  const tracks = [],
    meta = new Map();
  let lastTick = 0,
    noteCount = 0;
  for (let index = 0; index < count; index++) {
    if (tag() !== 'MTrk') reject();
    const length = uint32();
    limit = pos + length;
    if (limit > bytes.length) reject();
    let tick = 0,
      status = 0,
      name = '',
      ended = false;
    const notes = [],
      active = new Map();
    while (pos < limit) {
      tick += variable();
      if (bytes[pos] >= 128) status = byte();
      else if (!status || status >= 0xf0) reject();

      if (status === 0xff) {
        const type = byte(),
          size = variable();
        if (size + pos > limit) reject();
        if (type === 0x2f) {
          if (size) reject();
          ended = true;
          break;
        }
        if (type === 3 && !name) {
          name = new TextDecoder()
            .decode(bytes.subarray(pos, pos + Math.min(size, 240)))
            .replace(/[\x00-\x1f]/g, ' ')
            .trim()
            .slice(0, 64);
        }
        // Type 1 conductor data can reside on a different track. Take the
        // earliest tempo, meter and key in musical time, not file order.
        if ([0x51, 0x58, 0x59].includes(type) && (!meta.has(type) || tick < meta.get(type).tick))
          meta.set(type, { tick, data: bytes.subarray(pos, pos + size) });
        pos += size;
        continue;
      }
      if (status === 0xf0 || status === 0xf7) {
        const size = variable();
        if (pos + size > limit) reject();
        pos += size;
        continue;
      }
      if (status >= 0xf0) reject();
      const kind = status >> 4,
        channel = status & 15;
      const midi = byte(),
        velocity = kind === 12 || kind === 13 ? 0 : byte();
      if (midi > 127 || velocity > 127) reject();
      if (channel === 9 || (kind !== 8 && kind !== 9)) continue;
      const key = 128 * channel + midi;
      if (active.has(key)) {
        active.get(key).end = tick;
        active.delete(key);
      }
      if (kind === 9 && velocity > 0) {
        if (++noteCount > 32768)
          reject('全曲最多支持 32768 个音。', 'Use at most 32,768 pitched notes in the file.');
        const note = { start: tick, midi, velocity: velocity / 127 };
        active.set(key, note);
        notes.push(note);
      }
    }
    if (!ended) reject();
    for (const note of active.values()) note.end = tick;
    if (notes.length) tracks.push({ index, name: name || `Track ${index + 1}`, notes });
    lastTick = Math.max(lastTick, tick);
    pos = limit;
    limit = bytes.length;
  }
  if (!tracks.length) reject('没有找到可演奏的非鼓音轨。', 'No playable non-percussion track was found.');
  const tempo = meta.get(0x51)?.data,
    time = meta.get(0x58)?.data,
    key = meta.get(0x59)?.data;
  if ((tempo && tempo.length !== 3) || (time && time.length !== 4) || (key && key.length !== 2)) reject();
  const micros = tempo ? tempo[0] * 65536 + tempo[1] * 256 + tempo[2] : 500000;
  if (!micros) reject();
  const bpm = Math.round(6000000000 / micros) / 100;
  const meter = time ? (time[0] * 4) / 2 ** time[1] : 4;
  if (!Number.isInteger(meter) || meter < 1 || meter > 12)
    reject('每小节需包含 1 到 12 个完整四分拍。', 'Use 1–12 whole quarter-note beats per measure.');
  // Minor signatures use the relative major for movable-do numbered notation.
  const fifths = key ? (key[0] >= 128 ? key[0] - 256 : key[0]) : 0;
  if (Math.abs(fifths) > 7) reject();
  return { tracks, ppq, lastTick, bpm, meter, key: keyByFifths[fifths + 7] };
}

function fold(midi) {
  while (midi < 48) midi += 12;
  while (midi > 96) midi -= 12;
  return midi;
}

export function readMidi(bytes, title = 'My MIDI', trackIndex) {
  const { tracks, ppq, lastTick, bpm, meter, key } = decode(bytes);
  const named = tracks.find((track) => /melody|lead|主旋律|主奏/i.test(track.name));
  const selected = trackIndex ?? (named ?? tracks[0]).index;
  if (!tracks.some((track) => track.index === selected))
    reject('请选择包含旋律的音轨。', 'Select an available melody track.');
  const quantize = (tick) => Math.round((tick * 4) / ppq) / 4;
  const melody = new Map(),
    accompaniment = [];
  let length = quantize(lastTick);
  for (const track of tracks) {
    for (const note of track.notes) {
      const beat = quantize(note.start);
      const beats = Math.max(0.25, quantize(note.end) - beat);
      length = Math.max(length, beat + beats);
      const event = { beat, beats, midi: note.midi, velocity: note.velocity };
      // Select the top voice before folding registers onto the bell rack.
      const lead = melody.get(beat);
      if (track.index === selected && (!lead || lead.midi < note.midi)) {
        if (lead) accompaniment.push(lead);
        melody.set(beat, event);
      } else accompaniment.push(event);
    }
  }
  const measures = Math.ceil(length / meter);
  if (measures > 512) reject('MIDI 最多支持 512 小节。', 'Use a MIDI file of at most 512 measures.');
  if (melody.size > 4096) reject('旋律最多支持 4096 个音。', 'Use at most 4096 melody notes.');
  for (const note of accompaniment) note.midi = fold(note.midi);
  accompaniment.sort((a, b) => a.beat - b.beat || a.midi - b.midi);
  const notes = [],
    sections = [];
  let cursor = 0;
  const barLeft = () => meter - (cursor % meter);
  function restUntil(end) {
    while (cursor < end) {
      const beats = Math.min(end - cursor, barLeft());
      notes.push({ midi: null, beats });
      cursor += beats;
    }
  }
  // The selected track is chronological. Clip gates at the next onset or
  // barline so a single sustained strike never becomes two practice prompts.
  const lead = [...melody.values()];
  let block = -1;
  for (const [i, note] of lead.entries()) {
    restUntil(note.beat);
    const phrase = Math.floor(note.beat / (8 * meter));
    if (phrase !== block) {
      const n = sections.length + 1;
      sections.push({ bar: block < 0 ? 1 : phrase * 8 + 1, zh: `第 ${n} 段`, en: `Phrase ${n}` });
      block = phrase;
    }
    const beats = Math.min(note.beats, barLeft(), (lead[i + 1]?.beat ?? length) - cursor);
    notes.push({ midi: fold(note.midi), beats });
    cursor += beats;
  }
  restUntil(measures * meter);
  const song = {
    id: 'imported',
    zh: title,
    en: title,
    key,
    meter,
    bpm,
    notes,
    sections,
    accompaniment,
    creditZh: '本地 MIDI',
    creditEn: 'Local MIDI',
  };
  return { song, selected, tracks: tracks.map(({ index, name }) => ({ index, name })) };
}
