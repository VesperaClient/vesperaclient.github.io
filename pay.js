// Автооплата через банку (Claude): тариф + ID ПК → код заказа → оплата → ключ. Сервер — friends-server/src/pay.js.
// Пока на сервере нет токена банка, кнопки тарифов просто открывают банку, как раньше.
(() => {
  const form = document.getElementById('pay');
  if (!form) return;
  const API = 'https://vespera-friends.kirildota2luna.workers.dev/v1/pay/';
  const $ = (id) => document.getElementById(id);
  const PLANS = { '2w': ['2 недели', 57], '1mo': ['Месяц', 100], '3mo': ['3 месяца', 250] };
  const ERR = {
    bad_hwid: 'Проверь ID ПК: 16 символов, как в лаунчере.',
    two_weeks: 'Две недели можно взять не больше двух раз подряд. Выбери месяц.',
    ip_limit: 'Слишком много заказов с этой сети. Напиши в Discord.',
    disabled: 'Автооплата сейчас не работает. Напиши в Discord.',
  };
  const WAIT = {
    wait: 'Жду оплату. Ключ появится здесь через 1–2 минуты после перевода.',
    less: 'Пришло меньше, чем нужно. Доплати с тем же кодом в комментарии или напиши в Discord.',
    paid: 'Оплата пришла, выпускаю ключ…',
  };
  const store = { get() { try { return JSON.parse(localStorage.getItem('vx-pay')); } catch { return null; } },
    set(v) { try { localStorage.setItem('vx-pay', JSON.stringify(v)); } catch {} } };
  const say = (t, err) => { const m = $('payMsg'); m.textContent = t; m.classList.toggle('err', !!err); };
  const post = async (path, body) => (await fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
  let plan = '1mo', timer = 0, run = 0; // run — номер текущего заказа: ответы по прошлому не показываем

  function open(p) {
    plan = p; run++; clearTimeout(timer);
    $('payPlan').textContent = PLANS[p][0]; $('paySum').textContent = PLANS[p][1];
    $('payAsk').hidden = false; $('payGo').hidden = true; $('payOut').hidden = true; say('');
    form.hidden = false;
  }
  function show(o, hwid) {
    $('payAsk').hidden = true;
    $('payGo').hidden = o.status === 'done' || o.status === 'paid';
    $('payCode').textContent = o.code; $('payLink').href = o.url;
    if (o.status === 'done') { $('payKey').textContent = o.key; $('payOut').hidden = false; say('Готово! Вот твой ключ.'); return; }
    say(WAIT[o.status], o.status === 'less');
    watch(o.code, hwid);
  }
  function watch(code, hwid, until = Date.now() + 40 * 60_000) {
    const my = run;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      let o = null;
      try { o = await post('status', { code, hwid }); } catch {}
      if (my !== run) return;
      if (o && o.ok && o.status === 'done') return show(o, hwid);
      if (o && o.ok) { $('payGo').hidden = o.status === 'paid'; say(WAIT[o.status], o.status === 'less'); }
      if (Date.now() < until) watch(code, hwid, until);
      else say('Оплаты пока не видно. Если уже оплатил, обнови страницу или напиши в Discord и назови код.', true);
    }, 15_000);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const hwid = $('payHw').value.replace(/[^0-9a-f]/gi, '').toUpperCase();
    if (hwid.length !== 16) { say(ERR.bad_hwid, true); $('payHw').focus(); return; }
    const btn = form.querySelector('button[type=submit]'), my = run;
    btn.disabled = true; say('Создаю заказ…');
    try {
      const o = await post('order', { plan, hwid });
      if (my === run) {
        if (o.ok) { store.set({ code: o.code, hwid, plan, at: Date.now() }); show(o, hwid); }
        else say(ERR[o.error] || ERR.disabled, true);
      }
    } catch { if (my === run) say('Нет связи с сервером — попробуй ещё раз.', true); }
    btn.disabled = false;
  });
  $('payCopy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('payKey').textContent); $('payCopy').textContent = 'Скопировано'; }
    catch { const sel = getSelection(), rg = document.createRange(); rg.selectNodeContents($('payKey')); sel.removeAllRanges(); sel.addRange(rg); }
    setTimeout(() => { $('payCopy').textContent = 'Копировать'; }, 1500);
  });

  post('order', { check: 1 }).then(async (r) => {
    if (!r.ready) return;
    $('howBuy').textContent = 'Как купить: выбери тариф, впиши ID ПК из лаунчера и оплати в банку Monobank (можно с любой карты). Ключ появится на сайте сам. Можно и через FunPay. Минимальный срок — 2 недели. Две недели подряд можно взять не больше двух раз, дальше — месяц.';
    $('howBuyFaq').textContent = 'Выбери тариф, впиши ID ПК (он есть в лаунчере в окне ключа) и оплати в банку Monobank, подойдёт любая карта. Код заказа в комментарии не меняй. Через 1–2 минуты ключ появится на сайте — вставь его в лаунчер, готово.';
    document.querySelectorAll('a[data-plan]').forEach((a) => a.addEventListener('click', (e) => {
      if (document.documentElement.dataset.cur === 'RUB') return;   // рубли — ссылка на FunPay (i18n.js), без банки
      e.preventDefault(); open(a.dataset.plan);
      form.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      $('payHw').focus({ preventScroll: true });
    }));
    // вернулся на сайт после оплаты — показываем его заказ
    const s = store.get();
    if (!s || !PLANS[s.plan] || Date.now() - s.at > 7 * 864e5) return;
    $('payHw').value = String(s.hwid || '');
    const my = run, o = await post('status', { code: s.code, hwid: s.hwid });
    if (o.ok && my === run) { open(s.plan); show(o, s.hwid); }
  }).catch(() => {});
})();
