function setupEmotes(items, onSelect) {
  const picker = document.querySelector('.emote-picker');
  const button = picker.querySelector('button');
  const label = picker.querySelector('#emote-name');
  const popup = picker.querySelector('.emote-popup');
  const list = picker.querySelector('[role=listbox]');
  let active, selected;

  const options = items.map((item,i) => {
    const option = document.createElement('li');
    option.id = 'emotion-'+i;
    option.setAttribute('role','option');
    option.textContent = item.name;
    option.onclick = () => {
      choose(i);
      close(true);
    };
    list.append(option);
    return option;
  });

  function choose(i) {
    selected = i;
    options.forEach((option,index) => option.setAttribute('aria-selected',index === selected));
    label.textContent = items[i].name;
    onSelect(items[i]);
  }

  function highlight(i) {
    options[active]?.classList.remove('cursor');
    active = Math.max(0, Math.min(items.length-1,i));
    const item = options[active];
    item.classList.add('cursor');
    list.setAttribute('aria-activedescendant',item.id);
    // Только внутренняя прокрутка списка, положение страницы не меняется.
    const y = item.offsetTop;
    const bottom = y + item.offsetHeight;
    if (y < list.scrollTop) list.scrollTop = y;
    if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom-list.clientHeight;
  }

  function open() {
    const rect = button.getBoundingClientRect();
    const above = rect.top-84, below = innerHeight-rect.bottom-16;
    const up = below < 222 && above > below;
    popup.classList.toggle('up',up);
    picker.style.setProperty('--room', Math.min(222,Math.max(90,up ? above : below))+'px');
    popup.inert = false;
    button.setAttribute('aria-expanded','true');
    list.focus({preventScroll:true});
    highlight(selected);
    list.scrollTop = options[selected].offsetTop-(list.clientHeight-options[selected].offsetHeight)/2;
  }
  function close(restore) {
    if (popup.inert) return;
    button.setAttribute('aria-expanded','false');
    popup.inert = true;
    if (restore) button.focus({preventScroll:true});
  }

  button.onclick = () => popup.inert ? open() : close(true);
  button.onkeydown = e => {
    if (e.key==='ArrowDown' || e.key==='ArrowUp') {
      e.preventDefault();
      open();
    }
  };
  list.onkeydown = e => {
    switch (e.key) {
      case 'ArrowDown': highlight(active+1); break;
      case 'ArrowUp': highlight(active-1); break;
      case 'Home': highlight(0); break;
      case 'End': highlight(items.length-1); break;
      case 'Enter': case ' ': choose(active); close(true); break;
      case 'Escape': close(true); break;
      case 'Tab': close(true); return;
      default: return;
    }
    e.preventDefault();
  };
  document.addEventListener('pointerdown',event=>{
    if (!picker.contains(event.target)) close(false);
  });
  document.addEventListener('focusin',event=>{
    if (!picker.contains(event.target)) close(false);
  });
  choose(Math.max(0,items.findIndex(item=>item.name===label.textContent)));
  button.disabled = false;
}
