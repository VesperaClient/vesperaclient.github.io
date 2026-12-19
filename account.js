// Личный кабинет: вход по почте и паролю. Сервер — friends-server/src/account.js, путь /api/acc/… (прокси site/functions).
// Сессия — HttpOnly-кука, в JS токенов нет. Вёрстка — Codex, логика — Claude.
(() => {
  const $ = s => document.querySelector(s);
  const signIn = $('#sign-in'), dialog = $('#login'), form = dialog.querySelector('form');
  const error = form.querySelector('.login-error'), submit = form.querySelector('[type=submit]');
  const account = $('#account'), landing = $('#landing'), title = document.title;
  const keyForm = $('#acc-key'), keyErr = keyForm.querySelector('.login-error'), copyBtn = $('#acc-copy');
  let profile = null, register = false;

  async function api(path, body) {
    const r = await fetch('/api/acc/' + path, { method: body ? 'POST' : 'GET', credentials: 'same-origin',
      headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    let j = {}; try { j = await r.json(); } catch {}
    if (!r.ok || !j.ok) { const e = Error(j.error || 'Сервер не отвечает. Попробуй позже.'); e.status = r.status; throw e; }
    return j;
  }

  const date = ms => new Date(ms).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  function fill(a) {
    const l = a.license;
    $('#nickname').textContent = a.nick || a.email.split('@')[0];
    $('#acc-mail').textContent = a.email;
    $('#membership').textContent = !l ? 'Ключ не привязан'
      : l.revoked ? 'Ключ отозван'
      : !l.active ? 'Закончилась ' + date(l.exp)
      : l.exp ? 'Активна до ' + date(l.exp) : 'Активна навсегда';
    $('#masked').textContent = l ? l.masked : '—';
    copyBtn.hidden = !l;
    keyForm.hidden = !!(l && l.active);
  }

  function route() {
    const show = location.hash === '#account' && !!profile;
    if (location.hash === '#account' && !profile) history.replaceState(null, '', location.pathname + location.search);
    if (show === !account.hidden) return;
    document.title = show ? 'Личный кабинет · Vespera Client' : title;
    account.hidden = !show; landing.hidden = show;
    document.body.classList.toggle('in-account', show);
    if (show) { account.querySelector('h1').focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: 'instant' }); }
    else signIn.focus({ preventScroll: true });
  }
  function setProfile(a, go) {
    profile = a;
    signIn.querySelector('span').textContent = a ? 'Кабинет' : 'Войти';
    if (a) { signIn.removeAttribute('aria-haspopup'); fill(a); } else signIn.setAttribute('aria-haspopup', 'dialog');
    if (go) location.hash = a ? 'account' : 'top';
    route();
  }

  function setMode(reg) {
    register = reg;
    $('#login-title').textContent = reg ? 'Регистрация' : 'Вход в Vespera';
    $('#login-copy').textContent = reg ? 'Пароль — от 8 символов. Почту не подтверждаем, письма не шлём.' : 'Войди по почте, чтобы видеть подписку и ключ.';
    submit.textContent = reg ? 'Создать аккаунт' : 'Войти';
    $('#acc-mode').textContent = reg ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Зарегистрироваться';
    $('#acc-pass').autocomplete = reg ? 'new-password' : 'current-password';
    form.querySelectorAll('.reg-only').forEach(el => el.hidden = !reg);
    form.querySelectorAll('.login-only').forEach(el => el.hidden = reg);
    error.textContent = '';
  }

  signIn.onclick = () => {
    if (profile) return setProfile(profile, true);
    setMode(false); dialog.showModal(); $('#acc-email').focus();
  };
  $('#acc-mode').onclick = () => { setMode(!register); $('#acc-email').focus(); };
  form.onsubmit = async e => {
    e.preventDefault();
    const email = $('#acc-email').value.trim(), password = $('#acc-pass').value, nick = $('#acc-nick').value.trim();
    if (!email.includes('@')) { error.textContent = 'Введи почту.'; return $('#acc-email').focus(); }
    if (password.length < 8) { error.textContent = 'Пароль — минимум 8 символов.'; return $('#acc-pass').focus(); }
    if (register && nick && !/^[A-Za-z0-9_]{3,16}$/.test(nick)) { error.textContent = 'Ник: 3–16 латинских букв, цифр или _.'; return $('#acc-nick').focus(); }
    submit.disabled = true; error.textContent = '';
    try {
      const j = await api(register ? 'register' : 'login', register ? { email, password, nick } : { email, password });
      dialog.close(); setProfile(j.account, true);
    } catch (err) { error.textContent = err.message; }
    finally { submit.disabled = false; }
  };
  form.querySelector('.close').onclick = () => dialog.close();
  dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  dialog.onclose = () => { form.reset(); error.textContent = ''; };

  keyForm.onsubmit = async e => {
    e.preventDefault();
    const btn = keyForm.querySelector('button'); btn.disabled = true; keyErr.textContent = '';
    try { const j = await api('license', { code: $('#acc-code').value.trim() }); profile = j.account; fill(j.account); keyForm.reset(); }
    catch (err) { keyErr.textContent = err.message; if (err.status === 401) setProfile(null, true); }
    finally { btn.disabled = false; }
  };
  copyBtn.onclick = async () => {
    try { const j = await api('license/key'); await navigator.clipboard.writeText(j.code); copyBtn.textContent = 'Скопировано';
      setTimeout(() => copyBtn.textContent = 'Копировать', 1500); }
    catch { copyBtn.textContent = 'Не вышло'; }
  };
  $('#sign-out').onclick = async () => {
    try { await api('logout', {}); } catch {}
    ['#nickname', '#acc-mail', '#membership', '#masked'].forEach(s => $(s).textContent = '');
    setProfile(null, true);
  };

  window.addEventListener('hashchange', route);
  // уже вошёл раньше — кука жива, восстанавливаем молча
  api('me').then(j => setProfile(j.account, false)).catch(() => route());
})();
