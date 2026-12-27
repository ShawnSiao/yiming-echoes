import { repertoire } from './repertoire.js';
import { keys, pitchName, parseNotation, tonic, degree } from './notation.js';
import { Transport } from './transport.js';
import { arrange, sectionAt, keyboardFor, diatonic, black, ming, toPerformance } from './music.js';
import {
  bellLabels,
  drawPage,
  drawKeys,
  scoreBar,
  figure,
  timeString,
  prettyKey,
  escapeText as esc,
} from './sheet.js';
import { encode } from './score.js';
import { toMidi } from './midi.js';

const $ = (s) => document.querySelector(s);
const songs = [repertoire[0], ming, ...repertoire.slice(1)].map(arrange);
const baseMap = (base) => diatonic.map((x) => x + base);

export function makeConcert({
  tr,
  lang,
  scene,
  sound,
  pads,
  flash,
  clearLights,
  panel,
  closePanel,
  saved,
  save,
  icon,
}) {
  const root = $('#concert');
  const trSong = (s) => esc(s[lang()]);
  const credit = (s) => esc(tr(s.creditEn, s.creditZh));
  const btn = (action, text = '', symbol = '', style = '', attrs = '') =>
    '<button data-music="' +
    action +
    '" class="' +
    style +
    '" ' +
    attrs +
    '>' +
    icon(symbol) +
    text +
    '</button>';
  const tool = (action, label, id, cls = '') =>
    btn(action, '', id, 'tool ' + cls, 'title="' + label + '" aria-label="' + label + '"');
  const t = new Transport(sound, update, pulse, finish);
  let selected = songs[0],
    free = false,
    base = 60,
    mapping = baseMap(base),
    currentKey = 'C',
    marked,
    recording = false,
    origin = 0,
    events = [],
    previousTake = [],
    recordTimer,
    playing = false,
    finishText = '',
    missTimer,
    custom,
    freeKey = 'C',
    draft;
  try {
    const raw = JSON.parse(saved('personal'));
    if (raw) custom = readDraft(raw);
    const last = JSON.parse(saved('take'));
    if (Array.isArray(last)) events = last;
  } catch {}
  function readDraft(raw) {
    const notes = parseNotation(raw.text, raw.key, raw.meter);
    if (!notes.some((n) => n.midi !== null))
      throw { en: 'Include at least one pitch.', zh: '请至少写一个有音高的音符。' };
    const title = raw.title.trim();
    return arrange({
      id: 'mine',
      raw,
      notes,
      meter: raw.meter,
      bpm: raw.bpm,
      key: raw.key,
      zh: title || '我的乐谱',
      en: title || 'My score',
      creditZh: '自填简谱',
      creditEn: 'Personal score',
      sections: Array.from(
        { length: Math.ceil(notes.reduce((sum, n) => sum + n.beats, 0) / raw.meter / 4) },
        (_, i) => ({
          bar: i * 4 + 1,
          zh: '第 ' + (i + 1) + ' 段',
          en: 'Phrase ' + (i + 1),
        }),
      ),
    });
  }
  function allSongs() {
    return custom ? [...songs, custom] : songs;
  }
  function enter(id) {
    leave();
    root.hidden = false;
    free = id === 'free';
    root.classList.toggle('improv', free);
    if (!free) {
      selected =
        allSongs().find((s) => s.id === id) ??
        allSongs().find((s) => s.id === saved('lastSong')) ??
        songs[0];
      t.load(selected);
      save('lastSong', selected.id);
    }
    const url = new URL(location.href);
    if (!url.hash) {
      if (!free && selected.id === 'mine') url.searchParams.delete('song');
      else url.searchParams.set('song', free ? 'free' : selected.id);
      history.replaceState(null, '', url);
    }
    currentKey = free ? freeKey : selected.key;
    base = 60;
    mapping = baseMap(base);
    finishText = '';
    mount();
  }
  function leave() {
    t.stop();
    clearTimeout(missTimer);
    clearTimeout(recordTimer);
    if (recording) endRecording();
    recording = playing = false;
    clearLights();
    pads.forEach((p) => p.classList.remove('target'));
    root.hidden = true;
    root.innerHTML = '';
  }
  function mount() {
    if (root.hidden) return;
    const name = free ? tr('Free play', '自由演奏') : trSong(selected);
    const key = prettyKey(currentKey);
    root.innerHTML =
      '<div class="concert-heading">' +
      btn('library', name, '', 'song-name') +
      '<div class="composer">' +
      (free ? tr('Chromatic bells', '半音编钟') + ' · C3 – C7' : credit(selected)) +
      '</div></div>' +
      '<div class="desk">' +
      '<div class="readout">' +
      btn('library', tr('Scores', '曲库'), 'library', 'library-button') +
      '<div id="section-name"></div><span id="now-note" aria-live="polite"></span>' +
      (free
        ? btn('tonality', '1 = ' + key, '', 'plain')
        : btn('score', tr('Full score', '全谱'), 'score', 'plain')) +
      '</div>' +
      (free
        ? '<div class="take-line"><div id="played"></div></div>'
        : '<div class="score-strip">' +
          tool('prev', tr('Previous bar', '上一小节'), 'prev') +
          '<div class="meter-info"><b>1 = ' +
          key +
          '</b><span>' +
          selected.meter +
          '/4</span><span class="beats" aria-hidden="true">' +
          '<i></i>'.repeat(selected.meter) +
          '</span></div><div id="paper"></div>' +
          tool('nextbar', tr('Next bar', '下一小节'), 'next') +
          '</div><div class="timeline"><div id="fill"></div></div>') +
      '<div id="transport"></div>' +
      '<div class="manual">' +
      tool('down', tr('Lower octave [', '降低八度 ['), 'prev') +
      '<div id="keybed"></div>' +
      tool('up', tr('Higher octave ]', '升高八度 ]'), 'next') +
      '</div></div>';
    marked = '';
    controls();
    update();
    scene().reframe();
  }
  function controls() {
    if (free) {
      const short =
        events.length >= 3 && events.length <= 16 && events.every((n) => diatonic.includes(n.midi - 60));
      $('#transport').innerHTML =
        recording || playing
          ? btn('stop', tr('Stop', '停止'), 'stop', 'accent') +
            '<span class="counter">' +
            (recording ? tr('Recording', '录制中') : tr('Playing', '回放中')) +
            ' <b id="take-count">' +
            events.length +
            '</b></span>'
          : btn('record', events.length ? tr('Retake', '重录') : tr('Record', '录制'), 'record', 'rec') +
            (events.length
              ? btn('listen', tr('Listen', '回放'), 'play', 'accent') + btn('midi', 'MIDI', 'download')
              : '') +
            (short ? btn('share', tr('Challenge', '出题'), 'share') : '') +
            (!events.length ? btn('edit', tr('Write score', '写简谱'), 'pen') : '');
      return;
    }
    const paused = t.mode === 'paused',
      running = t.running;
    const demo = t.mode === 'demo',
      rhythm = t.mode === 'rhythm';
    $('#transport').innerHTML =
      tool('restart', tr('From the start', '从头开始'), 'replay') +
      btn(
        'demo',
        demo
          ? tr('Pause', '暂停')
          : paused && t.resumeMode === 'demo'
            ? tr('Resume', '继续')
            : tr('Demo', '示范'),
        demo ? 'pause' : 'play',
        demo ? 'accent' : '',
      ) +
      btn('guide', tr('Follow', '跟奏'), 'free', t.mode === 'guide' ? 'accent' : '') +
      btn(
        'rhythm',
        rhythm
          ? tr('Pause', '暂停')
          : paused && t.resumeMode === 'rhythm'
            ? tr('Resume', '继续')
            : tr('Rhythm', '节奏'),
        rhythm ? 'pause' : 'pulse',
        rhythm ? 'accent' : '',
      ) +
      '<span class="divider"></span>' +
      btn('tempo', '♩ ' + t.bpm, '', 'bpm', 'title="' + tr('Tempo and metronome', '速度与节拍器') + '"') +
      tool('loop', tr('Loop this phrase', '循环当前乐段'), 'loop', t.loop ? 'active' : '') +
      tool('settings', tr('Score tools', '乐谱工具'), 'dots');
  }
  function instrument(midi, replayLayout) {
    const event = free ? null : t.target;
    const map = replayLayout ?? (event && event.midi !== null ? event : keyboardFor(midi ?? base, base));
    mapping = free && !playing ? baseMap(map.base) : map.mapping;
    if (!$('#keybed').children.length || base !== map.base || $('#keybed').dataset.key !== currentKey) {
      base = map.base;
      if (free) $('#section-name').textContent = 'C' + (base / 12 - 1) + ' – C' + base / 12;
      $('#keybed').dataset.key = currentKey;
      $('#keybed').innerHTML = drawKeys(base, currentKey);
      $('[data-music=up]').disabled = base >= 84;
      $('[data-music=down]').disabled = base <= 48;
    }
    const signature = mapping.join('-') + currentKey;
    if (signature !== marked) {
      bellLabels(pads, mapping, currentKey);
      marked = signature;
    }
    pads.forEach((pad, i) =>
      pad.classList.toggle(
        'target',
        !!event && event.midi !== null && i === event.slot && t.mode !== 'finished',
      ),
    );
    for (const key of $('#keybed').children)
      key.classList.toggle('target', !!event && t.mode !== 'finished' && +key.dataset.piano === event.midi);
  }
  function update() {
    if (root.hidden) return;
    instrument();
    if (free) {
      $('#section-name').textContent = 'C' + (base / 12 - 1) + ' – C' + base / 12;
      if (!$('#played').children.length && !recording) showTake();
      scene().chapter(0, 0);
      return;
    }
    const n = t.target ?? t.current,
      part = sectionAt(selected, n.index);
    const beats = $('.beats');
    const count = t.mode === 'rhythm' && t.beat < t.countInEnd;
    const currentBeat = Math.floor(t.beat - (count ? t.countInEnd : 0));
    const inBar = ((currentBeat % selected.meter) + selected.meter) % selected.meter;
    for (const [i, dot] of Array.from(beats.children).entries()) {
      dot.classList.toggle('on', i === inBar && t.mode !== 'finished');
    }
    if (!$('#paper [data-index="' + n.index + '"]')) {
      const paper = $('#paper');
      paper.innerHTML = drawPage(selected, n.measure, paper.clientWidth);
    }
    const bar = selected.bars.length;
    $('#section-name').innerHTML =
      '<span>' + trSong(part) + '</span><b>' + (n.measure + 1) + ' / ' + bar + '</b>';
    for (const token of document.querySelectorAll('#paper button')) {
      const num = +token.dataset.index;
      token.classList.toggle('playing', num === n.index && t.mode !== 'finished');
      token.classList.toggle('past', num < n.index || t.mode === 'finished');
    }
    const active = $('#paper .playing');
    if (active) {
      const paper = $('#paper'),
        box = paper.getBoundingClientRect(),
        mark = active.getBoundingClientRect();
      if (mark.left < box.left || mark.right > box.right)
        paper.scrollLeft += mark.left - box.left - box.width * 0.36;
    }
    const current = t.mode === 'finished' ? selected.total : Math.max(0, t.beat);
    $('#fill').style.width = Math.min(100, (current / selected.total) * 100) + '%';
    const now = $('#now-note');
    now.parentElement.classList.toggle('complete', t.mode === 'finished');
    const meterPitch = n.midi === null ? tr('Rest', '休止') : pitchName(n.midi, currentKey);
    now.textContent =
      t.mode === 'finished'
        ? finishText
        : t.mode === 'rhythm'
          ? t.beat < t.countInEnd
            ? tr('Ready ', '预备 ') + Math.min(selected.meter, Math.ceil(t.countInEnd - t.beat))
            : '✓ ' + t.judge.hits + ' / ' + t.judge.notes.length
          : t.mode === 'demo'
            ? timeString((current * 60) / t.bpm) + ' / ' + timeString((selected.total * 60) / t.bpm)
            : t.mode === 'paused'
              ? tr('Paused · ', '已暂停 · ') + meterPitch
              : tr('Play ', '请敲 ') + meterPitch;
    scene().chapter(Math.min(5, Math.floor((6 * current) / selected.total)), t.mode === 'finished' ? 1 : 0);
  }
  function pulse(n) {
    flash(n.slot, false, Math.min(370, (n.beats * 42000) / t.bpm), false);
    lightKey(n.midi);
  }
  function lightKey(midi) {
    const key = $('#keybed [data-piano="' + midi + '"]');
    if (!key) return;
    clearTimeout(key.timer);
    key.classList.add('pressed');
    key.timer = setTimeout(() => key.classList.remove('pressed'), 180);
  }
  function finish(mode) {
    finishText =
      mode === 'rhythm'
        ? tr('Accuracy ', '准确率 ') + t.judge.accuracy + '%'
        : mode === 'guide'
          ? tr('Done · ', '完成 · ') +
            (t.score.attacks.length - t.startOrder) +
            tr(' notes', ' 音') +
            (t.wrongs ? ' · ' + t.wrongs + tr(' misses', ' 错') : ' ✓')
          : tr('End of score', '全曲示范结束');
    update();
    controls();
    scene().celebrate();
  }
  function perform(midi, slot) {
    if (playing || (!free && t.mode === 'demo')) return;
    slot ??= keyboardFor(midi, base).slot;
    if (free) {
      if (recording) {
        const stamp = performance.now();
        if (!events.length) origin = stamp;
        events.push({ midi, base, time: Math.round(stamp - origin) });
        $('#take-count').textContent = events.length;
      }
      $('#now-note').textContent = pitchName(midi, freeKey);
      showTake(midi);
      if (events.length === 4096 && recording) stopTake();
    } else if (t.mode === 'paused' || t.mode === 'finished') {
      // Let players try a note without discarding a paused position.
      $('#now-note').textContent = pitchName(midi, currentKey);
    }
    const ok = free || t.answer(midi);
    sound.pitch(midi, 0.94, 0, 0, slot);
    if (mapping[slot] === midi) flash(slot, !ok, 220, false);
    else scene().hit(slot);
    lightKey(midi);
    if (!free) {
      if (t.mode === 'guide') update();
      clearTimeout(missTimer);
      if (!ok) {
        $('#now-note').textContent =
          t.mode === 'rhythm'
            ? tr('Off beat or pitch', '音高或节拍有误')
            : pitchName(midi, currentKey) + ' → ' + pitchName(t.current.midi, currentKey);
        missTimer = setTimeout(update, 550);
      }
    }
  }
  function showTake(midi) {
    const page = $('#played');
    const tile = (m) =>
      '<span class="take-note">' + figure(m, currentKey) + '<b>' + pitchName(m, currentKey) + '</b></span>';
    if (midi !== undefined) {
      page.querySelector('p')?.remove();
      page.insertAdjacentHTML('beforeend', tile(midi));
      if (page.children.length > 28) page.firstElementChild.remove();
    } else {
      page.innerHTML =
        events
          .slice(-28)
          .map((e) => tile(e.midi))
          .join('') ||
        '<p>' +
          tr(
            'Play the bells or keys. Use [ and ] to change octave.',
            '敲钟或按琴键演奏，左右箭头切换八度。',
          ) +
          '</p>';
    }
    page.scrollLeft = page.scrollWidth;
  }
  function endRecording() {
    if (events.length) save('take', JSON.stringify(events));
    else events = previousTake;
    previousTake = [];
  }
  function stopTake() {
    if (recording) {
      endRecording();
      showTake();
    }
    recording = playing = false;
    clearTimeout(recordTimer);
    sound.hush();
    instrument();
    controls();
  }
  function replay() {
    sound.unlock();
    playing = true;
    controls();
    $('#played').innerHTML = '';
    let i = 0;
    const start = performance.now();
    function next() {
      const { midi, base: recordedBase } = events[i++];
      const layout = keyboardFor(midi, recordedBase ?? base);
      instrument(midi, layout);
      flash(layout.slot, false, 200, false);
      lightKey(midi);
      showTake(midi);
      sound.pitch(midi, 0.92, 0, 0, layout.slot);
      $('#now-note').textContent = pitchName(midi, currentKey);
      if (i < events.length)
        recordTimer = setTimeout(next, Math.max(0, start + events[i].time - performance.now()));
      else {
        playing = false;
        instrument();
        controls();
      }
    }
    next();
  }
  async function share() {
    const notes = events.map((e, i) => ({
      note: diatonic.indexOf(e.midi - 60),
      delay: i ? e.time - events[i - 1].time : 0,
    }));
    const url = new URL(location.href);
    url.search = '';
    url.hash = encode(notes);
    try {
      await navigator.clipboard.writeText(url.href);
      $('#now-note').textContent = tr('Link copied', '链接已复制');
    } catch {
      show(tr('Challenge link', '挑战链接'), '<input readonly aria-label="URL">');
      $('dialog input').value = url.href;
      $('dialog input').select();
    }
  }
  function pause() {
    if (playing || recording) stopTake();
    if (t.running) {
      t.pause();
      controls();
      update();
    }
  }
  function show(title, html, kind = '') {
    pause();
    panel(title, html);
    $('dialog').className = 'music-dialog ' + kind;
    $('dialog').scrollTop = 0;
  }
  function help() {
    show(
      tr('Playing the bells', '演奏指南'),
      [
        tr(
          'Each bell has a face and an edge. Its number is the scale degree in this key. The letter is the sounding pitch. Dots above and below move by octaves.',
          '每口钟敲正面和侧面得到两个音。数字按当前调号表示音阶级数，字母是实际音高。上点升八度，下点降八度。',
        ),
        tr(
          'A line under a number halves its length. A second line halves it again. A dot adds half a beat value, a dash extends by one beat. 0 is a rest.',
          '一道减时线为半拍，两道为四分之一拍。右边附点增加原时值的一半，横线延长一拍，0 是休止。',
        ),
        tr(
          'Follow the printed numbers with 1–7. The highlighted note supplies the octave and accidental. Play white keys with A S D F J K L ; and black keys with W E T Y U. In Free Play, [ and ] shift octaves.',
          '按 1–7 跟着简谱弹，当前音的八度和升降号会自动匹配。白键用 A S D F J K L 和分号，黑键用 W E T Y U。自由演奏可按 [ 和 ] 换八度。',
        ),
        free
          ? tr(
              'Record up to 4,096 strikes. Your last take stays on this device. Export it as MIDI before recording again. A short C4–C5 natural-note take of 3–16 notes can also become a memory challenge.',
              '录奏最多保存 4096 次敲击，最近一次留在本机。重录前可导出 MIDI。C4–C5 的自然音录下 3–16 个即可生成记忆挑战。',
            )
          : tr(
              'Follow waits for the indicated note. In Rhythm, listen for the count-in, then match pitch and beat. Bells shift registers and tune to accidentals automatically. Tap any note to start there.',
              '跟奏会等你弹对才继续。节奏模式先听一小节预备拍，再按拍敲出正确音高。钟面会随乐谱自动换音区、切换升降音。点谱面上的音可从那里开始。',
            ),
        tr(
          'In the score, use the circular arrows to loop a phrase. The tempo button also controls the practice click.',
          '谱面下的双箭头可循环乐段，点速度数字可开关示范节拍器。',
        ),
      ]
        .map((s) => '<p>' + s + '</p>')
        .join(''),
    );
  }
  function library() {
    show(
      tr('Music library', '曲库'),
      '<div class="song-list">' +
        allSongs()
          .map((s, i) =>
            btn(
              'choose',
              '<span class="order">' +
                String(i + 1).padStart(2, '0') +
                '</span><span><b>' +
                trSong(s) +
                '</b><em>' +
                credit(s) +
                '</em></span>' +
                '<span class="length">' +
                tr(s.bars.length + ' bars', s.bars.length + ' 小节') +
                ' <i>' +
                timeString((s.total * 60) / s.bpm) +
                '</i></span>',
              '',
              s === selected && !free ? 'selected' : '',
              'data-id="' + s.id + '"',
            ),
          )
          .join('') +
        '</div>' +
        '<div class="dialog-foot">' +
        btn('edit', tr('Write score', '写简谱'), 'pen') +
        btn('freestyle', tr('Free play', '自由演奏'), 'free') +
        '</div>',
      'library-dialog',
    );
  }
  function book() {
    show(
      trSong(selected),
      '<div class="book-meta"><span>' +
        credit(selected) +
        '</span><b>1 = ' +
        prettyKey(selected.key) +
        '　' +
        selected.meter +
        '/4　♩ ' +
        t.bpm +
        '</b></div>' +
        selected.sections
          .map((part, i) => {
            const until = selected.sections[i + 1]?.bar - 1 || selected.bars.length;
            return (
              '<h3>' +
              trSong(part) +
              '</h3><div class="book-line">' +
              selected.bars
                .slice(part.bar - 1, until)
                .map((bar, j) => scoreBar(selected, part.bar - 1 + j))
                .join('') +
              '</div>'
            );
          })
          .join('') +
        '<div class="dialog-foot">' +
        btn('midi', tr('Export MIDI', '导出 MIDI'), 'download') +
        btn('edit', tr('Write score', '写简谱'), 'pen') +
        '</div>',
      'score-book',
    );
    const active = $('dialog [data-index="' + (t.target ?? t.current).index + '"]');
    active.classList.add('playing');
    if (t.cursor > 4) active.scrollIntoView({ block: 'center' });
  }
  function selectKeys(value) {
    return (
      '<select aria-label="' +
      tr('Key', '调号') +
      '" id="user-key">' +
      keys
        .map(
          (k) =>
            '<option value="' +
            k +
            '" ' +
            (value === k ? 'selected' : '') +
            '>' +
            prettyKey(k) +
            '</option>',
        )
        .join('') +
      '</select>'
    );
  }
  function editor() {
    const raw = draft ??
      custom?.raw ?? {
        key: 'C',
        meter: 4,
        bpm: 84,
        title: '',
        text: '1 3/ 5/ 6 5 | 3 2 1- | 5, 1 3/ 5/ 6 | 5 3 1-',
      };
    show(
      tr('Write a score', '输入简谱'),
      '<div class="editor"><input id="user-title" maxlength="32" placeholder="' +
        tr('Score title', '曲名') +
        '" value="' +
        esc(raw.title) +
        '">' +
        '<div class="fields"><label>' +
        tr('Key', '调号') +
        ' 1 = ' +
        selectKeys(raw.key) +
        '</label><label>' +
        tr('Time', '拍号') +
        ' <select id="user-meter">' +
        [2, 3, 4, 5, 6]
          .map(
            (m) =>
              '<option value="' + m + '" ' + (m === raw.meter ? 'selected' : '') + '>' + m + '/4</option>',
          )
          .join('') +
        '</select></label>' +
        '<label>♩ <input type="number" min="35" max="200" id="user-bpm" value="' +
        raw.bpm +
        '"></label></div>' +
        '<textarea id="user-notes" rows="6" spellcheck="false" aria-label="' +
        tr('Numbered notation', '数字简谱') +
        '">' +
        esc(raw.text) +
        '</textarea>' +
        '<p>' +
        tr(
          "1–7 scale · 0 rest · 1, low · 1' high · #4 / b7 accidentals. 3/ half a beat, 3// quarter beat, 3. dotted, 3- two beats. Separate bars with |.",
          "1–7 音阶，0 休止，1, 低音，1' 高音，#4 升音，b7 降音。3/ 半拍，3// 四分之一拍，3. 附点，3- 两拍，| 分小节。",
        ) +
        '</p>' +
        '<div id="invalid" role="alert"></div><div class="dialog-foot"><span>' +
        tr('Replaces your local score.', '保存会替换本机自填谱。') +
        '</span>' +
        btn('apply', tr('Save & play', '保存并演奏'), 'play', 'accent') +
        '</div></div>',
      'editor-dialog',
    );
  }
  function apply() {
    const raw = {
      title: $('#user-title').value,
      key: $('#user-key').value,
      meter: +$('#user-meter').value,
      bpm: +$('#user-bpm').value,
      text: $('#user-notes').value,
    };
    if (!Number.isInteger(raw.bpm) || raw.bpm < 35 || raw.bpm > 200) {
      $('#invalid').textContent = tr('Set tempo to 35–200 BPM.', '速度需为 35–200 之间的整数。');
      return;
    }
    try {
      custom = readDraft(raw);
    } catch (err) {
      $('#invalid').textContent = err[lang()] || String(err);
      return;
    }
    save('personal', JSON.stringify(raw));
    closePanel();
    draft = null;
    enter('mine');
  }
  function tempo() {
    show(
      tr('Tempo', '演奏速度'),
      '<div class="tempo-box"><output id="speed">' +
        t.bpm +
        ' BPM</output>' +
        '<input id="speed-control" aria-label="BPM" type="range" min="35" max="200" value="' +
        t.bpm +
        '">' +
        '<div class="rates">' +
        [0.5, 0.75, 1, 1.25]
          .map((rate) => {
            const bpm = Math.round(rate * selected.bpm);
            return btn(
              'speed',
              bpm >= 35 && bpm <= 200 ? rate + '×' : '♩ ' + Math.max(35, Math.min(200, bpm)),
              '',
              '',
              'data-rate="' + rate + '"',
            );
          })
          .join('') +
        '</div>' +
        '<label><input id="metro" type="checkbox" ' +
        (t.metro ? 'checked' : '') +
        '>' +
        tr('Metronome in demo', '示范时开启节拍器') +
        '</label></div>' +
        '<div class="dialog-foot">' +
        btn('apply-tempo', tr('Done', '确定'), '', 'accent') +
        '</div>',
    );
    $('#speed-control').oninput = (e) => ($('#speed').textContent = e.target.value + ' BPM');
  }
  function download() {
    const bpm = free ? 96 : t.bpm;
    const data = toMidi(free ? events : toPerformance(selected, bpm), bpm, free ? undefined : selected);
    const a = document.createElement('a');
    a.download = (free ? 'yiming-take' : selected.id) + '.mid';
    a.href = URL.createObjectURL(new Blob([data], { type: 'audio/midi' }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  function settings() {
    show(
      tr('Score tools', '乐谱工具'),
      '<div class="menu">' +
        btn('edit', tr('Write a score', '输入简谱'), 'pen') +
        btn('midi', tr('Export MIDI', '导出 MIDI'), 'download') +
        btn('freestyle', tr('Free play & record', '自由演奏与录制'), 'record') +
        btn('help', tr('How to play', '演奏指南'), 'help') +
        '</div>',
    );
  }
  function jump(index) {
    if ($('dialog').open) closePanel();
    t.seek(index);
    clearLights();
    controls();
    update();
  }
  async function go(mode) {
    if (t.mode === mode) t.pause();
    else {
      const song = selected;
      await sound.unlock();
      if (root.hidden || free || selected !== song || $('dialog').open) return;
      if (t.mode === 'finished') t.seek(t.range.from);
      const initial = t.cursor === t.score.attacks[t.score.events[t.range.from].order]?.index;
      t.schedule(mode, initial ? t.range.start : undefined);
    }
    controls();
    update();
  }
  function changeBase(delta) {
    if (!free || playing) return;
    instrument(Math.min(96, Math.max(48, base + delta + (delta > 0 ? 1 : 0))));
    $('#section-name').textContent = 'C' + (base / 12 - 1) + ' – C' + base / 12;
  }
  function action(b) {
    switch (b.dataset.music) {
      case 'help':
        help();
        break;
      case 'library':
        library();
        break;
      case 'choose':
        closePanel();
        enter(b.dataset.id);
        break;
      case 'score':
        book();
        break;
      case 'edit':
        editor();
        break;
      case 'apply':
        apply();
        break;
      case 'midi':
        download();
        break;
      case 'tonality':
        show(
          tr('Numbered notation', '简谱调号'),
          '<label>1 = ' +
            selectKeys(freeKey) +
            '</label><div class="dialog-foot">' +
            btn('save-key', tr('Done', '确定'), '', 'accent') +
            '</div>',
        );
        break;
      case 'save-key':
        freeKey = currentKey = $('#user-key').value;
        closePanel();
        mount();
        break;
      case 'freestyle':
        closePanel();
        enter('free');
        break;
      case 'prev':
        jump(selected.bars[Math.max(0, t.current.measure - 1)][0].index);
        break;
      case 'nextbar':
        jump(selected.bars[Math.min(selected.bars.length - 1, t.current.measure + 1)][0].index);
        break;
      case 'note': {
        const n = selected.events[+b.dataset.index];
        jump(n.index);
        if (n.midi !== null) sound.pitch(n.midi, 0.8, 0, (n.beats * 60) / t.bpm, n.slot);
        break;
      }
      case 'demo':
      case 'rhythm':
        go(b.dataset.music);
        break;
      case 'guide':
        jump(t.mode === 'finished' ? t.range.from : t.cursor);
        break;
      case 'loop': {
        const mode = t.running ? t.mode : null;
        t.setLoop(t.loop ? null : sectionAt(selected, t.cursor));
        if (mode) go(mode);
        controls();
        update();
        break;
      }
      case 'restart':
        jump(t.range.from);
        break;
      case 'tempo':
        tempo();
        break;
      case 'speed':
        $('#speed-control').value = Math.round(+b.dataset.rate * selected.bpm);
        $('#speed').textContent = $('#speed-control').value + ' BPM';
        break;
      case 'apply-tempo':
        t.bpm = +$('#speed-control').value;
        t.metro = $('#metro').checked;
        closePanel();
        controls();
        update();
        break;
      case 'settings':
        settings();
        break;
      case 'down':
        changeBase(-12);
        break;
      case 'up':
        changeBase(12);
        break;
      case 'record':
        recording = true;
        previousTake = events;
        events = [];
        sound.unlock();
        $('#played').innerHTML = '';
        controls();
        break;
      case 'stop':
        stopTake();
        break;
      case 'listen':
        replay();
        break;
      case 'share':
        share();
        break;
    }
  }
  root.addEventListener('pointerdown', (e) => {
    const k = e.target.closest('[data-piano]');
    if (k && e.button === 0) perform(+k.dataset.piano);
  });
  document.addEventListener('click', (e) => {
    if (root.hidden) return;
    const b = e.target.closest('[data-music]');
    if (b) action(b);
    const k = e.target.closest('[data-piano]');
    if (k && !e.detail) perform(+k.dataset.piano);
  });
  function keydown(e) {
    const key = e.code === 'Semicolon' ? ';' : e.key.toLowerCase();
    const white = 'asdfjkl;'.indexOf(key),
      other = 'wetyu'.indexOf(key);
    if (/^[1-8]$/.test(key)) {
      // A number follows the printed degree. Letter keys always match the piano.
      const wanted = +key,
        target = free ? null : t.target?.midi;
      if (target != null && degree(target, currentKey).number === (wanted === 8 ? 1 : wanted))
        perform(target);
      else {
        const offset = tonic(currentKey) - 60 + diatonic[wanted - 1];
        perform(base + (offset === 12 && wanted === 8 ? 12 : offset % 12));
      }
    } else if (white >= 0) perform(base + diatonic[white], white);
    else if (other >= 0) perform(base + black[other]);
    else if (key === '[' || key === 'arrowleft') free ? changeBase(-12) : action($('[data-music=prev]'));
    else if (key === ']' || key === 'arrowright') free ? changeBase(12) : action($('[data-music=nextbar]'));
    else if (e.code === 'Space' && !free && !e.target.closest('button'))
      go((t.mode === 'paused' ? t.resumeMode : t.mode) === 'rhythm' ? 'rhythm' : 'demo');
    else return;
    e.preventDefault();
  }
  window.addEventListener('resize', () => {
    if (root.hidden || free) return;
    $('#paper').innerHTML = '';
    update();
  });
  function closing() {
    if ($('dialog').open && $('#user-notes'))
      draft = {
        title: $('#user-title').value,
        key: $('#user-key').value,
        meter: +$('#user-meter').value,
        bpm: +$('#user-bpm').value,
        text: $('#user-notes').value,
      };
  }
  return {
    enter,
    leave,
    pause,
    help,
    mount,
    closing,
    keydown,
    hit: (i) => perform(mapping[i], i),
    has: (id) => songs.some((s) => s.id === id),
  };
}
