import { Sound, levels } from './audio.js';
import { makeConcert } from './concert.js';
import { bellLabels } from './sheet.js';
import { grandScale } from './voicing.js';
import { keyboardFor } from './music.js';
import { Round, decode } from './score.js';
import { stage } from './stage.js';
import { still } from './still.js';

const path = {
  strings: 'M4 19L13 3m-4 16L18 3m-4 16L22 5M2 13h14M6 8h13',
  staff: 'M2 6h20M2 10h20M2 14h20M2 18h20M16 4v11c0 4-7 4-7 1s5-4 7-2',
  rack: 'M2 5h20M5 5v3m7-3v3m7-3v3M3 9h4l1 8H2ZM10 9h4l1 8H9ZM17 9h4l1 8h-6Z',
  library: 'M3 4h4v16H3zM10 4h3v16h-3zM16 5l3-1 3 15-3 1Z',
  score: 'M3 5q4-2 9 1 5-3 9-1v15q-4-2-9 0-5-2-9 0ZM12 6v14M6 10h3m6 0h3M6 14h3m6 0h3',
  pen: 'm4 16-1 5 5-1L21 7l-4-4zM14 6l4 4',
  prev: 'M20 12H4m7 7-7-7 7-7',
  pause: 'M8 5v14M16 5v14',
  loop: 'M17 2l4 4-4 4M3 11V9q0-3 3-3h15M7 22l-4-4 4-4M21 13v2q0 3-3 3H3',
  pulse: 'M2 12h4l4-9 4 18 4-9h4',
  dots: 'M5 12h.4M12 12h.4M19 12h.4',
  download: 'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4',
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
  step = -1,
  message = '',
  timeout,
  performanceScene,
  helpTimer;
let inPanel = false,
  continueSong;
const homeScale = grandScale(60);
const pads = Array.from({ length: 18 }, (_, i) => {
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
const concert = makeConcert({
  tr,
  lang: () => lang,
  scene: () => performanceScene,
  sound,
  pads,
  flash: glow,
  clearLights,
  panel,
  closePanel,
  saved,
  save,
  icon,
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
  if (state === 'studio') return;
  const grand = state === 'home' && !challenge && performanceScene?.wide;
  bellLabels(pads, grand ? homeScale : [60, 62, 64, 65, 67, 69, 71, 72], 'C', state === 'home', grand);
  performanceScene?.rack?.(grand ? 8 : 4, grand);
  if (!grand)
    pads.slice(0, 8).forEach((p, i) => (p.ariaLabel = tr('Note ', '音符 ') + (i + 1) + ' · ' + pitch[i]));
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
  updateHeader();
  if (state === 'studio') return;
  performanceScene?.chapter(state === 'home' ? 0 : level, state === 'won' ? 1 : 0);
  const previous = actions.querySelector(':focus')?.dataset.do;
  if (state === 'home') {
    heading.innerHTML =
      '<h1>' +
      tr('Echoes of Bronze', '一鸣千年') +
      '<img src="./seal.svg" alt=""></h1><small>' +
      tr('一 鸣 千 年', 'Echoes of Bronze') +
      '</small>';
    const resume = best.findIndex((n) => !n);
    status.innerHTML = challenge
      ? tr('A friend sent you a melody. Can you echo it?', '好友送来一段旋律，能敲回来吗？')
      : '<div class="scale">' +
        ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si', 'Do']
          .map(
            (s, i) =>
              '<button data-scale="' + i + '" aria-label="' + s + ' ' + pitch[i] + '">' + s + '</button>',
          )
          .join('') +
        '</div>';
    const go = challenge
      ? tr('Play challenge', '好友挑战')
      : resume > 0
        ? tr('Continue', '继续挑战')
        : tr('Echo game', '听音挑战');
    const full = button('concert', tr('Songbook', '世界曲库'), 'score', 'action primary');
    const memory = button('play', go, 'play', challenge ? 'action primary' : 'action');
    actions.innerHTML =
      (challenge ? memory : full + memory) + button('free', tr('Free play', '自由演奏'), 'free');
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
  message = '';
}
function glow(note, wrong = false, ms = 400, audible = true) {
  const p = pads[note];
  clearTimeout(p.timer);
  p.classList.remove('lit', 'miss');
  void p.offsetWidth;
  p.classList.add('lit');
  if (wrong) p.classList.add('miss');
  p.timer = setTimeout(() => p.classList.remove('lit', 'miss'), ms);
  if (state === 'home') {
    const key = status.querySelector('[data-scale="' + note + '"]');
    if (key) {
      clearTimeout(key.timer);
      key.classList.add('lit');
      key.timer = setTimeout(() => key.classList.remove('lit'), ms);
    }
  }
  performanceScene.hit(note);
  if (audible && state === 'home' && !challenge && performanceScene.wide) {
    const midi = homeScale[note];
    sound.pitch(midi, 0.93, 0, 0, keyboardFor(midi).slot, performanceScene.pan(note));
  } else if (audible) sound.strike(note, wrong ? 0.55 : 0.93);
}
function openConcert(id) {
  cancel();
  state = 'studio';
  render();
  concert.enter(id);
}
function home() {
  if (state === 'studio') {
    concert.leave();
    performanceScene.reframe();
    const url = new URL(location.href);
    if (url.searchParams.has('song')) {
      url.searchParams.delete('song');
      history.replaceState(null, '', url);
    }
  }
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
  if (inPanel || state === 'listen' || state === 'won') return;
  if (state === 'studio') return concert.hit(note);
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
  }
}
function panel(title, body) {
  inPanel = true;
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
  if (!dialog.open) dialog.showModal();
}
function closePanel(resume = true) {
  if (state === 'studio') concert.closing();
  dialog.className = '';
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
  if (state === 'studio') return concert.help();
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
        'Play scores to learn full melodies. Free Play records up to 4,096 notes. A 3–16 note take on the original eight pitches can become a challenge link.',
        '点「整曲演奏」可看谱跟奏。「自由演奏」可录 4096 音，用原八音录下 3–16 个音可分享挑战。',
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
    case 'concert':
      openConcert();
      concert.library();
      break;
    case 'free':
      openConcert('free');
      break;
    case 'home':
      home();
      break;
    case 'language':
      lang = tr('zh', 'en');
      save('lang', lang);
      render();
      if (state === 'studio') {
        concert.pause();
        concert.mount();
      }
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
  const scale = e.target.closest('[data-scale]');
  if (scale) strike(+scale.dataset.scale);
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
  if (state === 'studio') return concert.keydown(e);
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
    if (state === 'studio') concert.pause();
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
updateHeader();
if (!challenge && (concert.has(params.get('song')) || params.get('song') === 'free'))
  openConcert(params.get('song'));
else if (!challenge && params.get('book') === '1') action('concert');
$('#loading').classList.add('done');
