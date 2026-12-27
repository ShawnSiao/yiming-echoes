import { Sound, levels } from './audio.js';
import { Round, encode, decode, interval } from './score.js';
import { stage } from './stage.js';
import { still } from './still.js';

const path = {
  sound: 'M11 4 5.5 9H2v6h3.5l5.5 5z M15 8a6 6 0 0 1 0 8 M18 5a10 10 0 0 1 0 14',
  silent: 'M11 4 5.5 9H2v6h3.5l5.5 5z M16 9l6 6m0-6-6 6',
  help: 'M9 9a3 3 0 1 1 4.5 2.6q-1.5.9-1.5 2.5M12 17.5h.01M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0',
  levels: 'M3 6h2M3 12h2M3 18h2M9 6h12M9 12h12M9 18h12',
  back: 'M20 12H4m7-7-7 7 7 7',
  x: 'M6 6l12 12M18 6 6 18',
  next: 'M4 12h16m-7-7 7 7-7 7',
  play: 'M6 3.8 20 12 6 20.2Z',
  free: 'M9 17V5l12-2v12M9 9l12-2M9 17a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0 M21 15a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0',
  replay: 'M4 11a8 8 0 1 1 1 5M4 4v7h7',
  record: 'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
  stop: 'M5 5h14v14H5z',
  share: 'M9 9h10v11H9ZM15 5V3H4v12h1',
  star: 'M12 2l3.09 6.4 7 .95-5.07 4.92 1.23 6.96L12 18l-6.25 3.23 1.23-6.96-5.07-4.92 7-.95Z',
  hint: 'M8 16C7 13 5 12 5 9a7 7 0 1 1 14 0c0 3-2 4-3 7zm1 4h6',
};
const icon = (id, cls = '') =>
  id
    ? '<svg aria-hidden="true" class="' +
      cls +
      '" viewBox="0 0 24 24"><path d="' +
      path[id] +
      '" ' +
      (['play', 'stop', 'record'].includes(id) ? 'fill="currentColor"' : '') +
      '/></svg>'
    : '';
const $ = (s) => document.querySelector(s);
const game = $('#game'),
  dialog = $('dialog'),
  heading = $('#heading'),
  status = $('#status'),
  actions = $('#actions');
const sound = new Sound(),
  pitch = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'];
const saved = (key) => {
  try {
    return localStorage.getItem('yiming.echoes.' + key);
  } catch {
    return null;
  }
};
function save(key, value) {
  try {
    localStorage.setItem('yiming.echoes.' + key, value);
  } catch {}
}
const updateStereo = () => sound.setPortrait(innerWidth / innerHeight < 0.94);
updateStereo();
window.addEventListener('resize', updateStereo);
const params = new URLSearchParams(location.search);
let lang = (params.get('lang') || saved('lang') || navigator.language).startsWith('zh') ? 'zh' : 'en';
const tr = (en, zh) => (lang === 'en' ? en : zh);
const best = levels.map((_, i) => Math.min(3, Math.max(0, Number(saved('level' + i)) || 0)));
let challenge = decode(location.hash.slice(1));
let state = 'home',
  level = 0,
  round,
  mode = '',
  step = -1,
  message = '',
  timeout,
  performanceScene,
  helpTimer;
let record = [],
  recordAt = 0,
  recording = false;
let inPanel = false,
  continueSong;
const pads = Array.from({ length: 8 }, (_, i) => {
  const key = document.createElement('button');
  key.textContent = i + 1;
  key.className = [2, 3, 6, 7].includes(i) ? 'side' : '';
  key.dataset.note = i;
  key.addEventListener('pointerdown', (e) => {
    if (e.button === 0) strike(i);
  });
  key.addEventListener('click', (e) => {
    if (!e.detail) strike(i);
  });
  $('#notes').append(key);
  return key;
});
function position(i, x, y) {
  pads[i].style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
}
function button(action, label, id, cls = 'action') {
  return '<button data-do="' + action + '" class="' + cls + '">' + icon(id) + label + '</button>';
}
function control(action, label, id, cls = '') {
  return (
    '<button data-do="' +
    action +
    '" aria-label="' +
    label +
    '" title="' +
    label +
    '" class="' +
    cls +
    '">' +
    icon(id) +
    '</button>'
  );
}
function stars(n) {
  return (
    '<span class="stars" aria-label="' +
    n +
    '/3">' +
    [0, 1, 2].map((i) => icon('star', i < n ? 'on' : '')).join('') +
    '</span>'
  );
}
function updateHeader() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  $('#left').innerHTML =
    state === 'home'
      ? button('chapters', tr('Chapters', '选关'), 'levels', '')
      : button('home', tr('Home', '主页'), 'back', '');
  $('#right').innerHTML =
    button('language', tr('中', 'EN'), null, '') +
    control(
      'sound',
      sound.muted ? tr('Sound on', '开启声音') : tr('Mute', '静音'),
      sound.muted ? 'silent' : 'sound',
    ) +
    control('help', tr('How to play', '玩法'), 'help');
  $('#notes').ariaLabel = tr('Bells', '编钟');
  pads.forEach((p, i) => (p.ariaLabel = tr('Note ', '音符 ') + (i + 1) + ' · ' + pitch[i]));
}
function steps() {
  return (
    '<div class="steps" aria-hidden="true">' +
    round.song.notes
      .map(
        (_, i) =>
          '<i class="' +
          (state === 'listen' ? (step === i ? 'now' : '') : round.count > i ? 'done' : '') +
          '"></i>',
      )
      .join('') +
    '</div>'
  );
}
function progress() {
  if (state === 'listen' || state === 'answer') {
    let prompt =
      state === 'listen'
        ? tr('Listen and watch the bells', '听钟声，记住亮起的顺序')
        : tr('Your turn · Repeat the melody', '轮到你了，按顺序敲响编钟');
    if (message === 'wrong') prompt = tr('Try the glowing note', '试试发光的音');
    if (message === 'hint') prompt = tr('Play the glowing note', '敲击发光的音');
    status.innerHTML = steps() + prompt;
  }
}
function render() {
  game.dataset.state = state;
  performanceScene?.chapter(['home', 'free'].includes(state) ? 0 : level, state === 'won' ? 1 : 0);
  updateHeader();
  const previous = actions.querySelector(':focus')?.dataset.do;
  if (state === 'home') {
    heading.innerHTML =
      '<h1>' +
      tr('Echoes of Bronze', '一鸣千年') +
      '<img src="./seal.svg" alt=""></h1><small>' +
      tr('一 鸣 千 年', 'Echoes of Bronze') +
      '</small>';
    const resume = best.findIndex((n) => !n);
    status.textContent = challenge
      ? tr('A friend sent you a melody. Can you echo it?', '好友送来一段旋律，能敲回来吗？')
      : tr('Listen, then strike the bells in the same order.', '听一段旋律，再按顺序敲响编钟。');
    const go = challenge
      ? tr('Play challenge', '好友挑战')
      : resume > 0
        ? tr('Continue', '继续挑战')
        : tr('Play', '开始挑战');
    actions.innerHTML =
      button('play', go, 'play', 'action primary') + button('free', tr('Free play', '自由演奏'), 'free');
  } else if (state === 'free') {
    heading.innerHTML =
      '<div class="title">' +
      tr('Free Play', '自由演奏') +
      '</div><small>' +
      tr('Four bells · Eight notes', '四钟八音') +
      '</small>';
    status.textContent = recording
      ? tr('Recording', '正在录制') + ' · ' + record.length + ' / 16'
      : mode === 'playing'
        ? tr('Playing your melody', '正在回放')
        : message === 'copied'
          ? tr('Challenge link copied', '已复制挑战链接')
          : record.length >= 3
            ? tr('Your melody is ready to share.', '可以把这段旋律发给朋友挑战了。')
            : record.length
              ? tr('Record 3–16 notes to challenge a friend.', '录下 3 至 16 个音即可分享挑战。')
              : tr('Strike a bell at its center or edge.', '敲击钟面或钟侧，听听两种音色。');
    actions.innerHTML =
      mode === 'playing'
        ? button('stop', tr('Stop', '停止'), 'stop')
        : recording
          ? button('stop', tr('Stop', '停止'), 'stop', 'action rec')
          : button(
              'record',
              record.length ? tr('Retake', '重录') : tr('Record', '录制'),
              'record',
              'action compact',
            ) +
            (record.length ? button('preview', tr('Listen', '回放'), 'play', 'action compact') : '') +
            (record.length >= 3
              ? button('share', tr('Copy link', '复制链接'), 'share', 'action compact primary')
              : '');
  } else {
    const final = level === levels.length - 1,
      custom = level < 0,
      won = state === 'won';
    const title = won
      ? final
        ? tr('A Thousand Years', '一鸣千年')
        : tr('Echo Complete', '回声完成')
      : round.song[lang];
    heading.innerHTML =
      '<div class="title">' +
      title +
      '</div><div class="kicker">' +
      (custom
        ? tr('Challenge', '好友挑战')
        : tr('Chapter ', '第 ') + String(level + 1).padStart(2, '0') + ' / 06') +
      '</div>';
    if (won) {
      status.innerHTML =
        stars(round.stars) +
        (final && best.every(Boolean)
          ? tr('All six melodies complete', '六段旋律全部完成')
          : round.stars === 3
            ? tr('Perfect recall', '一遍记住')
            : tr('Melody restored', '旋律已奏响'));
      actions.innerHTML =
        button('retry', tr('Play again', '再来一次'), 'replay') +
        button(
          'next',
          custom ? tr('Make one', '我来出题') : final ? tr('Chapters', '选关') : tr('Next', '下一关'),
          'next',
          'action primary',
        );
    } else {
      progress();
      actions.innerHTML =
        state === 'answer'
          ? button('replay', tr('Listen again', '再听一遍'), 'replay') +
            button('hint', tr('Hint', '提示'), 'hint')
          : button('skip', tr('My turn', '我来试试'), 'next');
    }
  }
  if (previous) actions.querySelector('[data-do="' + previous + '"]')?.focus({ preventScroll: true });
}
function clearLights() {
  pads.forEach((p) => {
    clearTimeout(p.timer);
    p.classList.remove('lit', 'miss', 'hint');
  });
}
function cancel() {
  clearTimeout(timeout);
  clearTimeout(helpTimer);
  sound.hush();
  clearLights();
  message = mode = '';
  recording = false;
}
function glow(note, wrong = false, ms = 400) {
  const p = pads[note];
  clearTimeout(p.timer);
  p.classList.remove('lit', 'miss');
  void p.offsetWidth;
  p.classList.add('lit');
  if (wrong) p.classList.add('miss');
  p.timer = setTimeout(() => p.classList.remove('lit', 'miss'), ms);
  performanceScene.hit(note);
  sound.strike(note, wrong ? 0.55 : 0.93);
}
function home() {
  cancel();
  state = 'home';
  render();
}
function begin(i) {
  level = i;
  round = new Round(i < 0 ? challenge : levels[i]);
  listen();
}
function listen() {
  cancel();
  sound.unlock();
  state = 'listen';
  step = -1;
  render();
  const { notes, ms, gaps } = round.song;
  function tick() {
    step++;
    if (step === notes.length) return answer();
    progress();
    const delay = step === notes.length - 1 ? Math.min(ms || 740, 740) : gaps?.[step + 1] || ms;
    glow(notes[step], false, Math.min(530, delay * 0.72));
    timeout = setTimeout(tick, delay);
  }
  continueSong = () => {
    timeout = setTimeout(tick, 470);
  };
  continueSong();
}
function answer() {
  clearTimeout(timeout);
  clearLights();
  state = 'answer';
  render();
}
function hint() {
  pads[round.next].classList.add('hint');
  message = 'hint';
  progress();
}
function strike(note) {
  if (inPanel || state === 'listen' || state === 'won' || mode === 'playing') return;
  if (state === 'answer') {
    clearTimeout(helpTimer);
    pads[round.next].classList.remove('hint');
    const correct = round.answer(note);
    glow(note, !correct);
    if (!correct) {
      sound.cue('miss');
      message = 'wrong';
      helpTimer = setTimeout(hint, 230);
    } else if (round.complete) {
      state = 'won';
      if (level >= 0) {
        best[level] = Math.max(best[level], round.stars);
        save('level' + level, best[level]);
      }
      sound.cue(level === levels.length - 1 ? 'finish' : 'win');
      performanceScene.celebrate();
      render();
      return;
    } else message = '';
    progress();
  } else {
    glow(note);
    if (recording) {
      const t = performance.now();
      record.push({ note, delay: record.length ? interval(t - recordAt) : 0 });
      recordAt = t;
      if (record.length === 16) recording = false;
      render();
    }
  }
}
function replayTake() {
  cancel();
  mode = 'playing';
  sound.unlock();
  render();
  let i = 0;
  function play() {
    if (i === record.length) {
      mode = '';
      render();
      return;
    }
    glow(record[i++].note, false, Math.min(400, (record[i]?.delay || 550) * 0.72));
    timeout = setTimeout(play, record[i]?.delay ?? 560);
  }
  play();
}
async function copyChallenge() {
  const url = new URL(location.href);
  url.search = '';
  url.hash = encode(record);
  try {
    await navigator.clipboard.writeText(url.href);
    message = 'copied';
    render();
  } catch {
    panel(tr('Challenge link', '挑战链接'), '<input readonly aria-label="URL">');
    $('dialog input').value = url.href;
    $('dialog input').select();
  }
}
function panel(title, body) {
  inPanel = true;
  if (mode === 'playing' || recording) {
    cancel();
    render();
  }
  if (state === 'listen') {
    clearTimeout(timeout);
    clearLights();
  }
  $('article').innerHTML =
    control('close', tr('Close', '关闭'), 'x', 'icon-btn') +
    '<h2 id="panel-title">' +
    title +
    '</h2>' +
    body;
  dialog.showModal();
}
function closePanel(resume = true) {
  inPanel = false;
  dialog.close();
  if (resume && state === 'listen') continueSong();
  else render();
}
function chapters() {
  panel(
    tr('Chapters', '选关'),
    levels
      .map((song, i) =>
        button('level' + i, '<b>0' + (i + 1) + '</b>' + song[lang] + stars(best[i]), null, 'chapter'),
      )
      .join(''),
  );
}
function help() {
  panel(
    tr('How to play', '玩法'),
    '<p>' +
      tr(
        'Watch which numbers light up. When it’s your turn, play them in order. Take as long as you like.',
        '记住依次亮起的数字。轮到你时，按顺序敲回来，不限时间。',
      ) +
      '</p>' +
      '<p>' +
      tr(
        'Tap the center or either lower edge of a bell for its two notes. On a keyboard use 1–8 or A S D F J K L ; in pitch order.',
        '每口钟有两个音。敲钟面发正音，敲下方两侧发侧音。键盘可按 1–8 或 A S D F J K L ；。',
      ) +
      '</p>' +
      '<p>' +
      tr(
        'Earn three stars on the first try. A miss, replay or hint costs a star on the first and third use.',
        '一次奏对得三星。敲错、重听或查看提示，累计一次扣一星，三次再扣一星。',
      ) +
      '</p>' +
      '<p>' +
      tr(
        'In Free Play, record 3–16 notes to make a challenge link. It carries notes and timing only.',
        '在自由演奏中录下 3 至 16 个音，可复制挑战链接。链接只含音符和间隔。',
      ) +
      '</p>' +
      '<p>' +
      tr(
        'An interpretation of Chinese bianzhong with synthesized sound and a modern tuning.',
        '取意中国编钟，使用现代音阶和合成音色。',
      ) +
      ' <a href="https://github.com/ShawnSiao/yiming-echoes" target="_blank" rel="noopener">GitHub ↗</a></p>',
  );
}
function action(id) {
  if (id.startsWith('level')) {
    closePanel(false);
    begin(+id.slice(-1));
    return;
  }
  switch (id) {
    case 'play':
      begin(
        challenge
          ? -1
          : Math.max(
              0,
              best.findIndex((n) => !n),
            ),
      );
      break;
    case 'replay':
      round.repeat();
      listen();
      break;
    case 'skip':
      answer();
      break;
    case 'retry':
      begin(level);
      break;
    case 'next':
      if (level < 0) action('free');
      else if (level === levels.length - 1) chapters();
      else begin(level + 1);
      break;
    case 'hint':
      if (message !== 'hint' && message !== 'wrong') round.assists++;
      hint();
      break;
    case 'record':
      cancel();
      sound.unlock();
      recording = true;
      record = [];
      render();
      break;
    case 'stop':
      cancel();
      render();
      break;
    case 'preview':
      replayTake();
      break;
    case 'share':
      copyChallenge();
      break;
    case 'free':
      cancel();
      sound.unlock();
      state = 'free';
      render();
      break;
    case 'home':
      home();
      break;
    case 'language':
      lang = tr('zh', 'en');
      save('lang', lang);
      render();
      break;
    case 'sound':
      sound.mute(!sound.muted);
      if (!sound.muted) sound.unlock();
      updateHeader();
      break;
    case 'chapters':
      chapters();
      break;
    case 'help':
      help();
      break;
    case 'close':
      closePanel();
      break;
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  if (b) action(b.dataset.do);
  if (e.target === dialog) closePanel();
});
dialog.addEventListener('cancel', (e) => {
  e.preventDefault();
  closePanel();
});
document.addEventListener('keydown', (e) => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || inPanel) return;
  if (e.key === 'Escape') return home();
  const i = '12345678asdfjkl;'.indexOf(e.code === 'Semicolon' ? ';' : e.key.toLowerCase());
  if (i !== -1) {
    e.preventDefault();
    strike(i % 8);
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (state === 'listen') {
      clearTimeout(timeout);
      clearLights();
    }
    if (mode === 'playing' || recording) {
      cancel();
      render();
    }
    sound.hush();
  } else if (state === 'listen' && !inPanel) continueSong();
});
window.addEventListener('hashchange', () => {
  challenge = decode(location.hash.slice(1));
  home();
});
render();
const canvas = $('#stage');
performanceScene = canvas.getContext('webgl2', {
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
})
  ? stage(canvas, strike, position)
  : still(canvas, position);
$('#loading').classList.add('done');
