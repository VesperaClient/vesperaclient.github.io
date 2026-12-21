// Языки и валюта сайта (Claude). Сайт написан по-русски; en/uk — словарь data/i18n.json
// (источник — tools/site/i18n.tsv, сборка tools/site/build-i18n.py). Переводим текст на странице
// и всё, что скрипты дорисуют позже (MutationObserver). Чего нет в словаре — остаётся по-русски.
// Цены: основа в долларах (data-usd у .price), курс — сервер /rates (обновляется раз в 6 ч).
(() => {
  const LANGS = { ru: 'Русский', en: 'English', uk: 'Українська' };
  const CURS = { USD: '$', EUR: '€', UAH: '₴', RUB: '₽', KZT: '₸', BYN: 'Br', PLN: 'zł' };
  const BY_LANG = { ru: 'RUB', en: 'USD', uk: 'UAH' };
  const RATES_URL = 'https://vespera-friends.kirildota2luna.workers.dev/rates';
  const FALLBACK = { USD: 1, EUR: 0.92, UAH: 45, RUB: 80, KZT: 510, BYN: 3.3, PLN: 3.9 };
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

  const q = new URLSearchParams(location.search).get('lang');
  const nav = (navigator.language || 'ru').toLowerCase();
  // поисковые роботы (Google ходит с en-US) видят основную русскую версию, иначе в поиск попадает английская
  const bot = /bot|crawl|spider|slurp|yandex|google|bing|duckduck|lighthouse/i.test(navigator.userAgent);
  const guess = bot ? 'ru' : nav.startsWith('uk') ? 'uk' : /^(ru|be|kk)/.test(nav) ? 'ru' : 'en';
  const lang = LANGS[q] ? q : !bot && LANGS[store.get('vx-lang')] ? store.get('vx-lang') : guess;
  let cur = CURS[store.get('vx-cur')] ? store.get('vx-cur') : BY_LANG[lang];
  let rates = FALLBACK, ratesAt = 0;
  if (LANGS[q]) store.set('vx-lang', q);
  document.documentElement.lang = lang;
  // своя каноническая ссылка у версии на другом языке (?lang=en / ?lang=uk), чтобы поиск не склеивал её с русской
  if (LANGS[q] && q !== 'ru') document.querySelector('link[rel=canonical]')?.setAttribute('href', 'https://vesperaclient.pages.dev/?lang=' + q);

  // ---- перевод ----
  let dict = null;
  const col = lang === 'en' ? 0 : 1;
  const RU = /[А-Яа-яЁё]/;
  const tr = s => (dict[s] ? dict[s][col] : null);
  function translate(raw) {
    const t = raw.trim();
    if (!t || !RU.test(t)) return null;
    let out = tr(t);
    if (!out) { // «Wings. Описание» — подписи для экранных читалок
      const m = /^([A-Za-z0-9 +&#.'-]+?)\. (.+)$/.exec(t);
      if (m && !RU.test(m[1]) && tr(m[2])) out = m[1] + '. ' + tr(m[2]);
    }
    if (!out) {
      const m = /^(Увеличить — )(.+)$/.exec(t);
      if (m) out = tr(m[1]) + (tr(m[2]) || m[2]);
    }
    if (!out) {
      const m = /^(Активна до|Закончилась) (.+)$/.exec(t);
      if (m) out = (lang === 'en' ? (m[1] === 'Активна до' ? 'Active until ' : 'Expired ') : (m[1] === 'Активна до' ? 'Активна до ' : 'Закінчилася ')) + m[2];
    }
    // перевод совпал с оригиналом («Арсенал», «Ключ» по-украински) — не трогаем: запись того же текста
    // снова будит наблюдатель, и он крутится без конца (страница виснет)
    if (!out || out === t) return null;
    const res = raw.replace(t, out);
    return res === raw ? null : res;
  }
  const ATTRS = ['aria-label', 'placeholder', 'alt', 'title'];
  function walk(root) {
    if (root.nodeType === 3) { const v = translate(root.nodeValue); if (v) root.nodeValue = v; return; }
    if (root.nodeType !== 1 || root.nodeName === 'SCRIPT' || root.nodeName === 'STYLE') return;
    for (const a of ATTRS) { const v = root.getAttribute(a); const n = v && translate(v); if (n) root.setAttribute(a, n); }
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) { const v = translate(n.nodeValue); if (v) n.nodeValue = v; }
      else for (const a of ATTRS) { const v = n.getAttribute(a); const t = v && translate(v); if (t) n.setAttribute(a, t); }
    }
  }
  function translatePage() {
    walk(document.body);
    const t = translate(document.title); if (t) document.title = t;
    document.querySelectorAll('meta[name=description],meta[property^="og:"]').forEach(m => {
      const v = translate(m.content || ''); if (v) m.content = v; });
    new MutationObserver(list => {
      for (const r of list) {
        if (r.type === 'characterData') { const v = translate(r.target.nodeValue); if (v && v !== r.target.nodeValue) r.target.nodeValue = v; }
        else if (r.type === 'attributes') { const old = r.target.getAttribute(r.attributeName) || ''; const v = translate(old); if (v && v !== old) r.target.setAttribute(r.attributeName, v); }
        else r.addedNodes.forEach(walk);
      }
      const t2 = translate(document.title); if (t2 && t2 !== document.title) document.title = t2;
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (lang !== 'ru') {
    fetch('data/i18n.json').then(r => r.json()).then(d => { dict = d; translatePage(); }).catch(() => {});
  }

  // ---- цены ----
  const T = {
    ru: { rate: 'Цены по курсу на', rub: 'Оплата в рублях — через FunPay.', funpay: 'Купить на FunPay', jar: 'Оплатить в банку' },
    en: { rate: 'Prices at the exchange rate of', rub: 'Ruble payments go through FunPay.', funpay: 'Buy on FunPay', jar: 'Pay to the jar' },
    uk: { rate: 'Ціни за курсом на', rub: 'Оплата в рублях — через FunPay.', funpay: 'Купити на FunPay', jar: 'Оплатити в банку' },
  }[lang];
  const FUNPAY = 'https://funpay.com/users/14348470/';
  const locale = { ru: 'ru-RU', en: 'en-US', uk: 'uk-UA' }[lang];
  function money(usd) {
    const v = usd * (rates[cur] || FALLBACK[cur]);
    const whole = ['UAH', 'RUB', 'KZT'].includes(cur);
    return new Intl.NumberFormat(locale, { style: 'currency', currency: cur,
      minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 })
      .format(whole ? Math.round(v) : Math.round(v * 100) / 100);
  }
  function renderPrices() {
    document.querySelectorAll('.price[data-usd]').forEach(p => {
      const usd = Number(p.dataset.usd);
      p.innerHTML = '';
      const b = document.createElement('b'); b.textContent = money(usd); p.append(b);
      if (cur !== 'USD') { const s = document.createElement('small'); s.className = 'price-usd'; s.textContent = '≈ $' + usd.toFixed(2); p.append(' ', s); }
    });
    const note = document.getElementById('price-rate');
    if (note) {
      const d = new Date(ratesAt || Date.now()).toLocaleDateString(locale, { day: 'numeric', month: 'long' });
      note.textContent = (cur === 'USD' ? '' : T.rate + ' ' + d + '. ') + (cur === 'RUB' ? T.rub : '');
      note.hidden = !note.textContent.trim();
    }
    // рубли — оплата через FunPay (банка Monobank рубли не принимает): кнопки тарифов ведут туда
    document.documentElement.dataset.cur = cur;
    document.querySelectorAll('a[data-plan]').forEach(a => {
      if (!a.dataset.jar) a.dataset.jar = a.getAttribute('href');
      const rub = cur === 'RUB', txt = [...a.childNodes].find(n => n.nodeType === 3 && n.nodeValue.trim());
      a.href = rub ? FUNPAY : a.dataset.jar;
      if (txt) txt.nodeValue = rub ? T.funpay : T.jar;
    });
    const label = document.getElementById('loc-label');
    if (label) label.textContent = lang.toUpperCase() + ' · ' + CURS[cur];
  }
  fetch(RATES_URL).then(r => r.json()).then(j => {
    if (j && j.rates) { rates = { ...FALLBACK, ...j.rates }; ratesAt = j.at || Date.now(); renderPrices(); }
  }).catch(() => {});

  // ---- переключатель ----
  function setup() {
    const btn = document.getElementById('loc-btn'), pop = document.getElementById('loc-pop');
    if (!btn || !pop) return;
    const langs = document.getElementById('loc-langs'), curs = document.getElementById('loc-curs');
    for (const [k, name] of Object.entries(LANGS)) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.lang = k;
      if (k === lang) b.setAttribute('aria-pressed', 'true');
      b.onclick = () => { if (k === lang) return close(); store.set('vx-lang', k);
        const u = new URL(location.href); u.searchParams.delete('lang'); location.replace(u); };
      langs.append(b);
    }
    for (const [k, sym] of Object.entries(CURS)) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = sym + ' ' + k;
      b.setAttribute('aria-pressed', String(k === cur));
      b.onclick = () => { cur = k; store.set('vx-cur', k);
        curs.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); renderPrices(); close(); };
      curs.append(b);
    }
    const close = () => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.onclick = e => { e.stopPropagation(); pop.hidden = !pop.hidden; btn.setAttribute('aria-expanded', String(!pop.hidden));
      if (!pop.hidden) pop.querySelector('[aria-pressed=true]')?.focus(); };
    document.addEventListener('click', e => { if (!pop.hidden && !pop.contains(e.target)) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { close(); btn.focus(); } });
  }
  setup();
  renderPrices();
})();
