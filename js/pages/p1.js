// =====================================================
// P1 —— 水彩生日蛋糕页
// 核心视觉：用户提供的 watercolor-cake.png
// =====================================================

import { getData } from '../dataManager.js';

let rootEl = null;
let animStarted = false;

export async function render(initialData) {
  rootEl = document.createElement('section');
  rootEl.className = 'page p1-page';
  rootEl.innerHTML = template(initialData);
  return rootEl;
}

export function destroy() { animStarted = false; }
export function onDataChange(data) {
  if (!rootEl) return;
  rootEl.querySelector('#p1-name').textContent = data.person?.name ? `Happy Birthday, ${data.person.name}!` : 'Happy Birthday!';
  rootEl.querySelector('#p1-blessing').textContent = data.person?.blessing || '';
  rootEl.querySelector('#p1-signature').textContent = data.person?.signature ? `With Love, ${data.person.signature}` : '';
}

export function mounted() {
  if (animStarted) return;
  animStarted = true;
  runAnimations();
}

function template(data) {
  const d = data || {};
  const name = d.person?.name ? `Happy Birthday, ${d.person.name}!` : 'Happy Birthday!';
  const blessing = d.person?.blessing || '';
  const signature = d.person?.signature ? `With Love, ${d.person.signature}` : '';

  return `
    <div class="p1-wrap">
      <!-- 装饰星星 -->
      <span class="deco-star" style="top:10%;left:8%;font-size:28px;">✦</span>
      <span class="deco-star" style="top:20%;right:12%;font-size:22px;animation-delay:1.2s;">✧</span>
      <span class="deco-star" style="bottom:18%;left:15%;animation-delay:0.7s;">✦</span>
      <span class="deco-star" style="bottom:25%;right:8%;font-size:26px;animation-delay:1.8s;">✧</span>
      <span class="deco-star" style="top:45%;left:3%;font-size:16px;animation-delay:0.3s;">·</span>
      <span class="deco-star" style="top:55%;right:4%;font-size:16px;animation-delay:2.1s;">·</span>

      <div class="p1-cake-area">
        <div class="p1-cake-wrap">
          <img src="assets/watercolor-cake.png" class="p1-cake-img" alt="birthday cake" />
        </div>
      </div>

      <div class="p1-text-area">
        <h1 class="p1-name hand-en" id="p1-name">${name}</h1>
        ${d.person?.age ? `<p class="p1-age">${d.person.age} 岁啦 🎉</p>` : ''}
        <p class="p1-blessing" id="p1-blessing">${blessing}</p>
        <p class="p1-signature hand-en" id="p1-signature">${signature}</p>
      </div>
    </div>
  `;
}

function runAnimations() {
  const cake = rootEl.querySelector('.p1-cake-wrap');
  const name = rootEl.querySelector('.p1-name');
  const blessing = rootEl.querySelector('.p1-blessing');
  const signature = rootEl.querySelector('.p1-signature');

  if (cake) {
    cake.style.opacity = '0';
    cake.style.transform = 'translateY(24px)';
    setTimeout(() => {
      cake.style.transition = 'all 1.2s ease';
      cake.style.opacity = '1';
      cake.style.transform = 'translateY(0)';
    }, 200);
  }

  [name, blessing, signature].forEach((el, i) => {
    if (!el) return;
    el.style.opacity = '0';
    el.style.transform = 'translateY(12px)';
    setTimeout(() => {
      el.style.transition = 'all 0.8s ease';
      el.style.opacity = '1';
      el.style.transform = 'translateY(0)';
    }, 700 + i * 500);
  });
}
