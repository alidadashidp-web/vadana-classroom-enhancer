(() => {
  if (globalThis.VadampStream) return;
  const stamp = row => JSON.stringify([row.own ? 'شما' : row.from,row.time,row.parts]);
  const smallWindow = rows => rows.slice(-80);

  function updates(before,after) {
    if (!before.length) return after;
    for (let count = Math.min(before.length,after.length); count > 0; count--) {
      if (before.slice(-count).every((key,index) => key === after[index])) return after.slice(count);
    }
    for (const key of before.slice(-8).reverse()) {
      const retained = after.lastIndexOf(key);
      if (retained >= 0) return after.slice(retained + 1);
    }
    return after.slice(-3);
  }

  function create(target) {
    let source = '';
    let previous = [];
    let pending = [];
    let timer;
    let enabled = false;
    let immersive = false;
    const removals = new Map();

    function move(change) {
      const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      const before = motion ? new Map([...target.children].map(node => [node,node.getBoundingClientRect().top])) : null;
      change();
      const cards = [...target.children];
      const available = Math.max(1,target.clientHeight);
      cards.forEach(node => {
        const distance = Math.max(0,available - node.offsetTop - node.offsetHeight / 2);
        const age = Math.min(1,distance / available);
        node.style.setProperty('--fade-opacity',String(1 - age * .28));
        node.style.setProperty('--fade-blur',age * .48 + 'px');
        if (!motion || !node.animate) return;
        const old = before.get(node);
        node.getAnimations().forEach(animation => animation.cancel());
        const delta = old === undefined ? 14 : old - node.getBoundingClientRect().top;
        if (!delta && old !== undefined) return;
        const opacity = getComputedStyle(node).opacity;
        node.animate([
          {transform:'translateY('+delta+'px)',opacity:old === undefined ? .14 : opacity},
          {transform:'translateY(0)',opacity}
        ],{duration:285,easing:'cubic-bezier(.2,.7,.25,1)'});
      });
    }

    function drop(node) {
      clearTimeout(removals.get(node));
      removals.delete(node);
      node.remove();
    }

    function tick() {
      timer = null;
      if (!enabled || !pending.length) return;
      const message = pending.shift();
      const card = document.createElement('article');
      card.className = 'stream-message';
      const name = message.own ? 'شما' : message.from;
      const content = document.createElement('div');
      content.className = 'stream-bubble';
      const author = document.createElement('bdi');
      author.textContent = name;
      const body = document.createElement('p');
      body.dir = 'auto';
      body.textContent = message.parts.map(([value]) => value).join('').trim();
      content.append(author,body);
      card.append(globalThis.VadampIcons.avatar(name),content);
      move(() => {
        target.append(card);
        if (target.children.length > 18) drop(target.firstElementChild);
      });
      removals.set(card,setTimeout(() => move(() => drop(card)),immersive ? 12500 : 42000));
      if (pending.length) timer = setTimeout(tick,290);
    }

    function reset() {
      clearTimeout(timer);
      timer = null;
      for (const token of removals.values()) clearTimeout(token);
      removals.clear();
      target.replaceChildren();
      pending = [];
      previous = [];
      source = '';
    }

    function update(rows,channel,show,cinema = false) {
      if (!show) {
        if (enabled) reset();
        enabled = false;
        target.hidden = true;
        return;
      }
      const changed = !enabled || channel !== source || immersive !== cinema;
      if (changed) reset();
      enabled = true;
      immersive = cinema;
      source = channel;
      target.hidden = false;
      const next = smallWindow(rows).filter(row => row.parts.some(([part]) => part.trim()));
      const keys = next.map(stamp);
      if (!changed && previous.length === keys.length && previous.every((key,index) => key === keys[index])) return;
      const overlap = changed || !previous.length ? Math.max(0,next.length - 7) :
        keys.length - updates(previous,keys).length;
      previous = keys;
      pending.push(...next.slice(overlap));
      if (pending.length > 20) pending = pending.slice(-20);
      if (!timer) tick();
    }

    return {update,destroy() { reset(); enabled = false; target.hidden = true; }};
  }
  globalThis.VadampStream = {create,stamp,updates};
})();
