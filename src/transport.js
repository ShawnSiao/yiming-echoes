import { BeatJudge, spanOf } from './music.js';

// Audio is queued slightly ahead of the playhead. Visuals use elapsed time,
// so a slow frame never inserts a pause between two scheduled strikes.
export class Transport {
  constructor(sound, update, pulse, finished) {
    Object.assign(this, { sound, update, pulse, finished });
    this.mode = 'idle';
    this.metro = false;
    this.ensemble = true;
  }
  load(score) {
    this.stop();
    this.score = score;
    this.bpm = score.bpm;
    this.loop = null;
    this.seek(0);
  }
  get running() {
    return this.mode === 'demo' || this.mode === 'rhythm';
  }
  get range() {
    return spanOf(this.score, this.loop);
  }
  get current() {
    return this.score.events[this.cursor];
  }
  get target() {
    return this.mode === 'rhythm' ? this.judge.notes[this.judge.offset] : this.current;
  }
  get beat() {
    return this.mode === 'paused'
      ? this.pausedBeat
      : this.running
        ? this.anchor + ((performance.now() - this.zero) * this.bpm) / 60000
        : this.current.beat;
  }
  stop() {
    clearInterval(this.timer);
    this.sound.hush();
    this.mode = 'idle';
  }
  seek(index) {
    this.stop();
    if (index < this.range.from || index >= this.range.until) this.loop = null;
    this.cursor = Math.max(0, Math.min(this.score.events.length - 1, index));
    this.mode = 'guide';
    this.wrongs = 0;
    this.skipRests();
    this.startOrder = this.current.order;
  }
  skipRests() {
    const next = this.score.attacks[this.current.order];
    if (next && next.index < this.range.until) this.cursor = next.index;
    else this.cursor = this.score.attacks[this.current.order - 1].index;
  }
  setLoop(section) {
    // A silent phrase has no target for Follow. Keep practice on a playable phrase.
    if (section && !this.score.attacks.some((n) => n.index >= section.from && n.index < section.until))
      return;
    this.loop = section;
    if (section) this.seek(section.from);
    else this.seek(this.cursor);
  }
  schedule(mode, startBeat, loopAt) {
    const resume = this.mode === 'paused' && this.resumeMode === mode;
    if (loopAt === undefined) this.stop();
    this.sound.unlock();
    this.mode = mode;
    const { events, attacks, meter } = this.score;
    const { until, end } = this.range;
    const frame = this.current,
      start = startBeat ?? frame.beat;
    this.anchor = resume
      ? this.pausedBeat
      : start - (mode === 'rhythm' && loopAt === undefined ? meter : 0);
    this.zero = loopAt ?? performance.now() + (resume ? 0 : 70);
    let queue = !resume && start < frame.beat ? this.range.from : frame.index;
    if (resume) while (queue < until && events[queue].beat <= this.anchor) queue++;
    let next = queue;
    const bed = this.score.accompaniment ?? [];
    let stringIndex = 0;
    while (
      stringIndex < bed.length &&
      (resume ? bed[stringIndex].beat <= this.anchor : bed[stringIndex].beat < start)
    )
      stringIndex++;
    let clickAt = resume ? Math.floor(this.anchor) + 1 : Math.ceil(this.anchor - 1e-6),
      visualBeat = -Infinity;
    const seconds = 60 / this.bpm;
    if (mode === 'rhythm') {
      if (resume) this.judge.tempo(this.bpm);
      else
        this.judge = new BeatJudge(
          attacks.filter((n) => n.index >= queue && n.index < until),
          this.bpm,
        );
      this.countInEnd = resume ? this.countInEnd : start;
    }
    const advance = () => {
      const now = this.beat;
      const ahead = now + 0.125 / seconds;
      const previousTarget = this.target;
      if (mode === 'demo') {
        while (queue < until && events[queue].beat <= ahead) {
          const event = events[queue++];
          if (event.midi !== null && event.beat > now - 0.15 / seconds)
            this.sound.pitch(
              event.midi,
              event.beat % meter === 0 ? 0.91 : 0.78,
              Math.max(0, (event.beat - this.beat) * seconds),
              event.beats * seconds,
              event.slot,
              this.pan?.(event.midi),
            );
        }
      } else this.judge.expire(now);
      while (stringIndex < bed.length && bed[stringIndex].beat < end && bed[stringIndex].beat <= ahead) {
        const a = bed[stringIndex++];
        if (this.ensemble && a.beat > now - 0.12 / seconds)
          this.sound.accompany(
            a.midi,
            a.velocity,
            Math.max(0, (a.beat - this.beat) * seconds),
            Math.min(a.beats, end - a.beat) * seconds,
          );
      }
      while (clickAt < end && clickAt <= ahead) {
        if ((this.metro || mode === 'rhythm') && clickAt >= now - 0.08 / seconds)
          this.sound.click(clickAt % meter === 0, Math.max(0, (clickAt - this.beat) * seconds));
        clickAt++;
      }
      if (now >= end) {
        if (mode === 'rhythm') this.judge.expire(end + 1);
        return this.complete();
      }
      if (next < until && now >= events[next].beat) {
        while (next < until && now >= events[next].beat) this.cursor = next++;
        this.update();
        if (mode === 'demo' && this.current.midi !== null) this.pulse(this.current);
        visualBeat = Math.floor(now);
      } else if (Math.floor(now) !== visualBeat || previousTarget !== this.target) {
        visualBeat = Math.floor(now);
        this.update();
      }
    };
    this.timer = setInterval(advance, 18);
    advance();
  }
  pause() {
    if (!this.running) return;
    this.pausedBeat = this.beat;
    this.resumeMode = this.mode;
    this.stop();
    this.mode = 'paused';
  }
  complete() {
    const mode = this.mode;
    clearInterval(this.timer);
    if (this.loop) {
      if (mode === 'guide') this.seek(this.loop.from);
      else {
        const { start, end } = this.range;
        const boundary = this.zero + ((end - this.anchor) * 60000) / this.bpm;
        this.cursor = this.loop.from;
        this.schedule(mode, start, Math.max(boundary, performance.now() - 80));
      }
      this.update();
      return;
    }
    this.mode = 'finished';
    this.finished(mode);
  }
  answer(midi) {
    if (this.mode === 'rhythm') {
      const ok = this.judge.play(this.beat, midi);
      this.update();
      return ok;
    }
    if (this.mode !== 'guide') return true;
    if (this.current.midi !== midi) {
      this.wrongs++;
      return false;
    }
    if (this.ensemble && this.score.accentMap) {
      // Free-time playing never triggers an attack after the player's note.
      for (const a of this.score.accentMap.get(this.current.beat) ?? [])
        this.sound.accompany(a.midi, a.velocity, 0, (a.beats * 60) / this.bpm);
    }
    const next = this.score.attacks[this.current.order + 1];
    if (!next || next.index >= this.range.until) this.complete();
    else this.cursor = next.index;
    return true;
  }
}
