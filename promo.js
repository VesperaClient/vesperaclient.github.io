// Промокод на пробный доступ (Claude): промокод + ID ПК → сервер выпускает обычный код VSP1 под этот ПК.
(() => {
  const form = document.getElementById('promo');
  if (!form) return;
  const API = 'https://vespera-friends.kirildota2luna.workers.dev/v1/promo';
  const $ = (id) => document.getElementById(id);
  const MSG = {
    not_found: 'Такого промокода нет.',
    used_up: 'Промокод уже использовали все, кому он был выдан.',
    already: 'Этот ПК уже получал пробный доступ.',
    ip_limit: 'С этой сети сегодня уже активировали промокод.',
    disabled: 'Промокоды сейчас не работают. Напиши в Discord.',
    bad_hwid: 'Проверь ID ПК: 16 символов, как в лаунчере.',
  };
  const say = (t, err) => { const m = $('promoMsg'); m.textContent = t; m.classList.toggle('err', !!err); };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = $('promoCode').value.trim(), hwid = $('promoHw').value.replace(/[^0-9a-f]/gi, '').toUpperCase();
    $('promoOut').hidden = true;
    if (!code) { say('Впиши промокод.', true); $('promoCode').focus(); return; }
    if (hwid.length !== 16) { say(MSG.bad_hwid, true); $('promoHw').focus(); return; }
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true; say('Проверяю…');
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, hwid }) });
      const j = await r.json().catch(() => ({}));
      if (j.ok && j.key) {
        $('promoKey').textContent = j.key; $('promoOut').hidden = false;
        say('Готово! Пробный доступ на сутки.');
      } else say(MSG[j.error] || (r.status === 429 ? 'Слишком часто, попробуй через минуту.' : 'Промокод не сработал.'), true);
    } catch { say('Нет связи с сервером — попробуй ещё раз.', true); }
    btn.disabled = false;
  });
  $('promoCopy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('promoKey').textContent); $('promoCopy').textContent = 'Скопировано'; }
    catch { const sel = getSelection(), rg = document.createRange(); rg.selectNodeContents($('promoKey')); sel.removeAllRanges(); sel.addRange(rg); }
    setTimeout(() => { $('promoCopy').textContent = 'Копировать'; }, 1500);
  });
})();
