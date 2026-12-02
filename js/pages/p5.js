// =====================================================
// P5 —— 时光胶囊宇宙
// 回忆汇聚 → 胶囊出现 → Launch → 变成星星 → 最终祝福
// 附：导出 HTML / JSON、保存、返回首页
// =====================================================

import { getData, replaceData } from '../dataManager.js';
import { exportHTML, exportJSON, summarizeData, importHTMLFile, importJSONFile } from '../fileIO.js';
import { confirmDialog, showToast } from '../main.js';

let rootEl = null;

export async function render(initialData) {
  rootEl = document.createElement('section');
  rootEl.className = 'page p5-page';
  rootEl.innerHTML = template();
  bindEvents();
  // 开始第一阶段动画
  await runCapsuleIntro(initialData);
  return rootEl;
}

export function destroy() { /* nothing */ }
export function onDataChange() { /* 最终页无需响应 */ }

function template() {
  return `
    <div class="p5-wrap">
      <!-- 宇宙背景 -->
      <div class="p5-stars" id="p5-stars"></div>
      <div class="p5-nebula"></div>

      <!-- 动画层 -->
      <div class="p5-stage" id="p5-stage">
        <div class="p5-title-phase-1">Every little moment matters.</div>

        <div class="p5-moments" id="p5-moments"></div>

        <div class="capsule" id="capsule">
          <div class="capsule-body">
            <div class="capsule-ring"></div>
            <div class="capsule-core"></div>
          </div>
          <div class="capsule-glow"></div>
        </div>

        <div class="p5-title-phase-2" id="p5-title-2">Your memories are safe here.</div>

        <div class="p5-star" id="p5-star">
          <span>✦</span>
        </div>

        <div class="p5-title-phase-3" id="p5-title-3">
          <p>May your universe always be full of beautiful things.</p>
          <p class="p5-made hand-en" id="p5-made"></p>
        </div>

        <button class="btn btn-launch" id="btn-launch" style="display:none;">
          <span>Launch Your Capsule</span>
          <span>🚀</span>
        </button>
      </div>

      <!-- 底部操作栏 -->
      <div class="p5-toolbar">
        <button class="btn-outline btn-small btn" id="btn-export-html">📤 导出 HTML</button>
        <button class="btn-outline btn-small btn" id="btn-export-json">💾 导出 JSON</button>
        <button class="btn-outline btn-small btn" id="btn-import-html">📥 导入 HTML</button>
        <button class="btn-outline btn-small btn" id="btn-import-json">📥 导入 JSON</button>
        <button class="btn-outline btn-small btn" id="btn-home">🏠 回到首页</button>
      </div>
    </div>
  `;
}

function bindEvents() {
  // 生成星星
  requestAnimationFrame(genP5Stars);

  // Launch 按钮
  rootEl.querySelector('#btn-launch').addEventListener('click', launchCapsule);

  // 底部操作
  rootEl.querySelector('#btn-export-html').addEventListener('click', async () => {
    await exportHTML(getData());
    showToast('HTML 已导出，可以直接发送给寿星啦 ✨', 'success');
  });
  rootEl.querySelector('#btn-export-json').addEventListener('click', () => {
    exportJSON(getData());
    showToast('JSON 已保存', 'success');
  });
  rootEl.querySelector('#btn-import-html').addEventListener('click', async () => {
    try {
      const files = await pickFile({ accept: '.html' });
      const data = await importHTMLFile(files[0]);
      await doImportConfirm(data);
    } catch (e) {
      if (e.message !== '未选择文件') showToast('导入失败：' + e.message, 'error');
    }
  });
  rootEl.querySelector('#btn-import-json').addEventListener('click', async () => {
    try {
      const files = await pickFile({ accept: '.json' });
      const data = await importJSONFile(files[0]);
      await doImportConfirm(data);
    } catch (e) {
      if (e.message !== '未选择文件') showToast('导入失败：' + e.message, 'error');
    }
  });
  rootEl.querySelector('#btn-home').addEventListener('click', async () => {
    const mod = await import('../main.js');
    mod.goTo(0);
  });
}

async function doImportConfirm(newData) {
  const summary = summarizeData(newData);
  const ok = await confirmDialog(
    `<strong>将导入以下数据：</strong><br><br><pre style="white-space:pre-wrap;font-family:inherit;">${summary}</pre><br>这会覆盖当前网页的所有内容，确定继续吗？`
  );
  if (!ok) return;
  replaceData(newData);
  showToast('导入成功！刷新或重启页面以完整查看。', 'success');
}

function genP5Stars() {
  const container = rootEl.querySelector('#p5-stars');
  if (!container) return;
  let html = '';
  for (let i = 0; i < 150; i++) {
    const size = 0.5 + Math.random() * 2;
    html += `<span class="p5-s" style="top:${Math.random()*100}%;left:${Math.random()*100}%;w:${size};h:${size};o:${0.3+Math.random()*0.7};d:${Math.random()*5};"></span>`;
  }
  // 修正 w/h/d 属性
  container.innerHTML = html.replace(/w:/g, 'width:').replace(/h:/g, 'height:').replace(/;d:/g, ';animation-delay:').replace(/;o:/g, ';opacity:');
}

async function runCapsuleIntro(data) {
  const memoriesLayer = rootEl.querySelector('#p5-moments');
  const capsule = rootEl.querySelector('#capsule');
  const title2 = rootEl.querySelector('#p5-title-2');
  const title3 = rootEl.querySelector('#p5-title-3');
  const madeEl = rootEl.querySelector('#p5-made');
  const launchBtn = rootEl.querySelector('#btn-launch');

  // 显示署名
  const sig = data.person?.signature || '';
  if (sig) madeEl.textContent = `Made with Love, ${sig}`;

  // 收集可展示的"回忆光点"：照片缩略图
  const photos = data.photos || [];
  const wishes = data.wishes || [];
  const collectibles = [];
  photos.forEach(p => collectibles.push({ type: 'photo', url: p.dataUrl }));
  wishes.forEach(w => { if (w.photoDataUrl) collectibles.push({ type: 'wish', url: w.photoDataUrl }); });

  // 生成飞散的缩略图
  if (collectibles.length) {
    memoriesLayer.innerHTML = collectibles.slice(0, 20).map((c, i) => {
      const angle = (i / Math.max(collectibles.length, 1)) * Math.PI * 2;
      const r = 260 + Math.random() * 80;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      return `<img src="${c.url}" class="p5-fragment" style="--tx:${x}px;--ty:${y}px;--delay:${i*0.05}s;" />`;
    }).join('');
  }

  // 第二阶段：胶囊出现
  await wait(2400);
  capsule.classList.add('visible');
  title2.classList.add('show');

  // 第三阶段：按钮出现
  await wait(1200);
  launchBtn.style.display = 'inline-flex';
  launchBtn.classList.add('fade-in');
}

async function launchCapsule() {
  const capsule = rootEl.querySelector('#capsule');
  const title2 = rootEl.querySelector('#p5-title-2');
  const launchBtn = rootEl.querySelector('#btn-launch');
  const title3 = rootEl.querySelector('#p5-title-3');
  const star = rootEl.querySelector('#p5-star');
  const fragments = rootEl.querySelectorAll('.p5-fragment');

  launchBtn.style.display = 'none';
  title2.classList.remove('show');

  // 所有碎片飞向中心
  fragments.forEach(f => f.classList.add('center'));

  // 胶囊上升
  await wait(400);
  capsule.classList.add('launching');

  // 消失，星星出现
  await wait(2800);
  capsule.classList.remove('visible', 'launching');
  capsule.style.display = 'none';
  star.classList.add('visible');
  title3.classList.add('show');
}

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
