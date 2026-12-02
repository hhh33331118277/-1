// =====================================================
// P2 —— 拍立得回忆墙
// 读取 P0 上传的照片，生成错落排列的拍立得
// 点击翻转 → 背面编辑回忆
// =====================================================

import { api, getData } from '../dataManager.js';
import { confirmDialog, showToast } from '../main.js';
import { processFiles } from '../imageUtils.js';

let rootEl = null;

export async function render(initialData) {
  rootEl = document.createElement('section');
  rootEl.className = 'page p2-page';
  rootEl.innerHTML = template();
  bindEvents();
  renderPolaroids(initialData);
  return rootEl;
}

export function destroy() { /* nothing */ }
export function onDataChange(data) { renderPolaroids(data); }

function template() {
  return `
    <div class="p2-wrap">
      <div class="p2-header">
        <h2 class="p2-title hand-en">Our Little Memories</h2>
        <p class="p2-subtitle">点击照片翻转，写下关于那一刻的小回忆。</p>
      </div>
      <div class="p2-wall" id="p2-wall"></div>

      <!-- 空状态 -->
      <div class="p2-empty" id="p2-empty" style="display:none;">
        <p>还没有照片哦，回到上一页上传几张吧 ~</p>
      </div>

      <!-- 背面编辑抽屉（点击拍立得后弹出） -->
      <div class="memo-drawer" id="memo-drawer">
        <div class="memo-backdrop"></div>
        <div class="memo-panel">
          <div class="memo-header">
            <h3 class="hand-en">A Little Memory</h3>
            <button class="btn-icon btn-close" title="关闭">✕</button>
          </div>
          <div class="memo-body">
            <input class="input-field" id="memo-title" placeholder="标题（可选）" />
            <textarea class="input-field" id="memo-content" rows="5" placeholder="Write a little memory here..."></textarea>
            <div class="memo-foot">
              <input class="input-field" id="memo-date" type="date" />
              <button class="btn btn-outline btn-small" id="memo-del-photo">删除这张照片</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function bindEvents() {
  // 关闭抽屉
  rootEl.querySelector('.memo-backdrop').addEventListener('click', closeDrawer);
  rootEl.querySelector('.btn-close').addEventListener('click', closeDrawer);

  // 删除照片
  rootEl.querySelector('#memo-del-photo').addEventListener('click', async () => {
    if (!_currentMemo) return;
    if (await confirmDialog('确定删除这张照片吗？')) {
      api.deletePhoto(_currentMemo.photoId);
      closeDrawer();
    }
  });

  // 抽屉内输入同步
  ['title', 'content', 'date'].forEach(key => {
    const el = rootEl.querySelector('#memo-' + key);
    el.addEventListener('input', () => {
      if (!_currentMemo) return;
      api.updateMemory(_currentMemo.id, { [key]: el.value });
    });
  });
}

let _currentMemo = null;

function renderPolaroids(data) {
  const wall = rootEl.querySelector('#p2-wall');
  const empty = rootEl.querySelector('#p2-empty');
  if (!wall) return;

  const photos = data.photos || [];
  const memories = data.memories || [];

  if (!photos.length) {
    wall.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  // 构建每个拍立得：photo + 对应 memory
  wall.innerHTML = photos.map((p, i) => {
    let mem = memories.find(m => m.photoId === p.id);
    if (!mem) {
      mem = api.addMemory(p.id); // 保证每张照片都有一个空回忆记录
    }
    const rot = (i % 2 === 0 ? -1 : 1) * (2 + (i * 7) % 4);
    const scale = 0.9 + ((i * 13) % 3) * 0.1;
    const tape = i % 3 === 0 ? `<div class="polaroid-tape" style="--t:${rot * -1}deg;"></div>` : '';
    return `
      <div class="polaroid" data-photo="${p.id}" data-memo="${mem.id}"
           style="transform: rotate(${rot}deg) scale(${scale});">
        ${tape}
        <div class="polaroid-inner">
          <div class="polaroid-face polaroid-front">
            <img src="${p.dataUrl}" alt="" />
            <div class="polaroid-caption hand-en">No. ${String(i + 1).padStart(2, '0')}</div>
          </div>
          <div class="polaroid-face polaroid-back">
            <div class="polaroid-back-content">
              <h4 class="hand-en">${mem.title || 'A Little Memory'}</h4>
              <p>${mem.content || 'Write a little memory here...'}</p>
              ${mem.date ? `<div class="polaroid-date">📅 ${mem.date}</div>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  wall.querySelectorAll('.polaroid').forEach(el => {
    el.addEventListener('click', () => openDrawer(el));
  });
}

function openDrawer(polaroidEl) {
  const photoId = polaroidEl.dataset.photo;
  const memoId = polaroidEl.dataset.memo;
  const data = getData();
  const mem = (data.memories || []).find(m => m.id === memoId);
  if (!mem) return;
  _currentMemo = mem;

  rootEl.querySelector('#memo-title').value = mem.title || '';
  rootEl.querySelector('#memo-content').value = mem.content || '';
  rootEl.querySelector('#memo-date').value = mem.date || '';

  rootEl.classList.add('drawer-open');
}

function closeDrawer() {
  _currentMemo = null;
  rootEl.classList.remove('drawer-open');
}
