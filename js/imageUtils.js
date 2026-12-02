// =====================================================
// imageUtils.js —— 图片压缩 / 预览 / Base64 转换
// 所有页面上传图片都走这里，保证行为一致
// =====================================================

const MAX_DIM = 1920;         // 压缩后最长边
const JPEG_QUALITY = 0.82;    // 压缩质量
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB 源文件上限

export function validateFile(file) {
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    return { ok: false, msg: `不支持的格式：${file.type}，请使用 JPG / PNG / WEBP` };
  }
  if (file.size > MAX_FILE_SIZE) {
    return { ok: false, msg: `文件过大（${(file.size / 1024 / 1024).toFixed(1)}MB），请使用 20MB 以内的图片` };
  }
  return { ok: true };
}

// 压缩图片并转为 dataURL
export async function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取文件失败'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片解码失败'));
      img.onload = () => {
        let { width, height } = img;
        const ratio = Math.min(1, MAX_DIM / Math.max(width, height));
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        // 白底处理 PNG 透明区
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        resolve(canvas.toDataURL('image/jpeg', JPEG_QUALITY));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// 批量处理
export async function processFiles(fileList, onProgress) {
  const files = Array.from(fileList);
  const results = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const v = validateFile(f);
    if (!v.ok) {
      console.warn(`跳过文件 ${f.name}: ${v.msg}`);
      continue;
    }
    try {
      const dataUrl = await compressImage(f);
      results.push(dataUrl);
    } catch (e) {
      console.error(`处理 ${f.name} 失败:`, e);
    }
    if (onProgress) onProgress(i + 1, files.length);
  }
  return results;
}

// 为 dataURL 生成一个 img 元素的加载 Promise
export function loadImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = dataUrl;
  });
}
