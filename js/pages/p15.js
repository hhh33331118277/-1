// =====================================================
// P1.5 —— 打字机暗房 · 胶片回忆
// 插在 P1(水彩蛋糕) 和 P2(拍立得墙) 之间
// 每打一个字 → 胶片出一张照片
// =====================================================

import { getData } from '../dataManager.js';

let mountEl = null;
let photoQueue = [];
let showedIndex = 0;
let stopTimer = null;
let autoDemoTimer = null;
let stoppedTyping = false;
let typingEl = null;
let twKeyEls = [];

const TEMPLATE = `
<div class="p15-page page" id="p15-page">
  <div class="p15-bg">
    <div class="p15-safe-light"></div>
    <div class="p15-dust"></div>
  </div>
  <div class="p15-head">
    <h3 class="p15-title">打几个字，让回忆慢慢显影…</h3>
  </div>
  <div class="typewriter-scene">
    <div class="typewriter" id="tw">
      <div class="tw-body">
        <div class="tw-top"></div>
        <div class="tw-keyboard">
          <div class="tw-row tw-r1">
            <span class="tw-k">q</span><span class="tw-k">w</span><span class="tw-k">e</span><span class="tw-k">r</span><span class="tw-k">t</span><span class="tw-k">y</span><span class="tw-k">u</span><span class="tw-k">i</span><span class="tw-k">o</span><span class="tw-k">p</span>
          </div>
          <div class="tw-row tw-r2">
            <span class="tw-k">a</span><span class="tw-k">s</span><span class="tw-k">d</span><span class="tw-k">f</span><span class="tw-k">g</span><span class="tw-k">h</span><span class="tw-k">j</span><span class="tw-k">k</span><span class="tw-k">l</span>
          </div>
          <div class="tw-row tw-r3">
            <span class="tw-k">z</span><span class="tw-k">x</span><span class="tw-k">c</span><span class="tw-k">v</span><span class="tw-k">b</span><span class="tw-k">n</span><span class="tw-k">m</span>
          </div>
        </div>
        <div class="tw-paper-slot">
          <div class="tw-paper" id="tw-paper"><div class="tw-text" id="tw-text"></div></div>
          <div class="tw-hammer"></div>
        </div>
      </div>
      <div class="tw-reel"><div class="tw-reel-inner"></div><div class="tw-reel-inner"></div></div>
    </div>
    <div class="film-track" id="film-track">
      <div class="film-spool film-spool-left"></div>
      <div class="film-spool film-spool-right"></div>
    </div>
  </div>
  <div class="typing-area">
    <div class="type-wrap">
      <span class="typing-label">✎ </span>
      <textarea id="tw-input" class="typing-input"
        placeholder="在这里打字… 每打一个字，就有一张回忆显影"></textarea>
      <span class="char-count" id="char-count">0</span>
    </div>
  </div>
  <div class="p15-foot">
    <span class="foot-hint" id="p15-hint">打几个字试试 ↓</span>
    <button class="p15-skip" id="p15-skip">⏭ 直接去看回忆</button>
  </div>
</div>
`;

// —— main.js 页面接口：render + mounted ——
export function render(data) {
  const wrap = document.createElement('div');
  wrap.innerHTML = TEMPLATE.trim();
  return wrap.firstElementChild;
}

export function mounted() {
  mountEl = document.getElementById('p15-page');
  if (!mountEl) return;

  typingEl = mountEl.querySelector('#tw-input');
  const data = getData();
  photoQueue = data.photos && data.photos.length ? [...data.photos] : [];

  typingEl.addEventListener('input', onType);
  typingEl.addEventListener('keydown', onKey);
  mountEl.querySelector('#p15-skip').addEventListener('click', () => {
    window.__P15_SKIP__ = true;
  });
  mountEl.querySelector('#tw').addEventListener('click', () => typingEl.focus());

  twKeyEls = Array.from(mountEl.querySelectorAll('.tw-k'));

  setTimeout(() => {
    if (window.__P15_SKIP__) { goNext(); return; }
    autoDemoTimer = setTimeout(autoDemo, 8000);
  }, 300);

  // 自动聚焦输入框
  setTimeout(() => typingEl?.focus(), 600);
}

export function destroy() {
  clearTimeout(stopTimer);
  clearTimeout(autoDemoTimer);
  window.__P15_SKIP__ = false;
  photoQueue = [];
  showedIndex = 0;
  stoppedTyping = false;
  mountEl = null;
  typingEl = null;
  twKeyEls = [];
}

// ========================================
// 打字核心逻辑
// ========================================

function onKey(e) {
  // 按下时打字机键帽动画
  const key = e.key.toLowerCase();
  const el = twKeyEls.find(k => k.textContent === key);
  if (el) {
    el.classList.add('pressed');
    setTimeout(() => el.classList.remove('pressed'), 120);
  }
}

function onType(e) {
  clearTimeout(autoDemoTimer);
  clearTimeout(stopTimer);

  const input = typingEl.value;
  const textEl = mountEl.querySelector('#tw-text');
  const countEl = mountEl.querySelector('#char-count');
  const hintEl = mountEl.querySelector('#p15-hint');

  // 更新打字机纸上的文字（打字机风格：逐字出来，不加光标闪烁）
  textEl.textContent = input || '';
  countEl.textContent = input.length;

  // 纸向上卷动（当文字多行时让打字区向上走）
  const paper = mountEl.querySelector('#tw-paper');
  const lines = input.split('\n').length;
  if (lines > 2) {
    paper.style.transform = `translateY(${-(lines - 2) * 12}px)`;
  } else {
    paper.style.transform = 'translateY(0)';
  }

  // 打字 click 音效（每个按键）
  playTypeClick();

  // 键帽动画（由 keydown 处理）—— 这里额外检测退格

  // 检查照片变化
  if (stoppedTyping) {
    stoppedTyping = false;
    hintEl.textContent = '继续打字，让回忆慢慢显影 ↓';
  }

  // 新打了多少字 → 推出多少张照片（但照片总数有上限，循环用）
  if (photoQueue.length > 0 && input.length > showedIndex) {
    // 推出新照片
    const need = input.length - showedIndex;
    for (let i = 0; i < need && showedIndex < photoQueue.length; i++) {
      pushPhoto(photoQueue[showedIndex]);
      showedIndex++;
    }
  } else if (photoQueue.length === 0 && input.length > 0) {
    // 无照片时，打字也触发"空白胶片"
    if (input.length > showedIndex) {
      pushBlank();
      showedIndex++;
    }
  }

  // 检查照片减少（退格）
  if (input.length < showedIndex) {
    const removed = showedIndex - input.length;
    for (let i = 0; i < removed; i++) pullPhoto();
    showedIndex = input.length;
    if (showedIndex === 0) {
      const paper = mountEl.querySelector('#tw-paper');
      paper.style.transform = 'translateY(0)';
    }
  }

  // 打字完成动画推进
  updateDarkroomLight();

  // 停止打字检测 → 停止后进入自动演示
  stopTimer = setTimeout(() => {
    if (showedIndex >= Math.max(photoQueue.length, 2)) {
      // 照片全出完了 → 进入自动播放
      startAutoPlay();
    } else if (!input.trim()) {
      // 用户清空了
    } else {
      hintEl.textContent = '再打几个字，让更多回忆显影…';
    }
  }, 1500);
}

// 退格键时键帽动画
// （keydown 已经处理，退格用 'backspace' 在键盘里不存在对应键帽，特殊处理）

// ========================================
// 胶片推出 / 收回
// ========================================

function pushPhoto(photo) {
  const track = mountEl.querySelector('#film-track');
  const slot = document.createElement('div');
  slot.className = 'film-frame new';
  slot.innerHTML = `
    <div class="frame-img">
      ${photo?.dataUrl
        ? `<img src="${photo.dataUrl}" alt="memory" />`
        : `<div class="frame-blank"></div>`}
    </div>
    <div class="frame-edge-top"></div>
    <div class="frame-edge-bot"></div>
  `;
  track.appendChild(slot);
  // 触发动画
  requestAnimationFrame(() => slot.classList.add('slide-in'));

  // 打字机敲击锤动画
  const hammer = mountEl.querySelector('.tw-hammer');
  hammer.classList.add('hit');
  setTimeout(() => hammer.classList.remove('hit'), 100);
}

function pushBlank() {
  pushPhoto(null);
}

function pullPhoto() {
  const track = mountEl.querySelector('#film-track');
  const frames = track.querySelectorAll('.film-frame');
  if (frames.length === 0) return;
  const last = frames[frames.length - 1];
  last.classList.remove('slide-in');
  last.classList.add('pull-out');
  setTimeout(() => last.remove(), 350);
}

function updateDarkroomLight() {
  const page = mountEl;
  const max = Math.max(photoQueue.length, 4);
  const ratio = Math.min(showedIndex / max, 1);
  // 暗房背景过渡
  page.style.setProperty('--light-ratio', ratio.toFixed(3));
  // 安全灯变暗
  const light = mountEl.querySelector('.p15-safe-light');
  if (light) {
    light.style.opacity = (1 - ratio * 0.85).toFixed(3);
  }
}

// ========================================
// 打字机音效（零依赖，AudioContext 合成）
// ========================================

let _audioCtx = null;
function getAudio() {
  if (!_audioCtx) {
    try {
      _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {}
  }
  return _audioCtx;
}
function playTypeClick() {
  const ctx = getAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  // 短咔哒声
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(180, now);
  osc.frequency.exponentialRampToValueAtTime(80, now + 0.02);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.07);
  // 白噪点
  const buf = ctx.createBuffer(1, 2048, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.3;
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  const ngain = ctx.createGain();
  ngain.gain.setValueAtTime(0.04, now);
  ngain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
  noise.connect(ngain).connect(ctx.destination);
  noise.start(now);
  noise.stop(now + 0.04);
}

// ========================================
// 自动演示（用户没打字时）
// ========================================

function autoDemo() {
  const hint = mountEl.querySelector('#p15-hint');
  hint.textContent = '那我自己来打一段…';
  setTimeout(() => {
    const demoText = photoQueue.length > 0
      ? '今天想你了，还记得那天阳光很好，我们笑得特别开心。'
      : '没有照片也没关系，回忆一直在心里。';
    typeSlowly(demoText, () => startAutoPlay());
  }, 600);
}

function typeSlowly(text, done) {
  const input = typingEl;
  let i = 0;
  const iv = setInterval(() => {
    input.value = text.slice(0, i + 1);
    const ev = new Event('input', { bubbles: true });
    input.dispatchEvent(ev);
    i++;
    if (i >= text.length) {
      clearInterval(iv);
      setTimeout(done, 1500);
    }
  }, 90);
}

// ========================================
// 自动播放胶片
// ========================================

function startAutoPlay() {
  stoppedTyping = true;
  const hint = mountEl.querySelector('#p15-hint');
  hint.textContent = '回忆正在浮现…';

  // 把已推出的照片都"定格"一下（加 stop 类，scale 放大）
  const frames = mountEl.querySelectorAll('.film-frame');
  frames.forEach((f, i) => {
    setTimeout(() => {
      f.classList.add('stop');
    }, i * 150);
  });

  // 取打出来文字前 24 字做金句
  const text = (typingEl.value || '').trim();
  const quote = text.length > 24 ? text.slice(0, 24) + '…' : (text || '每一个字都是回忆的声音');

  setTimeout(() => showQuote(quote), 800);
  setTimeout(goNext, 3500);
}

function showQuote(text) {
  if (!mountEl) return; // 已经 destroy 了就不插 DOM
  let quoteEl = mountEl.querySelector('.p15-quote');
  if (quoteEl) quoteEl.remove();
  quoteEl = document.createElement('div');
  quoteEl.className = 'p15-quote';
  quoteEl.innerHTML = `<span class="pq-mark">“</span>${text}<span class="pq-mark">”</span>`;
  mountEl.appendChild(quoteEl);
  requestAnimationFrame(() => quoteEl.classList.add('show'));
}

// ========================================
// 进入下一页
// ========================================

async function goNext() {
  try {
    const mod = await import('../main.js');
    mod.goNext();
  } catch (e) {
    console.warn('goNext fail', e);
  }
}
