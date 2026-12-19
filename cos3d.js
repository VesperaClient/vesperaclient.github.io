// 3D-превью косметики на сайте: свой простой скин (не Стив — файлы Mojang не берём) + модели из игры через look.js.
// Файлы look.js, vendor/skinview3d.bundle.js, data/cosmetics.*, data/capes/ копирует из лаунчера workflow «Сайт».
window.VxCos3D = (() => {
  let viewer = null, ready = null;

  function script(src) {
    return new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = no;
      document.head.append(s);
    });
  }

  // свой скин 64×64: тёмная толстовка с бирюзовой звездой Vespera, джинсы, кеды
  function skin() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    function fill(x0, y0, w, h, base, jitter = 10) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const k = (rnd() - 0.5) * jitter;
        x.fillStyle = `rgb(${base[0] + k},${base[1] + k},${base[2] + k})`;
        x.fillRect(x0 + i, y0 + j, 1, 1);
      }
    }
    const SKIN = [214, 166, 128], HAIR = [58, 40, 30], HOOD = [34, 38, 52], ACC = [94, 230, 207], JEANS = [52, 74, 118], SHOE = [236, 238, 244];
    fill(0, 0, 32, 16, SKIN, 8);                 // голова
    fill(8, 0, 8, 8, HAIR); fill(16, 0, 8, 8, HAIR);
    for (const [fx, w] of [[0, 8], [8, 8], [16, 8], [24, 8]]) fill(fx, 8, w, 2, HAIR);
    fill(0, 10, 3, 4, HAIR); fill(21, 10, 3, 4, HAIR); fill(24, 8, 8, 7, HAIR);
    x.fillStyle = '#fff'; x.fillRect(9, 12, 2, 1); x.fillRect(13, 12, 2, 1);           // глаза
    x.fillStyle = '#2f6f86'; x.fillRect(10, 12, 1, 1); x.fillRect(13, 12, 1, 1);
    x.fillStyle = '#8a4f3c'; x.fillRect(11, 14, 2, 1);                                  // рот
    fill(16, 16, 24, 16, HOOD);                  // корпус
    fill(40, 16, 16, 16, HOOD); fill(32, 48, 16, 16, HOOD);                             // рукава
    fill(40, 29, 16, 3, SKIN, 6); fill(32, 61, 16, 3, SKIN, 6);                         // кисти
    fill(44, 16, 4, 4, HOOD); fill(36, 48, 4, 4, HOOD);
    fill(0, 16, 16, 16, JEANS); fill(16, 48, 16, 16, JEANS);                            // ноги
    fill(0, 29, 16, 3, SHOE, 6); fill(16, 61, 16, 3, SHOE, 6);
    // звезда на груди
    x.fillStyle = `rgb(${ACC})`;
    [[23, 22], [24, 22], [22, 23], [23, 23], [24, 23], [25, 23], [23, 24], [24, 24], [23, 21], [24, 21], [23, 25], [24, 25], [21, 23], [26, 23]].forEach(([a, b]) => x.fillRect(a, b, 1, 1));
    fill(20, 30, 8, 2, ACC, 6);                   // пояс худи
    return c.toDataURL();
  }

  function mount(host) {
    if (ready) return ready;
    ready = (async () => {
      try { if (!document.createElement('canvas').getContext('webgl2')) return false; } catch { return false; }
      await script('vendor/skinview3d.bundle.js');
      await script('look.js');
      const canvas = document.createElement('canvas');
      canvas.className = 'cos3d';
      canvas.setAttribute('aria-label', 'Персонаж в косметике Vespera, можно покрутить мышью');
      host.append(canvas);
      const box = canvas.getBoundingClientRect();
      viewer = new window.skinview3d.SkinViewer({ canvas, width: box.width || 400, height: box.height || 430, skin: skin() });
      viewer.zoom = 0.7;  // с запасом: крылья и питомец шире персонажа
      viewer.autoRotate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      viewer.autoRotateSpeed = 0.5;
      viewer.controls.enableZoom = false;
      viewer.animation = new window.skinview3d.IdleAnimation();
      new ResizeObserver(() => {
        const r = canvas.getBoundingClientRect();
        if (r.width && r.height) viewer.setSize(r.width, r.height);
      }).observe(canvas);
      new IntersectionObserver(([e]) => { viewer.renderPaused = !e.isIntersecting; }).observe(canvas);
      window.VxLook.attach(viewer);
      return true;
    })().catch(e => { console.warn('cos3d', e); return false; });
    return ready;
  }

  return {
    mount,
    show(modules) { if (viewer && window.VxLook) window.VxLook.tryOn(modules, ''); }
  };
})();
