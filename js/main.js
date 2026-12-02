// =====================================================
// main.js —— 应用入口 + 简单路由
// 七个页面：P0(0) ~ P5(6)，P1.5 作为 P1(1) 与 P2(2) 之间的过渡
// =====================================================

import { initData, getData, replaceData, subscribe } from './dataManager.js';

const PAGES = ['P0', 'P1', 'P15', 'P2', 'P3', 'P4', 'P5'];
let currentPage = 0;
let pageModule = null;
let leaving = false;
let unsubscribe = null;

window.replaceData = replaceData; // 给 export-template.html 用

export async function startApp({ skipImport = false } = {}) {
  await initData();
  const app = document.getElementById('app');

  // 订阅数据变化，当前页面可以刷新
  if (unsubscribe) unsubscribe();
  unsubscribe = subscribe(() => {
    // 通知当前页面重新渲染（由各页自行处理）
    if (pageModule?.onDataChange) pageModule.onDataChange(getData());
  });

  // 首次渲染
  currentPage = 0;
  await renderPage(currentPage);

  // 全局键盘左右翻页（开发便利）
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'ArrowLeft') goPrev();
    else if (e.key === 'ArrowRight') goNext();
  });
}

export async function goNext() {
  if (leaving) return;
  if (currentPage >= PAGES.length - 1) return;
  await transition(currentPage + 1);
}

export async function goPrev() {
  if (leaving) return;
  if (currentPage <= 0) return;
  await transition(currentPage - 1);
}

// 通用跳转到任意页面（0-5）
export async function goTo(idx) {
  if (leaving) return;
  if (idx < 0 || idx >= PAGES.length) return;
  if (idx === currentPage) return;
  await transition(idx);
}

async function transition(nextIdx) {
  leaving = true;
  const app = document.getElementById('app');

  // 旧页面退场
  const oldEl = app.querySelector('.page');
  if (oldEl) {
    oldEl.classList.add('leaving');
    await new Promise(r => setTimeout(r, 350));
  }
  currentPage = nextIdx;
  await renderPage(currentPage);
  leaving = false;
}

async function renderPage(idx) {
  const app = document.getElementById('app');
  app.innerHTML = '';
  if (pageModule?.destroy) pageModule.destroy();

  const mod = await loadPage(idx);
  pageModule = mod;
  const el = await mod.render(getData());
  app.appendChild(el);

  // 轻量进度点
  if (idx < PAGES.length - 1) {
    const dots = document.createElement('div');
    dots.className = 'progress-dots';
    dots.innerHTML = PAGES.map((_, i) =>
      `<span class="dot ${i === idx ? 'active' : i < idx ? 'done' : ''}"></span>`
    ).join('');
    app.appendChild(dots);
  }

  // 前后箭头（P0 隐藏左箭头，最后一页隐藏右箭头）
  if (idx > 0) {
    const prev = document.createElement('button');
    prev.className = 'nav-arrows nav-prev';
    prev.innerHTML = '‹';
    prev.title = '上一页';
    prev.onclick = () => goPrev();
    app.appendChild(prev);
  }
  if (idx < PAGES.length - 1) {
    const next = document.createElement('button');
    next.className = 'nav-arrows nav-next';
    next.innerHTML = '›';
    next.title = '下一页';
    next.onclick = () => goNext();
    app.appendChild(next);
  }

  // 通知页面挂载完成
  if (mod.mounted) mod.mounted();
}

async function loadPage(idx) {
  const names = ['p0', 'p1', 'p15', 'p2', 'p3', 'p4', 'p5'];
  return import(`./pages/${names[idx]}.js`);
}

// —— 通用工具：Toast ——
export function showToast(msg, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2500);
}

// —— 确认对话框 ——
export function confirmDialog(msg) {
  return new Promise(resolve => {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal">
        <h3>请确认</h3>
        <p>${msg}</p>
        <div class="modal-actions">
          <button class="btn btn-outline btn-small" data-act="cancel">取消</button>
          <button class="btn btn-small" data-act="ok">确认</button>
        </div>
      </div>
    `;
    backdrop.addEventListener('click', (e) => {
      const act = e.target.dataset.act;
      if (act === 'ok') { backdrop.remove(); resolve(true); }
      else if (act === 'cancel' || e.target === backdrop) { backdrop.remove(); resolve(false); }
    });
    document.body.appendChild(backdrop);
  });
}

// —— 自动启动 ——
// 如果 window.__BIRTHDAY_DATA__ 已被注入（独立 HTML 导出模式），就不自动启动
if (typeof window !== 'undefined' && !window.__BIRTHDAY_DATA__) {
  document.addEventListener('DOMContentLoaded', () => {
    startApp().catch(err => {
      console.error('startApp failed:', err);
      document.getElementById('app').innerHTML = `<p style="padding:40px;color:#333;">页面加载失败，请刷新重试。<br>错误：${err.message}</p>`;
    });
  });
}
