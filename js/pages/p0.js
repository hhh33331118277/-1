// =====================================================
// P0 —— 生日信息输入页
// 制作人首次打开网页时填写寿星信息 + 上传照片
// =====================================================

import { api, getData } from '../dataManager.js';
import { processFiles } from '../imageUtils.js';
import { showToast } from '../main.js';

let rootEl = null;

export async function render(initialData) {
  rootEl = document.createElement('section');
  rootEl.className = 'page p0-page';
  rootEl.innerHTML = template();
  bindEvents();
  fillData(initialData);
  return rootEl;
}

export function destroy() { /* nothing */ }

export function onDataChange() {
  fillData(getData());
}

function template() {
  return `
    <div class="p0-wrap">
      <!-- 装饰元素 -->
      <span class="deco-star" style="top:40px;left:6%;font-size:26px;">✦</span>
      <span class="deco-star" style="top:80px;right:10%;font-size:20px;animation-delay:1s;">✧</span>
      <span class="deco-star" style="bottom:120px;left:12%;animation-delay:0.5s;">✦</span>
      <span class="deco-star" style="bottom:180px;right:6%;font-size:24px;animation-delay:1.5s;">✧</span>

      <div class="p0-title-area">
        <p class="p0-subtitle hand-en">A Little Universe for You</p>
        <h1 class="p0-main-title">制作一份专属的生日礼物</h1>
        <p class="p0-desc">填写寿星的信息，上传你们的回忆照片，然后把这颗小小的宇宙送给 TA。</p>
      </div>

      <div class="paper-card p0-form">
        <div class="form-row">
          <label>寿星姓名</label>
          <input id="inp-name" class="input-field" placeholder="例如：Alice" />
        </div>

        <div class="form-row form-row-2">
          <div>
            <label>寿星年龄</label>
            <input id="inp-age" type="number" class="input-field" placeholder="例如：25" />
          </div>
          <div>
            <label>制作人署名</label>
            <input id="inp-signature" class="input-field" placeholder="from: 你的名字" />
          </div>
        </div>

        <div class="form-row">
          <label>生日祝福</label>
          <textarea id="inp-blessing" class="input-field" rows="3" placeholder="写下你想对 TA 说的话..."></textarea>
        </div>

        <!-- 照片上传区 -->
        <div class="form-row">
          <label>生日照片 <span class="hint">（支持多选，JPG / PNG / WEBP，单张 ≤ 20MB）</span></label>
          <div class="photo-upload-area" id="photo-upload-area">
            <input type="file" id="inp-photos" accept="image/jpeg,image/jpg,image/png,image/webp" multiple hidden />
            <div class="upload-hint" id="upload-hint">
              <div class="upload-icon">📷</div>
              <p>点击或拖拽照片到此处上传</p>
            </div>
            <div class="photo-previews" id="photo-previews"></div>
          </div>
        </div>
      </div>

      <div class="p0-footer">
        <button class="btn" id="btn-create">
          <span>Create Your Gift</span>
          <span>→</span>
        </button>
      </div>
    </div>
  `;
}

function fillData(data) {
  if (!rootEl) return;
  rootEl.querySelector('#inp-name').value = data.person?.name || '';
  rootEl.querySelector('#inp-age').value = data.person?.age || '';
  rootEl.querySelector('#inp-blessing').value = data.person?.blessing || '';
  rootEl.querySelector('#inp-signature').value = data.person?.signature || '';
  renderPreviews(data.photos || []);
}

function bindEvents() {
  rootEl.querySelector('#inp-name').addEventListener('input', e => api.setPersonField('name', e.target.value));
  rootEl.querySelector('#inp-age').addEventListener('input', e => api.setPersonField('age', e.target.value));
  rootEl.querySelector('#inp-blessing').addEventListener('input', e => api.setPersonField('blessing', e.target.value));
  rootEl.querySelector('#inp-signature').addEventListener('input', e => api.setPersonField('signature', e.target.value));

  const fileInput = rootEl.querySelector('#inp-photos');
  const uploadArea = rootEl.querySelector('#photo-upload-area');

  uploadArea.addEventListener('click', () => fileInput.click());
  uploadArea.addEventListener('dragover', e => { e.preventDefault(); uploadArea.classList.add('drag-over'); });
  uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('drag-over'));
  uploadArea.addEventListener('drop', async e => {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');
    await handleFiles(e.dataTransfer.files);
  });

  fileInput.addEventListener('change', async e => {
    await handleFiles(e.target.files);
    fileInput.value = '';
  });

  rootEl.querySelector('#btn-create').addEventListener('click', async () => {
    const d = getData();
    if (!d.person.name?.trim()) { showToast('请先填写寿星姓名', 'error'); return; }
    // 触发导航
    const mod = await import('../main.js');
    mod.goNext();
  });
}

async function handleFiles(fileList) {
  if (!fileList || !fileList.length) return;
  showToast(`正在处理 ${fileList.length} 张照片...`);
  try {
    const urls = await processFiles(fileList);
    if (!urls.length) { showToast('没有可处理的图片，请检查格式', 'error'); return; }
    api.addPhotos(urls);
    showToast(`成功添加 ${urls.length} 张照片`, 'success');
  } catch (e) {
    console.error(e);
    showToast('照片处理失败：' + e.message, 'error');
  }
}

function renderPreviews(photos) {
  const container = rootEl.querySelector('#photo-previews');
  const hint = rootEl.querySelector('#upload-hint');
  if (!container) return;

  if (!photos.length) {
    container.innerHTML = '';
    hint.style.display = 'block';
    return;
  }

  hint.style.display = 'none';
  container.innerHTML = photos.map(p => `
    <div class="photo-item" data-id="${p.id}">
      <img src="${p.dataUrl}" alt="" />
      <div class="photo-actions">
        <button class="btn-del" title="删除">✕</button>
      </div>
    </div>
  `).join('');

  container.querySelectorAll('.btn-del').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.closest('.photo-item').dataset.id;
      const { confirmDialog } = await import('../main.js');
      if (await confirmDialog('确定删除这张照片吗？关联的回忆也会被删除。')) {
        api.deletePhoto(id);
      }
    });
  });
}
