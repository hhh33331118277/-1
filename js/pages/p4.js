// =====================================================
// P4 —— 复古信封写信页
// 流程：点击信封 → 蜡封裂开 → 信纸展开 → 写信 → Seal & Send → 信纸入封信 → 蜡封合上 → 进 P5
// =====================================================

import { api, getData } from '../dataManager.js';
import { showToast } from '../main.js';

let rootEl = null;
let _stage = 'idle'; // idle | opened | folded

export async function render(initialData) {
  rootEl = document.createElement('section');
  rootEl.className = 'page p4-page';
  _stage = 'idle';
  rootEl.innerHTML = template();
  bindEvents();
  fillLetter(initialData);
  return rootEl;
}

export function destroy() { /* nothing */ }
export function onDataChange(data) { fillLetter(data); }

function template() {
  return `
    <div class="p4-wrap">
      <!-- 信封 + 蜡封 -->
      <div class="envelope-scene" id="envelope-scene">
        <div class="envelope" id="envelope">
          <div class="envelope-flap" id="env-flap"></div>
          <div class="envelope-body">
            <div class="letter-paper" id="letter-paper">
              <div class="letter-content">
                <h2 class="hand-en">A Letter for You</h2>
                <div class="letter-fields">
                  <div class="lf-row">
                    <label>To</label>
                    <input id="let-receiver" class="input-field" placeholder="收信人" />
                  </div>
                  <div class="lf-row">
                    <label>From</label>
                    <input id="let-sender" class="input-field" placeholder="写信人" />
                  </div>
                  <div class="lf-row">
                    <label>标题（可选）</label>
                    <input id="let-title" class="input-field" placeholder="写给你的..." />
                  </div>
                  <div class="lf-row textarea-row">
                    <label>正文</label>
                    <textarea id="let-content" class="input-field" rows="5" placeholder="写下你想说的一切..."></textarea>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="wax-seal" id="wax-seal">
            <div class="wax-inner">★</div>
          </div>
        </div>
        <!-- 邮票装饰 -->
        <div class="stamp stamp-a">✉</div>
        <div class="stamp stamp-b">💌</div>
      </div>

      <!-- 提示 / 操作 -->
      <div class="p4-hint-area" id="p4-hint-area">
        <p class="p4-hint hand-en" id="p4-hint">点一下信封，把它打开 💌</p>
        <button class="btn btn-outline btn-small" id="btn-seal" style="display:none;">Seal & Send →</button>
      </div>
    </div>
  `;
}

function bindEvents() {
  const scene = rootEl.querySelector('#envelope-scene');
  const envelope = rootEl.querySelector('#envelope');
  const hint = rootEl.querySelector('#p4-hint');
  const sealBtn = rootEl.querySelector('#btn-seal');

  scene.addEventListener('click', (e) => {
    if (_stage !== 'idle') return;
    // 如果点击到了蜡封区域也可以触发（更显眼）
    openEnvelope();
  });

  sealBtn.addEventListener('click', sealAndSend);

  ['receiver', 'sender', 'title', 'content'].forEach(key => {
    const el = rootEl.querySelector('#let-' + key);
    el.addEventListener('input', () => api.setLetterField(key, el.value));
  });
}

function fillLetter(data) {
  if (!rootEl || !data.letter) return;
  rootEl.querySelector('#let-receiver').value = data.letter.receiver || '';
  rootEl.querySelector('#let-sender').value = data.letter.sender || '';
  rootEl.querySelector('#let-title').value = data.letter.title || '';
  rootEl.querySelector('#let-content').value = data.letter.content || '';
}

function openEnvelope() {
  _stage = 'opened';
  const envelope = rootEl.querySelector('#envelope');
  const flap = rootEl.querySelector('#env-flap');
  const wax = rootEl.querySelector('#wax-seal');
  const paper = rootEl.querySelector('#letter-paper');
  const hint = rootEl.querySelector('#p4-hint');
  const sealBtn = rootEl.querySelector('#btn-seal');

  // 信封变成覆盖视口的大卡片
  envelope.classList.add('opening');
  wax.classList.add('crack');
  flap.classList.add('open');

  // 信纸淡入展开
  setTimeout(() => {
    paper.classList.add('spread');
    hint.textContent = '写一封信吧 ~ 写完点 Seal & Send 寄出';
    sealBtn.style.display = 'inline-flex';
    // 聚焦第一个输入框
    const toInput = rootEl.querySelector('#let-to');
    if (toInput && !toInput.value) toInput.focus();
  }, 400);
}

async function sealAndSend() {
  if (_stage !== 'opened') return;
  const data = getData();
  if (!data.letter.content?.trim() && !data.letter.title?.trim()) {
    showToast('信还是空的呢，写点什么吧 💌', 'error');
    return;
  }

  _stage = 'folded';
  const envelope = rootEl.querySelector('#envelope');
  const flap = rootEl.querySelector('#env-flap');
  const wax = rootEl.querySelector('#wax-seal');
  const paper = rootEl.querySelector('#letter-paper');
  const sealBtn = rootEl.querySelector('#btn-seal');
  const hint = rootEl.querySelector('#p4-hint');

  sealBtn.style.display = 'none';
  hint.textContent = 'Sealing...';

  // 信纸先收起
  paper.classList.remove('spread');
  paper.classList.add('folded');

  setTimeout(() => {
    // 信封恢复原始大小
    paper.classList.remove('folded');
    flap.classList.remove('open');
    envelope.classList.remove('opening');
    wax.classList.remove('crack');
    wax.classList.add('glow');
    hint.textContent = 'Your letter is on its way ✉';
  }, 650);

  setTimeout(async () => {
    const mod = await import('../main.js');
    mod.goNext();
  }, 2200);
}
