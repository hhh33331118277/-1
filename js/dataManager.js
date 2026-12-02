// =====================================================
// dataManager.js —— 统一数据模型与业务状态管理
// 所有页面共享同一份 birthdayData，任何修改都通过这里
// =====================================================

const STORAGE_KEY = 'a_little_universe_data_v3'; // 版本更新：强制重置到完整演示数据

// —— 默认数据结构 ——
function createDefaultData() {
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),

    person: {
      name: '',
      age: '',
      blessing: '',
      signature: ''
    },

    // photos: [{ id, dataUrl, createdAt }]
    photos: [],

    // memories: [{ id, photoId, title, content, date }]
    // 与 photos 通过 photoId 关联
    memories: [],

    // wishes: [{ id, title, content, date, photoDataUrl }]
    // 每条愿望自带独立照片
    wishes: [],

    letter: {
      sender: '',
      receiver: '',
      title: '',
      content: ''
    }
  };
}

// —— 单例 ——
let _data = null;
let _persistTimer = null;
const listeners = new Set();

// —— 初始化 ——
export async function initData() {
  // 尝试从 IndexedDB 读取
  try {
    const saved = await loadFromStorage();
    if (saved && saved.version && (saved.person?.name || saved.photos?.length)) {
      _data = saved;
    } else {
      // 没有有效数据 → 尝试加载示例
      _data = await tryLoadDemoData();
    }
  } catch (e) {
    console.warn('[dataManager] 读取存储失败，使用默认数据', e);
    _data = await tryLoadDemoData();
  }
  return _data;
}

// —— 首次启动时加载示例数据 ——
async function tryLoadDemoData() {
  const demoImgPaths = [
    'assets/demo-memory-1.jpg',
    'assets/demo-memory-2.jpg',
    'assets/demo-memory-3.jpg',
    'assets/demo-memory-4.jpg',
  ];

  let images = [];
  try {
    images = await Promise.all(demoImgPaths.map(p => fetchImageAsDataURL(p)));
    images = images.filter(Boolean);
  } catch (e) {
    console.warn('[dataManager] 示例图片加载失败', e);
  }

  if (!images.length) return createDefaultData();

  // 构建示例数据
  const photoIds = images.map((_, i) => genId('photo'));
  const photos = images.map((url, i) => ({
    id: photoIds[i],
    dataUrl: url,
    createdAt: new Date().toISOString()
  }));

  const memories = [
    { id: genId('mem'), photoId: photoIds[0], title: '那天的生日派对', content: '阳光透过窗帘，气球在屋顶轻轻摇晃，蜡烛的光映在每个人的笑脸上。', date: '2025-06-15' },
    { id: genId('mem'), photoId: photoIds[1], title: '野餐的午后', content: '草地上的格子布、彩色的纸杯蛋糕、还有你笑得特别开心的样子。', date: '2025-07-20' },
    { id: genId('mem'), photoId: photoIds[2], title: '草莓蛋糕', content: '你亲手做的蛋糕，每一颗草莓都像是小小的日落。', date: '2025-08-08' },
    { id: genId('mem'), photoId: photoIds[3], title: '许愿的那一刻', content: '烛光闪烁，你闭上眼睛的那几秒，好像整个世界都安静了。', date: '2025-09-12' },
  ];

  const wishes = [
    { id: genId('wish'), title: '去看一次海边日落', content: '希望有一天可以在喜欢的城市，看一场很漂亮的日落，踩在柔软的沙滩上。', date: '2026', photoDataUrl: '' },
    { id: genId('wish'), title: '学会弹一首歌', content: '把《小星星》弹得特别好听，录下来发给你。', date: '', photoDataUrl: '' },
    { id: genId('wish'), title: '和最好的朋友去旅行', content: '背包客也好，自驾游也好，一起去一个没去过的地方。', date: '', photoDataUrl: '' },
  ];

  const demo = {
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    person: {
      name: 'Alice',
      age: '25',
      blessing: '愿所有美好的事物，都在新的一岁里找到你。',
      signature: 'with love, Bob'
    },
    photos,
    memories,
    wishes,
    letter: {
      sender: 'Bob',
      receiver: 'Alice',
      title: '写给你',
      content: '亲爱的 Alice，\n\n又一年你的生日到了。时间过得真快，好像昨天我们还是刚认识的样子。\n\n谢谢你这一年带给我的所有笑声和温暖，希望下一年、再下一年，我们还能这样一起过。\n\n生日快乐。\n\n永远是你的 Bob'
    }
  };

  // 保存到存储，下次直接读
  persistToStorage(demo).catch(() => {});
  return demo;
}

// fetch 图片并转为 dataURL
function fetchImageAsDataURL(path) {
  return fetch(path)
    .then(r => { if (!r.ok) throw new Error('not found'); return r.blob(); })
    .then(blob => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    }))
    .catch(() => null);
}

// —— 获取当前数据（拷贝，外部不可直接改）——
export function getData() {
  if (!_data) _data = createDefaultData();
  return JSON.parse(JSON.stringify(_data));
}

// —— 原子式更新 ——
// updater: (draft) => { 修改 draft 的字段 }
export function updateData(updater) {
  if (!_data) _data = createDefaultData();
  // 使用结构化克隆让 updater 安全修改
  const draft = JSON.parse(JSON.stringify(_data));
  updater(draft);
  draft.updatedAt = new Date().toISOString();
  _data = draft;

  // 通知所有监听器
  listeners.forEach(fn => {
    try { fn(_data); } catch (e) { console.error(e); }
  });

  // 防抖持久化
  schedulePersist();
  return _data;
}

// —— 替换整个数据（导入时使用）——
export function replaceData(newData) {
  _data = JSON.parse(JSON.stringify(newData));
  _data.updatedAt = new Date().toISOString();
  listeners.forEach(fn => {
    try { fn(_data); } catch (e) { console.error(e); }
  });
  schedulePersist();
}

// —— 订阅变更 ——
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// —— 简单 ID 生成 ——
export function genId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// —— 持久化（防抖）——
function schedulePersist() {
  if (_persistTimer) clearTimeout(_persistTimer);
  _persistTimer = setTimeout(() => {
    persistToStorage(_data).catch(e => console.warn('[dataManager] 持久化失败', e));
  }, 300);
}

// =====================================================
// IndexedDB 封装（由 storage.js 提供）
// 这里动态 import，避免循环依赖
// =====================================================
let storageModule = null;
async function getStorage() {
  if (!storageModule) {
    storageModule = await import('./storage.js');
  }
  return storageModule;
}

async function persistToStorage(data) {
  try {
    const s = await getStorage();
    await s.saveAll(STORAGE_KEY, data);
  } catch (e) {
    // IndexedDB 失败时降级到 localStorage（仅存元数据，图片可能丢失）
    console.warn('[dataManager] IndexedDB 写入失败', e);
  }
}

async function loadFromStorage() {
  try {
    const s = await getStorage();
    return await s.loadAll(STORAGE_KEY);
  } catch (e) {
    console.warn('[dataManager] IndexedDB 读取失败', e);
    return null;
  }
}

// —— 工具方法：方便各页面调用 ——

export const api = {
  // Person
  setPersonField(key, value) {
    updateData(d => { d.person[key] = value; });
  },

  // Photos
  addPhotos(dataUrls) {
    const photos = dataUrls.map(url => ({
      id: genId('photo'),
      dataUrl: url,
      createdAt: new Date().toISOString()
    }));
    updateData(d => { d.photos.push(...photos); });
    return photos;
  },

  deletePhoto(photoId) {
    updateData(d => {
      d.photos = d.photos.filter(p => p.id !== photoId);
      // 同时删除对应回忆
      d.memories = d.memories.filter(m => m.photoId !== photoId);
    });
  },

  replacePhoto(photoId, newDataUrl) {
    updateData(d => {
      const p = d.photos.find(x => x.id === photoId);
      if (p) p.dataUrl = newDataUrl;
    });
  },

  // Memories
  addMemory(photoId) {
    const mem = { id: genId('mem'), photoId, title: '', content: '', date: '' };
    updateData(d => { d.memories.push(mem); });
    return mem;
  },

  updateMemory(memId, patch) {
    updateData(d => {
      const m = d.memories.find(x => x.id === memId);
      if (m) Object.assign(m, patch);
    });
  },

  // Wishes
  addWish() {
    const wish = {
      id: genId('wish'),
      title: '',
      content: '',
      date: '',
      photoDataUrl: ''
    };
    updateData(d => { d.wishes.push(wish); });
    return wish;
  },

  updateWish(wishId, patch) {
    updateData(d => {
      const w = d.wishes.find(x => x.id === wishId);
      if (w) Object.assign(w, patch);
    });
  },

  deleteWish(wishId) {
    updateData(d => { d.wishes = d.wishes.filter(w => w.id !== wishId); });
  },

  // Letter
  setLetterField(key, value) {
    updateData(d => { d.letter[key] = value; });
  },

  setLetter(patch) {
    updateData(d => { Object.assign(d.letter, patch); });
  }
};
