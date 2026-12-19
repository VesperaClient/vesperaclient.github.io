// Один прозрачный слой для неба и временных эффектов. Время идёт только на видимой вкладке.
(() => {
  'use strict';

  const canvas = document.querySelector('.sky');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const wrap = (n, m) => ((n % m) + m) % m;
  const pointer = { x: 0, y: 0, present: false };
  const stars = Array.from({ length: 148 }, (_, i) => ({
    x: Math.random(), y: Math.random(), phase: Math.random() * tau,
    depth: [.23, .49, .85][i % 3], warm: i % 4 === 1
  }));
  let width, height, small;
  let time = 0, last = 0, frame = 0, drawn = -1;
  let panX = 0, panY = 0, focus = 0;
  let rain = -Infinity, dance = -Infinity, lights = -Infinity;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    small = width < 600;
    const scale = Math.min(devicePixelRatio, small ? 1.5 : 2, Math.sqrt(2300000 / (width * height)));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawn = -1;
    if (reduced.matches) render();
  }

  // Несколько полупрозрачных складок на общем полотне, без фильтров и размытия.
  const pricing = document.querySelector('#pricing');
  let end = 1;
  function measure() { end = Math.max(1, pricing.getBoundingClientRect().top + scrollY); }
  // Вуаль плавная — считаем её в холсте в 4 раза меньше и раз в четверть секунды, на экран только растягиваем.
  // Раньше два градиента на весь экран каждый кадр давали 15 кадров/с в Firefox и встроенных браузерах.
  const veilCanvas = document.createElement('canvas');
  const veilCtx = veilCanvas.getContext('2d');
  let veilAt = -1, veilKey = '';
  function veil() {
    const mix = reduced.matches ? 0 : Math.min(1, scrollY / end);
    const vw = Math.max(1, Math.round(width / 4)), vh = Math.max(1, Math.round(height / 4));
    const key = vw + 'x' + vh + ':' + Math.round(mix * 40);
    if (time - veilAt > .25 || key !== veilKey || reduced.matches) {
      veilAt = time; veilKey = key;
      if (veilCanvas.width !== vw || veilCanvas.height !== vh) { veilCanvas.width = vw; veilCanvas.height = vh; }
      veilCtx.setTransform(vw / width, 0, 0, vh / height, 0, 0);
      veilCtx.clearRect(0, 0, width, height);
      paintVeil(veilCtx, mix);
    }
    ctx.drawImage(veilCanvas, 0, 0, width, height);
  }
  function paintVeil(ctx, mix) {
    const hue = 171 + 79 * mix;
    for (let i = 0; i < 2; i++) {
      ctx.save();
      const sway = Math.sin(time*.15+i*2);
      ctx.translate(width*(i ? .87 : .13),height*(.2+.1*sway));
      ctx.rotate((i ? -.22 : .22)+.08*sway);
      ctx.scale(width*.78, height*.29);
      const paint = ctx.createRadialGradient(0,0,0,0,0,1);
      paint.addColorStop(0,'hsla('+(hue+i*12)+',74%,59%,.115)');
      paint.addColorStop(.52,'hsla('+(hue+i*12)+',78%,58%,.047)');
      paint.addColorStop(1,'transparent');
      ctx.fillStyle=paint;
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
  }

  // Спрайт звезды: ядро радиусом 1/3.1 и ореол с прозрачностью .12, как раньше рисовали двумя кругами.
  function starSprite(color) {
    const c = document.createElement('canvas'), n = 32, g = c.getContext('2d');
    c.width = c.height = n;
    g.fillStyle = color;
    g.globalAlpha = .12; g.beginPath(); g.arc(n / 2, n / 2, n / 2, 0, tau); g.fill();
    g.globalAlpha = 1; g.beginPath(); g.arc(n / 2, n / 2, n / 2 / 3.1, 0, tau); g.fill();
    return c;
  }
  const spriteMint = starSprite('#99ffef'), spriteWarm = starSprite('#c3b8ff');

  function sky(count) {
    const track = pointer.present && !small && !reduced.matches;
    focus += (Number(track) - focus) * .16;
    panX += ((track ? pointer.x / width - .5 : 0) * 32 - panX) * .12;
    panY += ((track ? pointer.y / height - .5 : 0) * 22 - panY) * .12;
    const scroll = reduced.matches ? 0 : scrollY * .12;
    const near = [];
    for (let i = 0; i < count; i++) {
      const star = stars[i];
      const { depth, phase } = star;
      const t = time * (.36 + depth * .28) + phase;
      const x = wrap(star.x * width + Math.sin(t) * 14 + panX * depth + 12, width + 24) - 12;
      const fall = -time * 2 + Math.cos(t) * 10;
      const y = wrap(star.y * height + (fall + panY - scroll) * depth + 12, height + 24) - 12;
      const alpha = .31 + .17 * Math.sin(2 * t) + depth * .2;
      ctx.globalAlpha = alpha;
      {
        // готовая картинка звезды (ядро + ореол) — одна операция вместо двух кругов
        const radius = .37 + depth * 1.1, size = radius * 6.2;
        ctx.drawImage(star.warm ? spriteWarm : spriteMint, x - size / 2, y - size / 2, size, size);
      }
      if (focus > .01) {
        const dist = Math.hypot(x - pointer.x, y - pointer.y);
        if (dist < 225) near.push({ x, y, dist });
      }
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#b9fff4';
    near.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < Math.min(6, near.length); i++) {
      const a = near[i], b = near[i - 1];
      ctx.globalAlpha = focus * .48 * (1 - a.dist / 225);
      ctx.beginPath();
      ctx.moveTo(pointer.x, pointer.y);
      ctx.lineTo(a.x, a.y);
      if (b && Math.hypot(a.x - b.x, a.y - b.y) < 155) ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const cycle = Math.floor((time + 5) / 10);
    const progress = ((time + 5) % 10) / 1.2;
    if (progress >= 1 || reduced.matches) return;
    const x = width * (.73 + .16 * Math.sin(4 * cycle) - .32 * progress);
    const y = height * (.08 + .18 * progress);
    const length = Math.min(150, width * .18);
    const rise = length * (.18 * height) / (.32 * width);
    const tail = ctx.createLinearGradient(x, y, x + length, y - rise);
    tail.addColorStop(0, '#e6ffff');
    tail.addColorStop(1, 'transparent');
    ctx.globalAlpha = .8 * Math.sin(progress * Math.PI);
    ctx.strokeStyle = tail;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + length, y - rise);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function aurora(t) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.sin(Math.PI * t / 6);
    for (const layer of [0, 1]) {
      const glow = ctx.createLinearGradient(0, 0, 0, height * .7);
      glow.addColorStop(0, 'transparent');
      glow.addColorStop(.6, layer ? '#5b48bd59' : '#22cead55');
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      for (let x = 0; x < width; x += 3) {
        const u = x / width * 7 + t * .82 + layer * 2;
        const shift = .12 * Math.sin(u) + .036 * Math.cos(2.7 * u + t) - layer * .16;
        ctx.save();
        ctx.translate(x, height * shift);
        ctx.scale(1, .83 + .08 * Math.sin(4 * u) + .018 * Math.sin(x));
        ctx.fillRect(0, 0, 3, height * .7);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // Два собственных пиксельных силуэта для дождя.
  const icons = [
    ['..........1','.........11','........112','.......1122','......1122.','.....1122..','....1122...','.3.1122....','..3333.....','..43.3.....','.44...3....','3..........'],
    ['..33333333..','.3222222223.','333333333333','344444444443','333331133333','322231132223','324433334423','324444444423','333333333333']
  ];
  const colors = ['#7ee4d2', '#bbacf9', '#ffbf83', '#7bb9ff'];
  function shower(t, count) {
    for (let i = 0; i < count; i++) {
      const p = (t - i / count * 1.8) / (1.65 + .2 * (i % 4));
      if (p < 0 || p > 1) continue;
      const sprite = icons[i % 3 === 0 ? 1 : 0];
      const palette = ['', '#f8fbff', colors[i % 4], '#615888', '#24203f'];
      ctx.save();
      ctx.translate(width * ((i * .618 + .08) % 1) + Math.sin(i + p * 6) * 23, (height + 120) * p - 60);
      ctx.rotate((i % 3 ? 4 : .6) * (p - .5) * (i % 2 ? 1 : -1));
      const scale = (small ? 2 : 3) + i % 2;
      ctx.scale(scale, scale);
      sprite.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          if (row[x] === '.') continue;
          ctx.fillStyle = palette[row[x]];
          ctx.fillRect(x - 6, y - 5, 1.08, 1.08);
        }
      });
      ctx.restore();
    }
  }

  // Автономная страница без доступа к renderer. Поза как в emote_model.py
  // и renderer/emote-preview.js, ключи «Шаффла» из assets/vespera/emotes.json.
  const shuffle = { seconds: 2.8, frames: [
    [0,0,[0,0,0],[4,0,0],[-20,0,10],[-50,0,-10],[-30,0,18],[5,0,0],[90,90,10,30]],
    [0.25,0,[0,0,0],[9,0,0],[-35,0,10],[-35,0,-10],[-15,0,3],[-15,0,-3],[90,90,30,30]],
    [0.5,0,[0,0,0],[4,0,0],[-50,0,10],[-20,0,-10],[5,0,0],[-30,0,-18],[90,90,30,10]],
    [0.75,0,[0,0,0],[9,0,0],[-35,0,10],[-35,0,-10],[-15,0,3],[-15,0,-3],[90,90,30,30]],
    [1,0,[0,0,0],[4,0,0],[-20,0,10],[-50,0,-10],[-30,0,18],[5,0,0],[90,90,10,30]]
  ] };
  const HIP = 12;
  const zeroBends = [0, 0, 0, 0];

  function sample({ frames, ease }, t) {
    let i = 1;
    while (i < frames.length - 1 && frames[i][0] < t) i++;
    const a = frames[i - 1], b = frames[i];
    let k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
    if (ease !== 'linear') k = k * k * (3 - 2 * k);
    const mix = (x, y) => x + (y - x) * k;
    const vector = (x, y) => x.map((v, j) => mix(v, y[j]));
    return {
      jump: mix(a[1], b[1]),
      angles: a.slice(2, 8).map((v, j) => vector(v, b[2 + j])),
      bends: vector(a[8] || zeroBends, b[8] || zeroBends)
    };
  }

  // Rz · Ry · Rx, ось Y направлена вниз, лицо смотрит в сторону −Z.
  function rotation([pitch, yaw, roll]) {
    const rad = Math.PI / 180;
    const cp = Math.cos(pitch * rad), sp = Math.sin(pitch * rad);
    const cy = Math.cos(yaw * rad), sy = Math.sin(yaw * rad);
    const cr = Math.cos(roll * rad), sr = Math.sin(roll * rad);
    return ([x, y, z]) => {
      const y1 = y * cp - z * sp, z1 = y * sp + z * cp;
      const x2 = x * cy + z1 * sy, z2 = z1 * cy - x * sy;
      return [x2 * cr - y1 * sr, x2 * sr + y1 * cr, z2];
    };
  }

  function box([x, y, z], [w, h, d]) {
    return Array.from({ length: 8 }, (_, i) => [x + (i & 4 ? w : 0), y + (i & 2 ? h : 0), z + (i & 1 ? d : 0)]);
  }

  // Голова, корпус, правая/левая рука, правая/левая нога. Вершины до поворота общие для всех кадров.
  function part(origin, min, size, mid) {
    if (!mid) return { origin, upper: box(min, size) };
    const [w, h, d] = size;
    const split = mid - min[1];
    return { origin, mid, upper: box(min, [w, split, d]), lower: box([min[0], 0, min[2]], [w, h - split, d]) };
  }
  const parts = [
    part([0, 0, 0], [-4, -8, -4], [8, 8, 8]),
    part([0, 0, 0], [-4, 0, -2], [8, 12, 4]),
    part([-5, 2, 0], [-3, -2, -2], [4, 12, 4], 4),
    part([5, 2, 0], [-1, -2, -2], [4, 12, 4], 4),
    part([-1.9, 12, 0], [-2, 0, -2], [4, 12, 4], 6),
    part([1.9, 12, 0], [-2, 0, -2], [4, 12, 4], 6)
  ];

  function poseBoxes({ angles, bends, jump }) {
    const turns = angles.map(rotation);
    const boxes = [];
    let foot = -Infinity;
    parts.forEach(({ origin, upper, lower, mid }, i) => {
      let [ox, oy, oz] = origin;
      if (i < 4) {
        [ox, oy, oz] = turns[1]([ox, oy - HIP, oz]);
        oy += HIP;
      }
      const place = point => {
        const [x, y, z] = turns[i](point);
        // Обе половины обеих ног уже повёрнуты, повторять lowest_leg не нужно.
        if (i >= 4) foot = Math.max(foot, y);
        return [x + ox, y + oy, z + oz];
      };
      boxes.push(upper.map(place));
      if (!lower) return;
      const bend = rotation([i < 4 ? -bends[i - 2] : bends[i - 2], 0, 0]);
      boxes.push(lower.map(point => {
        const [x, y, z] = bend(point);
        return place([x, y + mid, z]);
      }));
    });
    const drop = HIP - foot + Math.min(0, jump);
    for (const vertices of boxes) for (const p of vertices) p[1] += drop;
    return boxes;
  }

  const view = rotation([6, 16, 0]);
  const faces = [[0, 4, 2], [5, 1, 7], [1, 0, 3], [4, 5, 6], [1, 5, 0], [2, 6, 3]];
  // Палитра и пиксельные детали нарисованы для этой фигурки.
  const tints = ['#232439','#232944','#334163','#2d3659','#334163','#2d3659',
    '#333c57','#22283e','#384160','#272c44'];
  const mint = '#5ee6cf', skin = '#ffca9e', shadow = '#d88971';
  function paintFace(ctx,rect, part, side) {
    rect(tints[part],-.04,-.04,8.08,8.08);
    if (part===0) {
      if (side===0) {
        rect(skin,0,2,8,6);
        rect('#29253b',0,1,3,2);
        rect('#29253b',0,3,1,2);
        rect('#34304c',3,1,2,3);
        rect('#34304c',5,1,3,2);
        rect('#34304c',7,3,1,1);
        rect('#4f577a',1,0,3,1);
        rect('#479fa1',5,1,2,1);
        rect(mint,5,2,1,1);
        for (const x of [1,5]) {
          rect('#fff4ea',x,4,2,2);
          rect('#231d38',x===1?2:5,4,1,2);
          rect('#257e80',x===1?2:5,5,1,1);
        }
        rect('#f5997e',0,6,2,1);
        rect('#f5997e',6,6,2,1);
        rect(shadow,3,6,2,.6);
      } else if (side===2 || side===3) {
        rect('#373650',1,1,5,2);
        rect('#4c5172',2,0,3,1);
        rect('#4e6983',3,0,1,4);
        rect('#171c31',2,3,4,4);
        rect(mint,3,4,2,2);
        rect(shadow,side===2?7:0,5,1,3);
      } else if (side===4) {
        rect('#383d5e',1,1,6,3);
        rect('#4d5374',2,4,3,2);
      }
    } else if (part===1) {
      rect('#121932',0,7,8,1);
      rect('#394667',0,0,8,1);
      if (side===0 || side===1) {
        // Звезда и буква V на груди и спине, сетка 16×16.
        rect('#161e34',2,0,4,1.5);
        ctx.fillStyle = '#ddfffa';
        ctx.beginPath();
        ctx.moveTo(4,.45);
        for (const [x,y] of [[4.48,1.48],[5.9,1.8],[4.48,2.14],[4,3.2],
          [3.52,2.14],[2.1,1.8],[3.52,1.48]]) ctx.lineTo(x,y);
        ctx.fill();
        for (let i=0;i<5;i++) {
          rect(mint,1+i*.5,3+i*.5,1.5,.8);
          rect(mint,5.5-i*.5,3+i*.5,1.5,.8);
        }
        rect('#475071',1,6.4,6,.4);
      }
    } else if (part===2 || part===4) {
      rect('#43517a',0,0,8,2);
      rect(mint,0,2,8,1);
      rect('#232b49',0,6,8,2);
    } else if (part===3 || part===5) {
      rect('#1b243e',0,2,8,2);
      rect(mint,0,4,8,1);
      rect(skin,0,5,8,3);
      rect(shadow,0,5,8,.65);
    } else if (part===6 || part===8) {
      rect('#161e32',part===6?7:0,0,1,8);
      rect('#485575',1,3,6,2);
      rect('#22283f',1,5,6,1);
    } else {
      rect('#121931',0,4,8,4);
      rect(mint,1,4,6,1);
      rect('#e2eaff',0,7,8,1);
      if (side===0) rect('#95a7c7',1,6,6,1);
    }
    if (side) rect(side===4?'#ffffff1c':'#0c123c45',0,0,8,8);
  }
  const duration = shuffle.seconds * 2;
  function dancer(t, target, motion=shuffle) {
    const ctx = target || canvas.getContext('2d');
    // На телефоне танцуем в просвете между шапкой и плашкой Fabric.
    const scale = target ? 6.2 : small ? 2.1 : 4.3;
    const entrance = target ? 1 : Math.min(1, t / .64, (duration - t) / .64);
    const distance = 1 - (1 - entrance) ** 3;
    const x = target ? 160 : width + (14 - distance * 34) * scale;
    const y = target ? 260 : small ? 154 : height - scale * 7;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#07081688';
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 2, 0, 0, tau);
    ctx.fill();
    ctx.translate(0, -24 - Math.sin(Math.PI * entrance) * 4);
    const polygons = [];
    const boxes = poseBoxes(sample(motion, t / motion.seconds % 1));
    boxes.forEach((box, part) => {
      const points = box.map(view);
      faces.forEach(([i, j, k], side) => {
        const [x, y, z] = points[i];
        const u = points[j], v = points[k];
        const a = u[0] - x, b = u[1] - y, c = v[0] - x, d = v[1] - y;
        if (a * d <= b * c) return;
        polygons.push({ part, side, depth: (u[2] + v[2]) / 2, a, b, c, d, x, y });
      });
    });
    for (const p of polygons.sort((a, b) => b.depth - a.depth)) {
      const { part, side, a, b, c, d, x, y } = p;
      ctx.save();
      ctx.transform(a, b, c, d, x, y);
      // Локальная сетка 8×8 на грани. Детали движутся вместе с кубами.
      ctx.scale(.125, .125);
      const rect = (color, ...args) => { ctx.fillStyle = color; ctx.fillRect(...args); };
      paintFace(ctx,rect,part,side);
      ctx.restore();
    }
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    const raining = time - rain < 4.1;
    const dancing = time - dance < duration;
    const drops = raining ? (small ? 10 : 20) : 0;
    canvas.classList.toggle('foreground', raining || dancing);
    if (time - lights < 6) aurora(time - lights);
    if (!raining && !dancing) veil();
    sky((small ? 74 : 148) - drops);
    if (raining) shower(time - rain, drops);
    if (dancing) dancer(time - dance);
  }

  // Единые часы. Видимость фонового холста и локальных превью независима.
  const scenes = new Map();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const scene = scenes.get(entry.target);
      scene.visible = entry.isIntersecting;
      if (scene.visible && reduced.matches) scene.draw(time);
    }
    sync();
  });
  function scene(target, draw) {
    scenes.set(target, { draw, visible: false });
    observer.observe(target);
  }
  function tick(now) {
    time += Math.min(now - last, 64) / 1000;
    last = now;
    for (const s of scenes.values()) if (s.visible) s.draw(time);
    frame = requestAnimationFrame(tick);
  }

  const logo = document.querySelector('.nav-brand');
  const accent = document.querySelector('h1 .accent');
  let taps = 0, tapTimer, winkTimer, sequence = '';
  function resetTaps() {
    taps = 0;
    logo.style.removeProperty('--steps');
  }
  logo.addEventListener('click', () => {
    if (reduced.matches) return;
    clearTimeout(tapTimer);
    if (++taps === 5) {
      dance = time;
      resetTaps();
    } else {
      logo.style.setProperty('--steps', taps * 8 + 'px');
      tapTimer = setTimeout(resetTaps, 2200);
    }
  });

  function wink() {
    if (!reduced.matches) accent.classList.add('wink');
  }
  accent.addEventListener('pointerenter', () => { winkTimer = setTimeout(wink, 850); });
  accent.addEventListener('pointerleave', () => clearTimeout(winkTimer));
  accent.addEventListener('click', wink);
  accent.addEventListener('animationend', () => accent.classList.remove('wink'));
  document.querySelector('.hero .badge').addEventListener('click', () => {
    if (!reduced.matches) lights = time;
  });

  const konami = '↑↑↓↓←→←→ba';
  const arrows = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
  document.addEventListener('keydown', event => {
    if (reduced.matches || event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
        event.target.isContentEditable || event.target.closest?.('input, textarea, select, dialog')) return;
    // Учитываем физические клавиши и при кириллической раскладке.
    const key = arrows[event.key] || (event.code.startsWith('Key') ? event.code.slice(3) : event.key).toLowerCase();
    sequence = key.length === 1 && '↑↓←→bavespr'.includes(key) ? (sequence + key).slice(-konami.length) : '';
    if (sequence.endsWith('vespera')) lights = time;
    if (sequence === konami) rain = time;
  });
  document.addEventListener('pointermove', event => {
    if (small || reduced.matches || event.pointerType === 'touch') return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.present = true;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer.present = false; });

  function sync() {
    cancelAnimationFrame(frame);

    if (reduced.matches || document.hidden) {
      canvas.classList.remove('foreground');
      sequence = '';
      resetTaps();
      clearTimeout(winkTimer);
      accent.classList.remove('wink');
      panX = panY = focus = 0;
      pointer.present = false;
      rain = dance = lights = -Infinity;
    }
    if (document.hidden) return;
    last = performance.now();
    if (reduced.matches) {
      for (const s of scenes.values()) if (s.visible) s.draw(time);
    } else if ([...scenes.values()].some(s => s.visible)) frame = requestAnimationFrame(tick);
  }
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  const stage = document.querySelector('#dance');
  const paint = stage.getContext('2d');
  const dpr = Math.min(2,devicePixelRatio);
  stage.width = 320*dpr;
  stage.height = 280*dpr;
  paint.scale(dpr,dpr);
  let motion = shuffle, start = 0, painted = -1;
  function preview(t) {
    if (!reduced.matches && t-painted<.032) return;
    painted = t;
    paint.clearRect(0,0,320,280);
    dancer(reduced.matches ? motion.seconds*.43 : t-start,paint,motion);
  }
  scene(stage,preview);
  fetch('data/emotions.json').then(r=>r.json()).then(list=>{
    setupEmotes(list,item=>{
      motion = item;
      start = time;
      if (reduced.matches && scenes.get(stage).visible) preview(time);
    });
  }).catch(()=>{ document.querySelector('#emote-name').textContent='Шаффл'; });
  function startSky() {
    scene(canvas, () => {
      if (!reduced.matches && time - drawn < (small ? .048 : .032)) return;
      drawn = time;
      render();
    });
  }
  if (document.readyState === 'complete') startSky();
  else addEventListener('load', startSky, {once:true});
  new ResizeObserver(measure).observe(document.body);
  resize();
  measure();
  sync();
})();
