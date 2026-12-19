// В экспорт попадают и пустые категории. Названия в каталоге сохраняем как ключи записей.
const catalog = fetch('data/modules.json').then(response => {
  if (!response.ok) throw Error('catalog');
  return response.json();
}).then(({categories, modules}) => {
  const items = modules.map(m => {
    if (m.name === 'FPS Boost') return {...m, title:'Оптимизация', desc:'Три режима оптимизации игры'};
    return {...m, title:m.name, desc:m.desc.replace(' и FPS','')};
  });
  document.querySelector('#total').textContent = items.length;
  return categories.map(cat => ({...cat, items:items.filter(m => m.cat === cat.id)})).filter(cat => cat.items.length);
}).catch(() => null);

catalog.then(groups => {
  const host = document.querySelector('.atlas');
  const map = host.querySelector('.chart');
  const tree = host.querySelector('.branch');
  const axes = host.querySelector('.axes');
  const tip = host.querySelector('.star-tip');
  const chips = host.querySelector('.chips');
  const help = host.querySelector('.guide');
  const guide = help.textContent;
  const mobile = matchMedia('(max-width: 720px)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  if (!groups) {
    help.textContent = 'Не удалось загрузить модули. Обнови страницу.';
    return;
  }
  const points = [[10,37],[26,68],[43,25],[61,56],[77,24],[89,65]];
  let selected = -1, closing = false, width, height;
  const stars = [], tabs = [];
  function make(parent, tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  }
  function position(el, [x,y]) {
    el.style.left = x+'px';
    el.style.top = y+'px';
  }
  function edge(parent, a, b) {
    const line = make(parent,'i','edge');
    const dx = b[0]-a[0], dy = b[1]-a[1];
    position(line,a);
    line.style.width = Math.hypot(dx,dy)+'px';
    line.style.transform = 'rotate('+Math.atan2(dy,dx)+'rad)';
    return make(line,'i','beam');
  }
  const center = () => [width/2,height/2];
  function locate(i) {
    if (mobile.matches) return [width*(i%2 ? .74 : .26),height*(.13+Math.floor(i/2)*.32)];
    return [points[i][0]*width/100, points[i][1]*height/100];
  }
  // Разреженная решётка с детерминированным смещением. Места под центр и подписи свободны.
  function layout(count) {
    const [cx,cy] = center();
    const choices = [];
    let seed = selected + 57;
    const rand = () => (seed = seed*16807%2147483647)/2147483647;
    for (let step = mobile.matches ? 57 : 86; ; step-=3) {
      choices.length = 0;
      const cols = Math.max(1,Math.floor((width-16)/step));
      const rows = Math.max(1,Math.floor((height-18)/step));
      for (let y=0; y<rows; y++) for (let x=0; x<cols; x++) {
        const jitter=step<46 ? .19 : .32;
        const p = [8+(x+.5+jitter*(rand()-.5))*(width-16)/cols,
                   9+(y+.5+jitter*(rand()-.5))*(height-18)/rows];
        if (Math.abs(p[0]-cx)<76 && Math.abs(p[1]-cy)<51) continue;
        if (!mobile.matches && points.some((_,i) => {
          const [sx,sy]=locate(i);
          return i!==selected && Math.abs(p[0]-sx)<85 && p[1]>sy-34 && p[1]<sy+74;
        })) continue;
        choices.push(p);
      }
      if (choices.length>=count || step<30) break;
    }
    // Сначала случайно прореживаем точки, затем растим дерево от корня наружу.
    for (let i=choices.length-1;i>0;i--) {
      const j=Math.floor(rand()*(i+1));
      [choices[i],choices[j]]=[choices[j],choices[i]];
    }
    const dist = (a,b) => (b[0]-a[0])**2+(b[1]-a[1])**2;
    return choices.slice(0,count).sort((a,b)=>dist(a,center())-dist(b,center()));
  }
  function describe(node, item, point) {
    tip.querySelector('b').textContent=item.title;
    tip.querySelector('span').textContent=item.desc;
    tip.hidden=false;
    const x=Math.min(width-tip.offsetWidth-6,Math.max(6,point[0]-tip.offsetWidth/2));
    const above=point[1]-tip.offsetHeight-21;
    const below=point[1]+21;
    const fitsBelow=below+tip.offsetHeight<height;
    const y=above>=0 && (point[1]<=height/2 || !fitsBelow) ? above : below;
    position(tip,[x,y]);
    tree.querySelector('.lit')?.classList.remove('lit');
    node.classList.add('lit');
  }
  function hide() {
    tip.hidden=true;
    tree.querySelector('.lit')?.classList.remove('lit');
  }
  function grow(animate) {
    tree.replaceChildren();
    hide();
    if (selected===-1 || !width) return;
    const items=groups[selected].items;
    const placed=[center()];
    layout(items.length).forEach((point,i)=>{
      const item=items[i];
      const d = p=>Math.hypot(p[0]-point[0],p[1]-point[1]);
      const parent=placed.reduce((a,b)=>d(a)<d(b)?a:b);
      const beam=edge(tree,parent,point);
      const star=make(tree,'button','spark');
      position(star,point);
      star.setAttribute('aria-label',item.title+'. '+item.desc);
      star.onfocus=star.onclick=()=>describe(star,item,point);
      star.onpointerenter=e=>{if(e.pointerType!=='touch') describe(star,item,point)};
      star.onpointerleave=e=>{if(e.pointerType!=='touch' && !star.matches(':focus-visible')) hide()};
      star.onblur=hide;
      if (animate && !still.matches) {
        const delay=330+i*16;
        beam.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{delay,duration:300,fill:'backwards',easing:'cubic-bezier(.2,.8,.2,1)'});
        star.animate([{opacity:0,transform:'scale(.25)'},{opacity:1,transform:'scale(1)'}],{delay:delay+110,duration:320,fill:'backwards',easing:'cubic-bezier(.2,.8,.2,1)'});
      }
      placed.push(point);
    });
  }
  function draw(animate=true) {
    axes.replaceChildren();
    host.classList.toggle('opened',selected!==-1);
    stars.forEach((star,i)=>{
      const origin=locate(i);
      star.tabIndex=mobile.matches && selected!==i ? -1 : 0;
      if (i) edge(axes,locate(i-1),origin).style.animationDelay=(-i*.6)+'s';
      position(star,origin);
      const current=selected===i;
      const [x,y]=center();
      star.style.transform=current ? 'translate('+(x-origin[0])+'px,'+(y-origin[1])+'px)' : '';
      star.classList.toggle('central',current);
      star.setAttribute('aria-expanded',current);
      tabs[i].setAttribute('aria-pressed',current);
    });
    help.textContent=selected<0?guide:'Выбери звезду модуля. Чтобы вернуться, нажми на центр или Esc.';
    grow(animate);
  }
  async function toggle(i) {
    if (closing) return;
    hide();
    const old=selected;
    if(old!==-1 && !still.matches) {
      closing=true;
      const nodes=[...tree.children].reverse();
      await Promise.allSettled(nodes.map((el,k)=>{
        const part=el.firstChild || el;
        const opacity=getComputedStyle(part).opacity;
        const transform=getComputedStyle(part).transform;
        part.getAnimations().forEach(a=>a.cancel());
        return part.animate({opacity:[opacity,0],transform:[transform,'scale(0)']},
          {delay:Math.floor(k/2)*7,duration:170,fill:'forwards',easing:'cubic-bezier(.2,.8,.2,1)'}).finished;
      }));
      closing=false;
    }
    selected=i===old ? -1 : i;
    draw();
    if (selected===-1) (mobile.matches?tabs:stars)[old].focus({preventScroll:true});
    else if (!mobile.matches) stars[i].focus({preventScroll:true});
  }
  groups.forEach((cat,i)=>{
    const star=make(map,'button','sun');
    star.style.setProperty('--phase',-i*1.37+'s');
    make(star,'i','rays');
    make(star,'b','',cat.name);
    make(star,'small','',cat.items.length);
    const tab=make(chips,'button','',cat.name);
    star.onclick=tab.onclick=()=>toggle(i);
    stars.push(star);
    tabs.push(tab);
    const list=make(host.querySelector('.sr'),'ul','');
    list.setAttribute('aria-label',cat.name);
    for(const item of cat.items) make(list,'li','',item.title+'. '+item.desc);
  });
  map.append(tree,tip);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && selected!==-1 && !document.querySelector('dialog[open]')) toggle(selected);
  });
  function resize() {
    if (!map.clientWidth || !map.clientHeight) return;
    if (width===map.clientWidth && height===map.clientHeight) return;
    width=map.clientWidth; height=map.clientHeight;
    draw(false);
  }
  still.addEventListener('change',()=>{
    if (still.matches) tree.getAnimations({subtree:true}).forEach(a=>a.finish());
  });
  new ResizeObserver(resize).observe(map);
  resize();
  new IntersectionObserver(([e])=>host.classList.toggle('in-view',e.isIntersecting)).observe(host);
});
