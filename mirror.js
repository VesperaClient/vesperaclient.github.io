// зеркало: прямая ссылка на установщик и без входа в аккаунт
(function () {
  var si = document.getElementById('sign-in'); if (si) si.style.display = 'none';
  fetch('https://api.github.com/repos/soglasenka99/Launcher/releases/latest').then(function (r) { return r.json(); }).then(function (j) {
    var a = (j.assets || []).filter(function (x) { return /Setup.*\.exe$/i.test(x.name); })[0];
    if (!a) return;
    document.querySelectorAll('[data-vx-dl]').forEach(function (el) { el.href = a.browser_download_url; });
  }).catch(function () {});
})();
