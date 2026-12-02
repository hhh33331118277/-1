// =====================================================
// P3 —— 愿望便签页
// 深蓝色复古天文画报背景 + 奶油白便签
// 每条愿望独立一张便签，每条愿望可上传独立照片
// =====================================================

import { api, getData } from '../dataManager.js';
import { confirmDialog, showToast } from '../main.js';
import { processFiles } from '../imageUtils.js';

let rootEl = null;
let _editingId = null;

export async function render(initialData) {
  rootEl = document.createElement('section');
  rootEl.className = 'page p3-page';
  rootEl.innerHTML = template();
  bindEvents();
  renderWishes(initialData);
  return rootEl;
}

export function destroy() { /* nothing */ }
export function onDataChange(data) { renderWishes(data); }

function template() {
  return `
    <div class="p3-wrap">
      <!-- 背景星点（由 CSS 渐变 + 动态生成） -->
      <div class="p3-stars" id="p3-stars"></div>

      <div class="p3-header">
        <h2 class="p3-title hand-en">My Little Wishes</h2>
        <p class="p3-subtitle">把想实现的愿望，一条一条写下来。</p>
        <button class="btn btn-outline btn-small p3-add" id="p3-add">+ Add a Wish</button>
      </div>

      <div class="p3-wall" id="p3-wall"></div>

      <!-- 愿望编辑面板 -->
      <div class="wish-drawer" id="wish-drawer">
        <div class="wish-backdrop"></div>
        <div class="wish-panel">
          <div class="wish-header">
            <h3 class="hand-en">One Day, Someday...</h3>
            <button class="btn-icon wish-close" title="关闭">✕</button>
          </div>
          <div class="wish-body">
            <input class="input-field" id="w-title" placeholder="愿望标题，例如：去看一次海边日落" />
            <textarea class="input-field" id="w-content" rows="4" placeholder="希望有一天..."></textarea>

            <div class="w-photo-area">
              <label class="w-photo-label">愿望配图（可选）</label>
              <div class="w-photo-preview" id="w-photo-preview">
                <div class="w-photo-empty" id="w-photo-empty">+ 上传一张照片</div>
                <img id="w-photo-img" alt="" />
              </div>
              <input type="file" id="w-photo-input" accept="image/jpeg,image/jpg,image/png,image/webp" hidden />
              <div class="w-photo-actions">
                <button class="btn-outline btn-small btn" id="w-photo-change">选择照片</button>
                <button class="btn-outline btn-small btn" id="w-photo-del">删除照片</button>
              </div>
            </div>

            <div class="wish-foot">
              <input class="input-field" id="w-date" type="date" />
              <button class="btn btn-outline btn-small" id="w-del">🗑 删除这条愿望</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function bindEvents() {
  // 动态星星
  requestAnimationFrame(genStars);

  rootEl.querySelector('#p3-add').addEventListener('click', () => {
    const w = api.addWish();
    openWishDrawer(w.id);
  });
  rootEl.querySelector('.wish-backdrop').addEventListener('click', closeDrawer);
  rootEl.querySelector('.wish-close').addEventListener('click', closeDrawer);

  ['title', 'content', 'date'].forEach(key => {
    const el = rootEl.querySelector('#w-' + key);
    el.addEventListener('input', () => {
      if (!_editingId) return;
      api.updateWish(_editingId, { [key]: el.value });
    });
  });

  // 照片选择
  rootEl.querySelector('#w-photo-change').addEventListener('click', () => {
    rootEl.querySelector('#w-photo-input').click();
  });
  rootEl.querySelector('#w-photo-input').addEventListener('change', async e => {
    const files = e.target.files;
    if (!files.length || !_editingId) return;
    try {
      const urls = await processFiles(files);
      if (urls[0]) {
        api.updateWish(_editingId, { photoDataUrl: urls[0] });
        showToast('照片已更新', 'success');
      }
    } catch (err) {
      showToast('照片处理失败', 'error');
    }
    e.target.value = '';
  });
  rootEl.querySelector('#w-photo-del').addEventListener('click', () => {
    if (!_editingId) return;
    api.updateWish(_editingId, { photoDataUrl: '' });
  });

  rootEl.querySelector('#w-del').addEventListener('click', async () => {
    if (!_editingId) return;
    if (await confirmDialog('确定删除这条愿望吗？')) {
      api.deleteWish(_editingId);
      closeDrawer();
    }
  });
}

function genStars() {
  const container = rootEl.querySelector('#p3-stars');
  if (!container) return;
  let html = '';
  for (let i = 0; i < 80; i++) {
    const size = 1 + Math.random() * 2.5;
    const top = Math.random() * 100;
    const left = Math.random() * 100;
    const delay = Math.random() * 4;
    const opacity = 0.3 + Math.random() * 0.6;
    const isGold = Math.random() > 0.85;
    html += `<span class="p3-star" style="top:${top}%;left:${left}%;width:${size}px;height:${size}px;opacity:${opacity};animation-delay:${delay}s;background:${isGold ? 'var(--gold)' : '#fff'};"></span>`;
  }
  container.innerHTML = html;
}

function renderWishes(data) {
  const wall = rootEl.querySelector('#p3-wall');
  if (!wall) return;
  const wishes = data.wishes || [];

  if (!wishes.length) {
    wall.innerHTML = `<p class="p3-empty">还没有愿望，点上面的 Add a Wish 开始吧 ✨</p>`;
    return;
  }

  wall.innerHTML = wishes.map((w, i) => {
    const rot = ((i * 11) % 7) - 3;
    const hasPhoto = !!w.photoDataUrl;
    return `
      <div class="wish-note" data-id="${w.id}" style="transform: rotate(${rot}deg);">
        <div class="wish-note-inner ${hasPhoto ? 'with-photo' : ''}">
          ${w.photoDataUrl ? `<div class="wish-note-photo"><img src="${w.photoDataUrl}" /></div>` : ''}
          <div class="wish-note-body">
            <div class="wish-note-no">${String(i + 1).padStart(2, '0')}</div>
            <h4 class="wish-note-title">${w.title || '未命名愿望'}</h4>
            <p class="wish-note-content">${w.content || '...'}</p>
            <div class="wish-note-foot">
              <span class="hand-en">One day, someday...</span>
              ${w.date ? `<span>📅 ${w.date}</span>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  wall.querySelectorAll('.wish-note').forEach(el => {
    el.addEventListener('click', () => openWishDrawer(el.dataset.id));
  });
}

function openWishDrawer(id) {
  const data = getData();
  const w = (data.wishes || []).find(x => x.id === id);
  if (!w) return;
  _editingId = id;

  rootEl.querySelector('#w-title').value = w.title || '';
  rootEl.querySelector('#w-content').value = w.content || '';
  rootEl.querySelector('#w-date').value = w.date || '';

  const emptyHint = rootEl.querySelector('#w-photo-empty');
  const img = rootEl.querySelector('#w-photo-img');
  if (w.photoDataUrl) {
    emptyHint.style.display = 'none';
    img.style.display = 'block';
    img.src = w.photoDataUrl;
  } else {
    emptyHint.style.display = 'block';
    img.style.display = 'none';
    img.removeAttribute('src');
  }

  rootEl.classList.add('drawer-open');
}

function closeDrawer() {
  _editingId = null;
  rootEl.classList.remove('drawer-open');
}
