// =====================================================
// fileIO.js —— JSON / HTML 导入导出
// HTML 导出会读取所有 JS/CSS 源码并内联，产物完全自包含
// =====================================================

const DATA_MARKER = '<!-- __BIRTHDAY_DATA__ -->';

// —— JSON 导出 ——
export function exportJSON(data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `a-little-universe-${dateTag()}.json`);
}

// —— JSON 导入 ——
export function importJSONFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取文件失败'));
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data.person || typeof data.person !== 'object') throw new Error('JSON 格式不正确');
        resolve(data);
      } catch (e) { reject(e); }
    };
    reader.readAsText(file);
  });
}

// —— HTML 导出（完全自包含）——
export async function exportHTML(data) {
  try {
    const [cssCode, ...jsCodes] = await Promise.all([
      fetchText('css/styles.css'),
      fetchText('js/main.js'),
      fetchText('js/dataManager.js'),
      fetchText('js/storage.js'),
      fetchText('js/imageUtils.js'),
      fetchText('js/fileIO.js'),
      fetchText('js/pages/p0.js'),
      fetchText('js/pages/p1.js'),
      fetchText('js/pages/p2.js'),
      fetchText('js/pages/p3.js'),
      fetchText('js/pages/p4.js'),
      fetchText('js/pages/p5.js'),
    ]);

    // 合并 JS（ESM 的 import/export 改成普通函数 + globals）
    const combinedJS = buildStandaloneJS(jsCodes);

    const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>A Little Universe for You</title>
  <style>${cssCode}</style>
</head>
<body>
  <div id="app"></div>
  <script>
    window.__BIRTHDAY_DATA__ = ${JSON.stringify(data)};
  </script>
  <script>
${combinedJS}
  </script>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const name = (data.person?.name || 'birthday').replace(/[^a-zA-Z0-9_\-\u4e00-\u9fa5]/g, '_');
    triggerDownload(blob, `A-Little-Universe-for-${name}.html`);
  } catch (e) {
    console.error(e);
    alert('导出失败：' + e.message);
  }
}

// 把 ESM 代码转成自包含脚本（去掉 import/export，改为 window globals）
function buildStandaloneJS(sources) {
  // 顺序：main.js 最后，因为它会调用 startApp()
  const [main, ...rest] = sources;
  const libCode = rest.map(src => stripESM(src)).join('\n\n');
  const mainCode = stripESM(main);

  return `
// ===== Generated standalone bundle =====
(function(){
  ${libCode}

  // 导出模板路径改成本地空实现（导出的 HTML 不需要再 fetch 模板）
  async function loadTemplate() {
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>A Little Universe for You</title></head><body><!-- __BIRTHDAY_DATA__ --></body></html>';
  }

  ${mainCode}

  // 自动启动
  window.addEventListener('DOMContentLoaded', async () => {
    await startApp({ skipImport: true });
  });
})();
`.trim();
}

// 去掉 export / import 语句
function stripESM(code) {
  // import ... from '...'; → 删掉
  let s = code.replace(/^\s*import\s+[^;]+from\s+['"][^'"]+['"]\s*;?\s*$/gm, '');
  s = s.replace(/^\s*import\s+['"][^'"]+['"]\s*;?\s*$/gm, '');
  // export function / export const / export let / export var → 去掉 export
  s = s.replace(/^\s*export\s+(async\s+)?function/gm, '$1function');
  s = s.replace(/^\s*export\s+(const|let|var)\s+/gm, '$1 ');
  s = s.replace(/^\s*export\s*\{[^}]*\}\s*;?\s*$/gm, '');
  // export default → 去掉
  s = s.replace(/^\s*export\s+default\s+/gm, '');
  // __BIRTHDAY_DATA__ 占位符相关
  return s;
}

// —— HTML 导入 ——
export function importHTMLFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取文件失败'));
    reader.onload = () => {
      try {
        const text = reader.result;
        // 尝试多种模式提取数据
        let data = null;
        // 模式 1: window.__BIRTHDAY_DATA__ = {...};
        const m1 = text.match(/window\.__BIRTHDAY_DATA__\s*=\s*(\{[\s\S]*?\});/);
        if (m1) data = JSON.parse(m1[1]);
        // 模式 2: 导出的 JSON 文件
        if (!data) {
          // 尝试直接作为 JSON 解析
          try { data = JSON.parse(text); } catch {}
        }
        if (!data) throw new Error('未在文件中找到生日数据');
        if (!data.person) throw new Error('数据格式不正确');
        resolve(data);
      } catch (e) { reject(e); }
    };
    reader.readAsText(file);
  });
}

// —— 通用文件选择器 ——
export function pickFile({ accept = '.json,.html' } = {}) {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => {
      const files = Array.from(input.files || []);
      if (!files.length) reject(new Error('未选择文件'));
      else resolve(files);
    };
    input.click();
  });
}

// —— 数据摘要（导入前展示）——
export function summarizeData(data) {
  if (!data || !data.person) return '无效数据';
  return [
    `寿星：${data.person.name || '未填写'}${data.person.age ? ' (' + data.person.age + ' 岁)' : ''}`,
    `制作人：${data.person.signature || '未填写'}`,
    `照片：${data.photos?.length || 0} 张`,
    `回忆：${data.memories?.length || 0} 段`,
    `愿望：${data.wishes?.length || 0} 条`,
    `信件：${data.letter?.content ? '已写' : '未写'}`,
    `最后更新：${data.updatedAt ? new Date(data.updatedAt).toLocaleString() : '-'}`
  ].join('\n');
}

// —— 内部工具 ——
function fetchText(url) {
  return fetch(url).then(r => {
    if (!r.ok) throw new Error('无法加载 ' + url);
    return r.text();
  });
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function dateTag() {
  return new Date().toISOString().slice(0, 10);
}
