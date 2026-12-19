// Все разделы, ссылки и ответы доступны и без JavaScript.
const header = document.querySelector('.nav');
const menu = header.querySelector('.nav-toggle');
const links = [...header.querySelectorAll('.nav-links a')];

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.querySelector('path').setAttribute('d', open ? 'M5 5l14 14M19 5 5 19' : 'M4 9h16M4 15h16');
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', event => {
  if (!header.contains(event.target) || event.target.closest('a')) setMenu(false);
});
header.addEventListener('focusout', event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});
header.classList.add('menu-ready');

// На узком экране скриншот можно открыть целиком.
if (window.HTMLDialogElement) {
  const preview = document.createElement('dialog');
  preview.className = 'lightbox';
  preview.innerHTML = '<button type="button" aria-label="Закрыть"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg></button><img width="1200" height="800" loading="lazy" alt="">';
  document.body.append(preview);
  preview.addEventListener('click', event => {
    if (event.target === preview || event.target.closest('button')) preview.close();
  });
  document.querySelectorAll('.bento-item').forEach(card => {
    const image = card.querySelector('img');
    const zoom = document.createElement('button');
    zoom.type = 'button';
    zoom.className = 'zoom';
    zoom.setAttribute('aria-label', 'Увеличить — ' + card.querySelector('b').textContent);
    zoom.setAttribute('aria-haspopup', 'dialog');
    zoom.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#expand"/></svg>';
    zoom.addEventListener('click', () => {
      const enlarged = preview.querySelector('img');
      enlarged.src = image.currentSrc || image.src;
      enlarged.alt = image.alt;
      preview.setAttribute('aria-label', card.querySelector('b').textContent);
      preview.showModal();
    });
    card.append(zoom);
  });
}

const sections = links.map(link => document.querySelector(link.hash));
let offsets = [], selected;
function updateNav() {
  header.classList.toggle('compact', scrollY > 84);
  const marker = scrollY + Math.max(116, innerHeight * .29);
  const index = offsets.findLastIndex(top => top <= marker);
  if (index === selected) return;
  selected = index;
  links.forEach((link,i) => {
    if (i === selected) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
}
new ResizeObserver(() => {
  offsets = sections.map(section => section.offsetTop);
  updateNav();
}).observe(document.body);
addEventListener('scroll',updateNav,{passive:true});

const reveal = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) {
    e.target.classList.remove('waiting');
    e.target.classList.add('arrive');
    reveal.unobserve(e.target);
  }
}, {rootMargin:'0px 0px 14px'});
for (const el of document.querySelectorAll('.section h2,.atlas,.stat,.showcase,.pair article,.bento-item,.plan,.faq details,.cta-inner')) {
  const i = [...el.parentElement.children].indexOf(el);
  el.style.setProperty('--delay', Math.min(i,3)*24+'ms');
  el.classList.add('waiting');
  reveal.observe(el);
}

const themes = [
  ["Ночная","#0B0C15","#5EE6CF","#A78BFF"],
  ["Зимняя","#0A1020","#8ED8FF","#FFD27A"],
  ["Золото","#120E06","#F5C518","#FF9A3D"],
  ["Неон","#0A0714","#FF3FA4","#3FF2FF"],
  ["Весенняя","#1A1424","#FF9EC4","#8FE3C0"],
  ["Летняя","#1C1220","#FFB547","#FF7A8A"],
  ["Осенняя","#1A1412","#FF9A3D","#E8604A"],
  ["Снежные пики","#16161E","#FFB56B","#8FB4FF"],
  ["Вечерние горы","#141420","#F59A5A","#8C8CFF"],
  ["Летний луг","#111A16","#8FD46A","#6FB7FF"],
  ["Глубина","#08172A","#3FD6E6","#7C9BFF"],
  ["Край","#120A1E","#E38BFF","#5EE6D6"],
  ["Жеода","#0E0A18","#A98BFF","#FFB8E6"],
  ["Vespera Default","#121214","#5ee6cf","#a78bff"],
  ["Midnight Glass","#0d1014","#bcc8d6","#718397"],
  ["Ocean Blue","#091321","#65c9ff","#5884ee"],
  ["Purple Haze","#160f21","#bd89ff","#795df3"],
  ["Crimson","#190e12","#f06b78","#c6465e"],
  ["Arctic","#e8f0f5","#176c91","#6184bb"],
  ["Neon Cyber","#10101c","#55e3da","#e76ab0"],
  ["Emerald","#0c1915","#68dcb2","#65a887"],
  ["Sunset","#1d1420","#ffad7b","#d77acb"]
];
const mock = document.querySelector('.mock');
const palette = document.querySelector('.palette');
themes.forEach(([name,bg,accent,second]) => {
  const swatch = document.createElement('button');
  swatch.title = name;
  swatch.setAttribute('aria-label',name);
  swatch.style.setProperty('--swatch',accent);
  swatch.onclick = () => {
    for (const btn of palette.children) btn.setAttribute('aria-pressed',btn === swatch);
    mock.style.setProperty('--base',bg);
    mock.style.setProperty('--tint',accent);
    mock.style.setProperty('--second',second);
    mock.style.color = name === 'Arctic' ? '#152638' : '#f4f6ff';
    document.getElementById('theme-name').textContent = name;
  };
  palette.append(swatch);
});
palette.firstChild.click();

async function stats() {
  if (document.hidden) return;
  try {
    const response = await fetch('https://vespera-friends.kirildota2luna.workers.dev/v1/site');
    if (!response.ok) return;
    const data = await response.json();
    for (const key of ['online','players']) {
      if (Number.isInteger(data[key]) && data[key]>=0) {
        document.getElementById(key).textContent = data[key].toLocaleString('ru-RU');
      }
    }
  } catch { /* Сохраняем последнее известное значение при потере соединения. */ }
}
stats();
setInterval(stats,60000);
document.addEventListener('visibilitychange',stats);

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
for (const plan of document.querySelectorAll('.plan')) {
  function resetTilt() {
    plan.classList.remove('tilting');
  }
  plan.addEventListener('pointermove', event => {
    if (reduced.matches || !finePointer.matches || event.pointerType === 'touch') return;
    const rect = plan.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    plan.style.setProperty('--rx', (0.5 - y) * 7 + 'deg');
    plan.style.setProperty('--ry', (x - 0.5) * 8 + 'deg');
    plan.style.setProperty('--shine', (x - .5) * 65 + '%');
    plan.classList.add('tilting');
  });
  plan.addEventListener('pointerleave', resetTilt);
  plan.addEventListener('pointercancel', resetTilt);
  reduced.addEventListener('change', resetTilt);
}
