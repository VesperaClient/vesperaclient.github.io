// Записи привязаны к исходному имени модуля, например clips: [{name:"Wings", src:"wings.webm", poster:"wings.webp"}].
catalog.then(all => {
  // пока на сайте открыта только «Косметика» — остальные разделы добавим позже
  const groups=all && all.filter(g=>g.id==='COSMETICS').map(g=>({...g,items:g.items.filter(i=>i.name!=='Weapon Skins')}));
  const menu=document.querySelector('.groups');
  const rows=document.querySelector('.switches');
  const stage=document.querySelector('.preview');
  const title=stage.querySelector('h3');
  const desc=stage.querySelector('p');
  const label=stage.querySelector('small');
  if (!groups) {
    desc.textContent='Не удалось загрузить меню. Обнови страницу.';
    return;
  }

  const still=matchMedia('(prefers-reduced-motion: reduce)');
  stage.querySelector('img').addEventListener('error',event=>{
    const image=event.currentTarget;
    if (image.getAttribute('src')!=='img/night.webp') image.src='img/night.webp';
  });
  // Каталог созвездия отдаёт только имена. Для превью читаем описания из уже загруженного JSON.
  const descriptions=new Map();
  fetch('data/modules.json',{cache:'force-cache'}).then(r=>r.json()).then(({modules})=>{
    for (const {name,desc} of modules) {
      descriptions.set(name,name==='FPS Boost' ? 'Три режима оптимизации игры' : desc.replace(' и FPS',''));
    }
    if (current) desc.textContent=descriptions.get(current.name) || '';
  }).catch(()=>{ /* Тумблеры работают и без подписей. */ });
  const choices=new Map();
  const clips=new Map();
  let visible=false, current, active, loading, live3d=false;
  // варианты для 3D-превью: поле настройки мода, номера и названия (названия моделей — из data/cosmetics.json)
  const VAR={
    Wings:{field:'wingkind',from:'wings',pick:5},
    Hats:{field:'style',from:'hats',pick:18},
    Backpack:{field:'style',from:'backpacks',pick:4},
    'Back Items':{field:'style',from:'back',pick:0},
    Sneakers:{field:'style',from:'shoesR',pick:2},
    Pet:{field:'pet',from:'pets',pick:12,skip:[6,7]},
    Capes:{field:'cape',list:[[1,'Vespera'],[0,'Аврора'],[2,'Сакура'],[3,'Галактика'],[5,'Хамелеон']],pick:0},
    Halo:{field:'kind3d',list:[[0,'Кольцо'],[1,'Корона'],[2,'Звёздный'],[3,'Северное сияние']],pick:0},
    Accessories:{list:[
      [{glasses:1,neck:1,watch:1},'Очки, цепь, часы'],[{phones:1,neck:2,bracelet:1},'Наушники, шарф'],
      [{glasses:2,neck:5,earrings:2},'Неон-визор, кулон'],[{mask:2,bag:2,watch:3},'Маска ниндзя, сумка']],pick:0}
  };
  const variantBox=document.createElement('div');
  variantBox.className='variant';
  variantBox.innerHTML='<button type="button" aria-label="Предыдущий вариант">‹</button><span></span><button type="button" aria-label="Следующий вариант">›</button>';
  variantBox.hidden=true;
  title.after(variantBox);
  function variants(name) {
    const v=VAR[name]; if (!v) return [];
    if (v.list) return v.list;
    const sec=window.__cosData && window.__cosData[v.from];
    return sec ? sec.names.map((n,i)=>[i,n]).filter(([i])=>!(v.skip||[]).includes(i) && sec.items[i] && sec.items[i][1]) : [];
  }
  function modulesFor() {
    const out={};
    for (const [name,state] of choices) {
      if (!(state.enabled || current && name===current.name) || !VAR[name]) continue;
      const list=variants(name), pick=list[state.variant ?? 0];
      const o={enabled:true};
      if (pick) { if (typeof pick[0]==='object') Object.assign(o,pick[0]); else o[VAR[name].field]=pick[0]; }
      if (name==='Wings' && state.color) { o.color='#FF'+state.color.slice(1).toUpperCase(); o.recolor=0; }
      if (name==='Halo' && state.color) o.color='#FF'+state.color.slice(1).toUpperCase();
      out[name]=o;
    }
    return out;
  }
  function showVariant() {
    const list=current ? variants(current.name) : [];
    variantBox.hidden=!live3d || list.length<2;
    if (variantBox.hidden) return;
    const state=choices.get(current.name);
    variantBox.querySelector('span').textContent=list[state.variant ?? 0][1];
  }
  variantBox.addEventListener('click',e=>{
    const b=e.target.closest('button'); if (!b || !current) return;
    const list=variants(current.name), state=choices.get(current.name);
    if (state.variant===undefined) state.variant=0;
    state.variant=(state.variant+(b===variantBox.firstChild?-1:1)+list.length)%list.length;
    select(current);
  });
  // 3D грузим, когда витрина рядом с экраном
  new IntersectionObserver(([e],o)=>{
    if (!e.isIntersecting || !window.VxCos3D) return;
    o.disconnect();
    Promise.all([window.VxCos3D.mount(stage),fetch('data/cosmetics.json').then(r=>r.json()).catch(()=>null)]).then(([ok,data])=>{
      if (!ok) return;
      window.__cosData=data; live3d=true; stage.classList.add('live3d');
      for (const [name,state] of choices) {
        const list=variants(name), want=VAR[name]?.pick ?? 0;
        if (state.variant===undefined) state.variant=Math.max(0,list.findIndex(([i])=>i===want));
      }
      if (current) select(current);
    });
  },{rootMargin:'400px'}).observe(stage);
  const canPlay=()=>visible && !document.hidden && !still.matches;
  function retire(video) {
    if (!video) return;
    video.pause();
    video.classList.remove('playing');
    setTimeout(()=>{
      video.remove();
      video.removeAttribute('src');
      video.load();
    },still.matches ? 0 : 260);
  }
  // Пока новый кадр декодируется, предыдущий остаётся внизу.
  function sync() {
    if (!current) return;
    if (live3d) { retire(active); active=null; label.textContent='Модели из игры · покрути мышью'; return; }
    const enabled=choices.get(current.name).enabled;
    const clip=enabled && clips.get(current.name);
    const src=clip?.src;
    const image=stage.querySelector('img');
    if (visible) {
      const fallback=clip?.poster || 'img/night.webp';
      if (image.getAttribute('src')!==fallback) image.src=fallback;
    }
    if (loading && (loading.dataset.clip!==src || !canPlay())) {
      retire(loading);
      loading=null;
    }
    if (!src || still.matches) {
      retire(active);
      active=null;
      label.textContent=src || clip?.poster ? 'Кадр из игры' : choices.get(current.name).enabled ? 'Кадр из игры · запись готовится' : 'Кадр из игры';
      return;
    }
    if (!canPlay()) { active?.pause(); return; }
    if (active?.dataset.clip===src) {
      label.textContent='Запись из игры';
      active.play().catch(()=>{});
      return;
    }
    if (loading) return;
    label.textContent='Загружаем запись…';
    const next=document.createElement('video');
    next.loop=next.muted=next.playsInline=true;
    next.setAttribute('aria-hidden','true');
    next.dataset.clip=src;
    loading=next;
    stage.append(next);
    next.src=src;
    next.play().then(()=>{
      if (loading!==next) return;
      retire(active);
      active=next;
      loading=null;
      next.classList.add('playing');
      label.textContent='Запись из игры';
    }).catch(()=>{
      if (loading!==next) return;
      retire(loading);
      retire(active);
      active=loading=null;
      label.textContent='Кадр из игры · запись недоступна';
    });
  }
  function select(item) {
    current=item;
    const state=choices.get(item.name);
    title.textContent=item.title;
    desc.textContent=descriptions.get(item.name) || '';
    const poster=stage.querySelector('img');
    // Настройки макета меняют только статичный фон, сами записи остаются оригинальными.
    poster.style.filter=!state.enabled ? '' : state.level ? 'brightness('+(.5+state.level/75)+')' : '';
    title.style.borderLeft=state.enabled && state.color ? '4px solid '+state.color : '';
    title.style.paddingLeft=title.style.borderLeft ? '10px' : '';
    if (live3d) window.VxCos3D.show(modulesFor());
    showVariant();
    sync();
  }
  function moduleRow(item) {
    const el=document.createElement('div');
    const button=document.createElement('button');
    button.textContent=item.title;
    button.setAttribute('role','switch');
    el.append(button);
    if (!choices.has(item.name)) {
      const state={enabled:false};
      if (['Halo','Glint','Hit Color','Crosshair','Light Tint','Theme'].includes(item.name)) state.color='#5ee6cf';
      if (['Bloom & Glow','Dynamic Light','Fullbright','Sky FX','Atmosphere'].includes(item.name)) state.level=65;
      choices.set(item.name,state);
    }
    const state=choices.get(item.name);
    function update() {
      button.setAttribute('aria-checked',state.enabled);
      el.querySelector('label')?.remove();
      if (!state.enabled || !(state.color || state.level)) return;
      const control=document.createElement('label');
      control.textContent=state.color ? 'Акцент' : 'Яркость';
      const input=document.createElement('input');
      input.type=state.color ? 'color' : 'range';
      input.min=1;
      input.value=state.color || state.level;
      input.oninput=()=>{
        if (state.color) state.color=input.value;
        else state.level=input.valueAsNumber;
        select(item);
      };
      control.append(input);
      el.append(control);
    }
    button.onclick=()=>{
      state.enabled=!state.enabled;
      update();
      select(item);
    };
    update();
    return el;
  }
  const icons=['wing'];
  const first=['Wings'];
  groups.forEach((group,i)=>{
    const tab=document.createElement('button');
    tab.innerHTML='<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#'+icons[i]+'"/></svg>';
    tab.append(group.name);
    tab.setAttribute('aria-pressed','false');
    tab.onclick=()=>{
      for (const peer of menu.children) peer.setAttribute('aria-pressed',peer===tab);
      const items=[...group.items].sort((a,b)=>Number(b.name===first[i])-Number(a.name===first[i]));
      rows.replaceChildren(...items.map(moduleRow));
      rows.scrollTop=0;
      select(items.find(item=>choices.get(item.name).enabled) || items[0]);
    };
    menu.append(tab);
  });
  const soon=document.createElement('p');
  soon.className='soon';
  soon.textContent='Остальные разделы меню скоро появятся здесь';
  menu.append(soon);
  menu.firstChild.click();
  document.addEventListener('visibilitychange',sync);
  still.addEventListener('change',sync);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    sync();
  }).observe(stage);
  function localAsset(path) {
    if (typeof path!=='string' || !path) return;
    const url=new URL(path.replace(/^media\/fx\//,''),new URL('media/fx/',location.href));
    if (url.origin===location.origin && url.pathname.startsWith('/media/fx/')) return url.href;
  }
  fetch('media/fx/list.json').then(r=>r.json()).then(({clips:list})=>{
    for (const [key,value] of Object.entries(list)) {
      if (!value) continue;
      const name=value.name || value.module || key;
      const src=typeof value==='string' ? value : value.src || value.file;
      const path=localAsset(src);
      const poster=localAsset(value.poster);
      if (path || poster) clips.set(name,{src:path,poster}); // без ролика — просто кадр из игры
    }
    sync();
  }).catch(()=>{ /* При отсутствии списка остаётся статичный кадр. */ });
});
