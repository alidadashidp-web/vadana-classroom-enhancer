(() => {
  if (globalThis.__vadampLayout) return globalThis.__vadampLayout.probe();
  const locale = globalThis.VadampLocale;
  const labels = {
    stage:'ارائه', chat:'گفت‌وگو', people:'اعضا', speaker:'بلندگو', mic:'میکروفون',
    camera:'دوربین', hand:'وضعیت و دست', share:'اشتراک صفحه'
  };
  const roles = ['stage','chat','people'];
  const actions = ['speaker','mic','camera','hand','share'];
  const patterns = {
    stage:/^(?:share(?: pod| screen)?|screen share|presentation|ارائه)(?:$|[ .:–-])|\.(?:pdf|pptx?|docx?|png|jpe?g|mp4)(?:$|\s)|^(?:a |an?\s*)?(?:pdf|screen|document|presentation) is being shared/i,
    chat:/^(?:chat(?: pod| typing area)?|گفت.?وگو|چت)(?:$|[ .:–-])/i,
    people:/^(?:attendees?(?: pod)?|participants?|اعضا|شرکت.کنندگان)(?:$|[ .:–-])/i,
    speaker:/^(?:speaker volume|speakers?(?: audio)?\b|بلندگو|قطع صدای بلندگو)/i,
    mic:/^(?:microphone|mute (?:my |your )?microphone|unmute (?:my |your )?microphone|میکروفون|قطع میکروفون)/i,
    camera:/^(?:camera|webcam|start (?:my |your )?(?:camera|video)|stop (?:my |your )?(?:camera|video)|دوربین)/i,
    hand:/^(?:raise (?:my |your )?hand|lower (?:my |your )?hand|بالا بردن دست|پایین آوردن دست)/i,
    share:/^(?:share (?:my |your )?(?:screen|content)|stop sharing (?:my |your )?screen|اشتراک.گذاری صفحه)/i
  };
  const buttonSelector = 'button,[role="button"],input[type="button"]';
  const podSelector = '[id^="connectPod"][class^="pod--"],[data-demo-pod]';
  const candidatesSelector = '[role="application"]:not(iframe),[role="region"][aria-label],[aria-label*="Pod Options" i],[aria-label*="Chat Typing Area" i],[aria-label*="is being shared" i]';
  const geometryKeys = ['left','top','width','height'];
  const prefKey = 'vadampStudioPreferences';
  const defaults = {theme:'dark',effect:'glass',chatView:'panel',textSize:'15',chatWidth:380,peopleWidth:285};
  const prefs = {...defaults};
  const picked = new Map();
  const placed = new Map();
  const parts = {};
  const buttons = {};
  const extraButtons = new Map();
  const state = {cinema:false,cinemaMembers:false,chat:true, people:true, sideTab:'text', composer:false, focus:false, nativeMode:false, tools:false, compat:false, geometryFailed:false};
  let host, ui, toolbar, observer, timer, scheduled, pick, noticeTimer, drag, bridge, lastBridge, dockObserver, liveCaptions;
  let active = false;
  let styled = false;
  let scopeGeneration = 0;
  let localeDirty = true;

  let fullscreenOwner = null;
  let fullscreenTarget = null;
  let fullscreenEpoch = 0;
  let markedParent = null;
  const cinemaParents = new Set();

  const labelOf = el => (locale.original(el,'aria-label') || locale.original(el,'title') ||
    locale.original(el,'data-tooltip') || '').trim();
  const visible = el => {
    const rect = el.getBoundingClientRect();
    const css = getComputedStyle(el);
    return rect.width >= 4 && rect.height >= 4 &&
      css.display !== 'none' && (placed.has(el) || el.hasAttribute('data-vd-folded') || el.hasAttribute('data-vd-source') || css.visibility !== 'hidden');
  };
  const clamp = (value,min,max) => Math.min(Math.max(value,min),max);
  const sameBounds = (a,b,delta = 20) => ['left','top','right','bottom']
    .every(key => Math.abs(a[key] - b[key]) <= delta);
  const hasOptions = el => [...el.querySelectorAll(buttonSelector)].some(button => /\bpod options\b/i.test(labelOf(button)));

  function findPod(el) {
    const known = el.closest(podSelector);
    if (known && visible(known)) return known;
    let candidate = null;
    for (let depth = 0; el && el !== document.body && depth < 8; depth++, el = el.parentElement) {
      const rect = el.getBoundingClientRect();
      if (rect.width < 120 || rect.height < 95 || !visible(el)) continue;
      if (candidate && !sameBounds(rect,candidate.getBoundingClientRect())) break;
      if (hasOptions(el) || /(?:^|[\s_-])pod(?:container|wrapper|[\s_-]|$)/i.test(el.className || '')) candidate = el;
    }
    return candidate;
  }

  function identify() {
    const room = {};
    for (const candidate of document.querySelectorAll(candidatesSelector)) {
      const role = ['chat','people','stage'].find(key => patterns[key].test(labelOf(candidate)));
      if (!role || room[role]) continue;
      const pod = findPod(candidate);
      if (pod) room[role] = pod;
    }
    for (const role of roles) {
      const manual = picked.get(role);
      if (manual?.isConnected && visible(manual)) room[role] = manual;
    }
    const known = [...document.querySelectorAll(podSelector)].filter(visible);
    const others = known.filter(node => !Object.values(room).includes(node) &&
      !Object.values(room).some(entry => entry.contains(node) || node.contains(entry)));
    room.extra = others;
    return room;
  }

  function findToolbar() {
    const exact = document.getElementById('actionBar');
    if (exact) return exact;
    return document.querySelector('[class^="actionBar--"],[data-demo-toolbar]');
  }

  function findControl(key) {
    const manual = picked.get(key);
    if (manual?.isConnected) return manual;
    const scope = toolbar || document;
    const matches = [...scope.querySelectorAll(buttonSelector)].filter(control => {
      const name = labelOf(control);
      const rect = control.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && (toolbar || rect.top < 105) &&
        patterns[key].test(name) && !/drop.?down|pod options/i.test(name);
    });
    if (matches.length === 1) return matches[0];
    if (key !== 'hand' || matches.length > 1) return null;
    const status = document.getElementById('usDropDownIcon');
    return status && /^user status drop down button\b/i.test(labelOf(status)) ? status : null;
  }

  function available(control) {
    return Boolean(control && !control.matches(':disabled,[aria-disabled="true"]'));
  }

  function controlState(control,key) {
    const name = labelOf(control);
    const pressed = control.getAttribute('aria-pressed') ?? control.getAttribute('aria-checked');
    if (pressed === 'true' || pressed === 'false') return pressed === 'true';
    if (key === 'speaker' || key === 'mic') {
      if (/\bto unmute\b|^unmute|\bis muted\b/i.test(name)) return false;
      if (/\bto mute\b|^mute\b/i.test(name)) return true;
    }
    if (key === 'camera' || key === 'share') {
      if (/^(?:start|share)\b/i.test(name)) return false;
      if (/^stop\b/i.test(name)) return true;
    }
    if (key === 'hand') {
      if (/^raise\b/i.test(name)) return false;
      if (/^lower\b/i.test(name)) return true;
    }
    return null;
  }

  function podTitle(node) {
    if (!node) return '';
    const title = node.querySelector('[class*="podTitle--"],[role="application"],[data-demo-title]');
    return title ? labelOf(title) || title.textContent.trim() : '';
  }

  function roomCount(node) {
    if (!node) return '';
    const raw = node.querySelector('[class*="podTitle--"],[role="application"],[data-demo-title]')?.textContent || '';
    const count = raw.match(/(?:^|[-–:· (])\s*([0-9۰-۹]{1,4})\s*\)?\s*$/);
    return count ? locale.numbers(count[1]) : '';
  }

  function setVar(element,key,value) {
    const str = typeof value === 'number' ? value + 'px' : value;
    if (element.style.getPropertyValue(key) !== str) element.style.setProperty(key,str);
  }

  function release(element) {
    element.removeAttribute('data-vd-slot');
    element.removeAttribute('data-vd-folded');
    element.removeAttribute('data-vd-source');
    element.style.removeProperty('--vd-source-height');
    for (const key of geometryKeys) element.style.removeProperty('--vd-' + key);
    placed.delete(element);
  }

  function place(element,role,rect) {
    let geometry = placed.get(element);
    if (!rect) {
      if (geometry) element.setAttribute('data-vd-folded','');
      return true;
    }
    if (rect.width < 10 || rect.height < 9) return false;
    element.setAttribute('data-vd-folded','');
    if (!geometry || geometry.role !== role || geometry.parent !== element.offsetParent) {
      element.dataset.vdSlot = role;
      setVar(element,'--vd-left',0);
      setVar(element,'--vd-top',0);
      setVar(element,'--vd-width',rect.width);
      setVar(element,'--vd-height',rect.height);
      const origin = element.getBoundingClientRect();
      geometry = {
        role,parent:element.offsetParent,left:origin.left,top:origin.top,
        ratioX:origin.width / rect.width,ratioY:origin.height / rect.height
      };
      placed.set(element,geometry);
    }
    const {ratioX,ratioY} = geometry;
    if (!Number.isFinite(ratioX) || !Number.isFinite(ratioY) ||
      ratioX < .25 || ratioY < .25 || ratioX > 4 || ratioY > 4) return false;
    let left = (rect.left - geometry.left) / ratioX;
    let top = (rect.top - geometry.top) / ratioY;
    let width = rect.width / ratioX;
    let height = rect.height / ratioY;
    for (let attempt = 0; attempt < 2; attempt++) {
      setVar(element,'--vd-left',left);
      setVar(element,'--vd-top',top);
      setVar(element,'--vd-width',width);
      setVar(element,'--vd-height',height);
      const actual = element.getBoundingClientRect();
      if (sameBounds(actual,rect,2)) {
        // Keep the measured containing-block origin if Adobe moved its room wrapper.
        geometry.left = actual.left - left * ratioX;
        geometry.top = actual.top - top * ratioY;
        element.removeAttribute('data-vd-folded');
        return true;
      }
      left += (rect.left - actual.left) / ratioX;
      top += (rect.top - actual.top) / ratioY;
      width += (rect.width - actual.width) / ratioX;
      height += (rect.height - actual.height) / ratioY;
    }
    return false;
  }

  function useOriginalLayout() {
    for (const element of new Set([...placed.keys(),...document.querySelectorAll('[data-vd-folded],[data-vd-source]')])) {
      release(element);
    }
  }

  function setToolbar() {
    const current = findToolbar();
    if (toolbar && toolbar !== current) toolbar.removeAttribute('data-vd-native-toolbar');
    toolbar = current;
    if (!toolbar) return;
    toolbar.setAttribute('data-vd-native-toolbar',!state.cinema && (state.tools || state.compat || state.geometryFailed || state.nativeMode) ? 'show' : 'hide');
  }

  function adjustCinemaParents(stage) {
    const parent = stage?.parentElement || null;
    if (parent === markedParent) return;
    for (const element of cinemaParents) element.removeAttribute('data-vd-cinema-parent');
    cinemaParents.clear();
    markedParent = parent;
    for (let element = parent; element && element !== document.body; element = element.parentElement) {
      const css = getComputedStyle(element);
      if (css.overflowX === 'visible' && css.overflowY === 'visible') continue;
      element.setAttribute('data-vd-cinema-parent','');
      cinemaParents.add(element);
    }
  }

  function fullscreenChanged() {
    if (fullscreenOwner && fullscreenOwner.fullscreenElement !== fullscreenTarget) leaveCinema(false);
  }

  function leaveCinema(closeBrowser = true,restoreFocus = true) {
    if (!state.cinema) return;
    state.cinema = false;
    state.cinemaMembers = false;
    fullscreenEpoch++;
    const owner = fullscreenOwner;
    const target = fullscreenTarget;
    fullscreenOwner = null;
    fullscreenTarget = null;
    owner?.removeEventListener('fullscreenchange',fullscreenChanged);
    if (closeBrowser && owner && owner.fullscreenElement === target) owner.exitFullscreen().catch(() => {});
    adjustCinemaParents(null);
    document.documentElement.removeAttribute('data-vd-cinema');
    invalidateGeometry();
    if (restoreFocus && active) requestAnimationFrame(() => buttons.fullscreen.focus());
  }

  async function enterCinema() {
    if (state.cinema || !parts.stage || state.compat || state.nativeMode || state.geometryFailed) return;
    state.cinema = true;
    state.cinemaMembers = state.people && !state.focus;
    const epoch = ++fullscreenEpoch;
    showSettings(false);
    invalidateGeometry();
    requestAnimationFrame(() => {
      if (state.cinema && epoch === fullscreenEpoch) ui.find('.cinema-exit').focus({preventScroll:true});
    });
    let parentDocument = null;
    try { parentDocument = window.top.document; } catch {}
    for (const owner of new Set([parentDocument,document])) {
      if (!owner?.fullscreenEnabled || owner.fullscreenElement) continue;
      const target = owner.documentElement;
      try {
        await target.requestFullscreen();
        if (epoch !== fullscreenEpoch || !state.cinema) {
          if (owner.fullscreenElement === target) owner.exitFullscreen().catch(() => {});
          return;
        }
        fullscreenOwner = owner;
        fullscreenTarget = target;
        owner.addEventListener('fullscreenchange',fullscreenChanged);
        invalidateGeometry();
        return;
      } catch {
        if (epoch !== fullscreenEpoch || !state.cinema) return;
      }
    }
    if (state.cinema && epoch === fullscreenEpoch) notify('ارائه در تمام فضای تب نمایش داده می‌شود.');
  }

  function drawLayout() {
    const room = identify();
    parts.stage = room.stage;
    parts.chat = room.chat;
    parts.people = room.people;
    parts.extra = room.extra;
    setToolbar();
    const mapped = new Set([parts.stage, parts.chat, parts.people, ...parts.extra].filter(Boolean));
    const streaming = prefs.chatView === 'stream';
    const showSide = state.cinema ? state.cinemaMembers : state.people && !state.focus;
    const show = {
      chat:!!parts.chat && !state.cinema && (streaming ? state.composer : state.chat) && !state.focus,
      people:!!parts.people && showSide && state.sideTab === 'people',
      stream:!!parts.chat && (state.cinema || streaming && state.chat),
      cinema:state.cinema
    };
    const twoSides = show.chat && showSide;
    host.toggleAttribute('data-tools',!state.cinema && state.tools && !!toolbar);
    host.toggleAttribute('data-cinema',state.cinema);
    ui.workspace.toggleAttribute('data-cinema',state.cinema);
    document.documentElement.toggleAttribute('data-vd-cinema',state.cinema);
    adjustCinemaParents(state.cinema ? parts.stage : null);
    host.toggleAttribute('data-compat',state.compat);
    host.toggleAttribute('data-fallback',state.geometryFailed || state.nativeMode);
    buttons.retry.hidden = !(state.geometryFailed || state.nativeMode);
    setText(buttons.retry,state.nativeMode ? 'بازگشت به رابط جدید' : 'تلاش دوباره');
    for (const role of ['chat','people']) {
      const key = role + 'Width';
      const width = clamp(prefs[key],224,widthLimit(twoSides));
      const visible = role === 'people' ? showSide : show[role];
      ui.workspace.toggleAttribute('data-' + role,visible);
      setVar(ui.workspace,'--' + role + '-width',width);
      setAttribute(ui.grips[role],'aria-valuenow',Math.round(width / Math.max(1,innerWidth) * 100));
      ui.grips[role].hidden = !visible || state.cinema;
      ui.drawer[role].hidden = !visible;
    }
    ui.anchors.people.hidden = state.sideTab !== 'people';
    liveCaptions?.show(showSide && state.sideTab === 'text');
    for (const [tab,key] of [[ui.find('#vadana-roster-tab'),'people'],[ui.find('#vadana-text-tab'),'text']]) {
      setAttribute(tab,'aria-selected',state.sideTab === key);
      tab.tabIndex = state.sideTab === key ? 0 : -1;
    }
    for (const el of [...placed.keys(),...document.querySelectorAll('[data-vd-folded],[data-vd-source]')]) {
      if (state.compat || state.geometryFailed || state.nativeMode || !mapped.has(el)) release(el);
    }
    if (!state.compat && !state.geometryFailed && !state.nativeMode) {
      // Chat and roster stay alive as data sources. Only real presentation media is placed.
      if (parts.chat) parts.chat.setAttribute('data-vd-source','chat');
      if (parts.people) {
        parts.people.setAttribute('data-vd-source','people');
        const total = Number(roomCount(parts.people).replace(/[۰-۹]/g,c => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c))) || 35;
        setVar(parts.people,'--vd-source-height',clamp(total * 29 + 165,670,5500));
      }
      for (const source of parts.extra) source.setAttribute('data-vd-source','other');
      if (state.cinema && (!parts.stage || !place(parts.stage,'stage',ui.anchors.stage.getBoundingClientRect()))) {
        leaveCinema();
        useOriginalLayout();
        notify('ارائه برای نمای تمام‌صفحه در دسترس نبود.');
        return;
      }
      if (!state.cinema && parts.stage && !place(parts.stage,'stage',ui.anchors.stage.getBoundingClientRect())) {
        state.geometryFailed = true;
        useOriginalLayout();
        setToolbar();
        host.setAttribute('data-fallback','');
        buttons.retry.hidden = false;
        notify('ارائه به قابش نرسید. نمای اصلی فعال شد.');
      }
      if (!state.geometryFailed) {
        const binding = [parts.chat,parts.people,show.chat,show.people,show.stream,show.cinema];
        if (localeDirty || !lastBridge || binding.some((item,index) => item !== lastBridge[index])) {
          bridge?.update(parts,show,roomCount(parts.people));
          lastBridge = binding;
        }
      }
    }
    if (state.compat || state.geometryFailed || state.nativeMode) {
      if (lastBridge) bridge?.update(parts,{chat:false,people:false,stream:false},'');
      lastBridge = null;
    }
    const caption = ui.find('.caption');
    setText(caption,podTitle(parts.stage));
    ui.find('.empty').hidden = !!parts.stage;
    buttons.fullscreen.disabled = !parts.stage || state.compat || state.geometryFailed;
    const membersToggle = ui.find('.members-toggle');
    membersToggle.disabled = false;
    setAttribute(membersToggle,'aria-expanded',state.cinema && showSide);
    setText(ui.find('.cinema-count'),roomCount(parts.people) || '—');
    buttons.chat.disabled = !parts.chat || state.compat;
    buttons.people.disabled = state.compat;
    buttons.compose.hidden = !streaming || !parts.chat;
    setAttribute(buttons.compose,'aria-pressed',show.chat);
    const chatIcon = streaming ? 'stream' : 'chat';
    if (buttons.chat.dataset.activeIcon !== chatIcon) {
      buttons.chat.querySelector('.vd-icon').replaceWith(globalThis.VadampIcons.render(chatIcon));
      buttons.chat.dataset.activeIcon = chatIcon;
    }
    setText(buttons.chat.querySelector('.button-text'),streaming ? 'چت شناور' : 'گفت‌وگو');
    setAttribute(buttons.chat,'aria-pressed',streaming ? show.stream : show.chat);
    setAttribute(buttons.people,'aria-pressed',showSide);
    setAttribute(buttons.focus,'aria-pressed',state.focus);
    setAttribute(buttons.tools,'aria-pressed',state.tools);
    setText(ui.find('.side-count'),roomCount(parts.people) || '');
    updateExtra();
    syncControls();
  }

  function setText(el, value) {
    if (el.textContent !== value) el.textContent = value;
  }

  function setAttribute(el,key,value) {
    if (el.getAttribute(key) !== String(value)) el.setAttribute(key,String(value));
  }

  function updateExtra() {
    for (const [node,button] of extraButtons) {
      if (parts.extra.includes(node)) continue;
      button.remove();
      extraButtons.delete(node);
    }
    for (const node of parts.extra) {
      const caption = podTitle(node);
      const title = locale.translate(caption) || caption || 'پنل کلاس';
      if (!extraButtons.has(node)) {
        const button = makeButton(title,openOriginal,ui.panels);
        extraButtons.set(node,button);
      }
      const button = extraButtons.get(node);
      button.disabled = state.compat;
      setText(button,title);
    }
  }

  function syncControls() {
    for (const key of actions) {
      const control = findControl(key);
      const button = buttons[key];
      button.hidden = !control;
      button.disabled = !available(control);
      const value = control ? controlState(control,key) : null;
      if (value === null) button.removeAttribute('aria-pressed');
      else setAttribute(button,'aria-pressed',value);
    }
    ui.controls.hidden = actions.every(key => buttons[key].hidden);
  }

  function redrawLocale() {
    const roots = [toolbar,parts.stage,parts.chat,parts.people,...(parts.extra || [])].filter(Boolean);
    locale.scan(roots);
    localeDirty = false;
  }

  function schedule(translate = false) {
    if (!active) return;
    localeDirty ||= translate;
    if (scheduled) return;
    scheduled = requestAnimationFrame(() => {
      scheduled = null;
      if (!active) return;
      drawLayout();
      if (localeDirty) redrawLocale();
    });
  }

  function invalidateGeometry() {
    state.geometryFailed = false;
    for (const [el, geometry] of placed) placed.set(el,{...geometry,parent:undefined});
    schedule();
  }

  function pickView(role) {
    if (state.compat || state.geometryFailed) return;
    if (role === 'chat' && prefs.chatView === 'stream') {
      state.chat = !state.chat;
      schedule();
      return;
    }
    if (state.focus) {
      state.chat = role === 'chat';
      state.people = role === 'people';
    } else state[role] = !state[role];
    state.focus = false;
    schedule();
  }

  function invoke(key) {
    const control = findControl(key);
    if (!available(control)) return;
    if (control.id === 'usDropDownIcon' || key === 'share') {
      state.tools = true;
      setToolbar();
      host.toggleAttribute('data-tools',true);
    }
    control.click();
    schedule(true);
  }

  function openOriginal() {
    state.nativeMode = true;
    showSettings(false);
    schedule(true);
  }

  function notify(message) {
    const box = ui.find('.notice');
    box.textContent = message;
    box.hidden = !message;
    clearTimeout(noticeTimer);
    if (message) noticeTimer = setTimeout(() => {box.hidden = true;},2800);
  }

  function save() {
    try {
      globalThis.chrome?.storage?.local?.set({[prefKey]:{...prefs}})?.catch(() => {});
    } catch {}
  }

  function applyPrefs() {
    host.dataset.theme = prefs.theme;
    host.dataset.effect = prefs.effect;
    document.documentElement.dataset.vdSkin = prefs.theme;
    document.documentElement.dataset.vdEffect = prefs.effect;
    setVar(document.documentElement,'--vd-text-size',Number(prefs.textSize));
    setVar(host,'--panel-size',Number(prefs.textSize));
    for (const input of ui.settings.querySelectorAll('input[type=radio]')) input.checked = prefs[input.name] === input.value;
    schedule(true);
  }

  function loadPrefs() {
    const generation = scopeGeneration;
    try {
      globalThis.chrome?.storage?.local?.get(prefKey)?.then(result => {
        if (!active || scopeGeneration !== generation) return;
        const saved = result?.[prefKey];
        if (!saved) return;
        for (const [key,accepted] of Object.entries({
          theme:['light','dark','ocean','plum','mint','sand'],effect:['glass','solid'],chatView:['panel','stream'],textSize:['13','15','17','19']
        })) if (accepted.includes(saved[key])) prefs[key] = saved[key];
        for (const key of ['chatWidth','peopleWidth']) {
          if (Number.isFinite(saved[key])) prefs[key] = clamp(saved[key],224,820);
        }
        applyPrefs();
      }).catch(() => {});
    } catch {}
  }

  function makeButton(text, handler, parent, options = {}) {
    const button = document.createElement('button');
    button.type = 'button';
    if (options.icon) {
      button.append(globalThis.VadampIcons.render(options.icon));
      const caption = document.createElement('span');
      caption.className = 'button-text';
      caption.textContent = text;
      button.append(caption);
    } else button.textContent = text;
    if (options.label) button.setAttribute('aria-label',options.label);
    if (options.title) button.title = options.title;
    if (options.className) button.className = options.className;
    if (handler) button.addEventListener('click',handler);
    parent.append(button);
    return button;
  }

  function widthLimit(both = ui.workspace.hasAttribute('data-chat') && ui.workspace.hasAttribute('data-people')) {
    return Math.max(224,Math.round(innerWidth * (both ? .29 : .54)));
  }

  function resizeBy(role,amount,reset = false) {
    const key = role + 'Width';
    const visible = Math.min(prefs[key],widthLimit());
    prefs[key] = clamp(reset ? defaults[key] : visible + amount,224,widthLimit());
    schedule();
  }

  function installGrip(element,role) {
    const sign = role === 'people' ? 1 : -1;
    element.addEventListener('pointerdown',event => {
      if (event.button !== 0) return;
      event.preventDefault();
      element.focus({preventScroll:true});
      element.setPointerCapture(event.pointerId);
      const key = role + 'Width';
      drag = {role,key,start:Math.min(prefs[key],widthLimit()),at:event.clientX};
    });
    element.addEventListener('pointermove',event => {
      if (drag?.role !== role || !element.hasPointerCapture(event.pointerId)) return;
      prefs[drag.key] = clamp(Math.round(drag.start + sign * (event.clientX - drag.at)),224,widthLimit());
      schedule();
    });
    element.addEventListener('lostpointercapture',() => {
      if (drag?.role !== role) return;
      drag = null;
      save();
    });
    element.addEventListener('dblclick',() => {resizeBy(role,0,true);save();});
    element.addEventListener('keydown',event => {
      if (!['ArrowLeft','ArrowRight','Home'].includes(event.key)) return;
      event.preventDefault();
      resizeBy(role,sign * (event.key === 'ArrowRight' ? 24 : -24),event.key === 'Home');
      save();
    });
  }

  function showSettings(next = ui.settings.hidden) {
    ui.settings.hidden = !next;
    setAttribute(buttons.settings,'aria-expanded',next);
    if (!next && pick) stopPick();
  }

  function startPick(key) {
    stopPick();
    pick = {key,candidates:[],index:0,locked:false,toolsBefore:state.tools};
    state.compat = true;
    state.tools = true;
    setText(ui.status,'روی ' + labels[key] + ' در کلاس بزن. برای لغو Esc را بزن.');
    makeButton('لغو',stopPick,ui.pickActions);
    schedule();
  }

  function stopPick() {
    if (!pick) return;
    state.tools = pick.toolsBefore;
    state.compat = false;
    pick = null;
    ui.ring.hidden = true;
    ui.pickActions.replaceChildren();
    setText(ui.status,'');
    schedule(true);
  }

  function showPickRing() {
    const target = pick?.candidates[pick.index];
    ui.ring.hidden = !target;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    for (const key of geometryKeys) ui.ring.style[key] = rect[key] + 'px';
    if (pick.locked) setText(ui.status,'اندازهٔ انتخاب: ' + locale.numbers(Math.round(rect.width)) +
      ' × ' + locale.numbers(Math.round(rect.height)));
  }

  function pickTargets(event) {
    if (!pick || pick.locked || event.composedPath().includes(host)) return;
    const el = event.target;
    if (!(el instanceof Element)) return;
    if (actions.includes(pick.key)) {
      pick.candidates = [el.closest(buttonSelector)].filter(Boolean);
      pick.index = 0;
    } else {
      pick.candidates = [];
      for (let node = el, depth = 0; node && node !== document.body && depth < 14;
        node = node.parentElement, depth++) {
        const rect = node.getBoundingClientRect();
        if (!(node instanceof HTMLElement) || rect.width < 120 || rect.height < 95 ||
            node === document.documentElement || node.matches('iframe')) continue;
        const previous = pick.candidates.at(-1);
        if (previous && sameBounds(previous.getBoundingClientRect(),rect,2)) {
          if (node.matches(podSelector) || hasOptions(node)) pick.candidates[pick.candidates.length - 1] = node;
        } else pick.candidates.push(node);
      }
      const preferred = pick.candidates.findIndex(el => el.matches(podSelector) || hasOptions(el));
      pick.index = preferred < 0 ? 0 : preferred;
    }
    showPickRing();
  }

  function confirmPick(event) {
    if (!pick || pick.locked || event.composedPath().includes(host)) return;
    pickTargets(event);
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!pick.candidates.length) {
      setText(ui.status,'بخش پیدا نشد. روی نوار بالای پنل یا خود دکمه بزن.');
      return;
    }
    pick.locked = true;
    ui.pickActions.replaceChildren();
    if (roles.includes(pick.key)) {
      for (const [step,label] of [[-1,'بخش کوچک‌تر'],[1,'بخش بزرگ‌تر']]) {
        makeButton(label,() => {
          pick.index = clamp(pick.index + step,0,pick.candidates.length - 1);
          showPickRing();
        },ui.pickActions);
      }
    }
    makeButton('ثبت انتخاب',() => {
      const current = pick.candidates[pick.index];
      if (!current?.isConnected) {
        stopPick();
        setText(ui.status,'این بخش عوض شده است. دوباره انتخابش کن.');
        return;
      }
      const key = pick.key;
      if (roles.includes(key) && roles.some(role => role !== key && parts[role] &&
        (current.contains(parts[role]) || parts[role].contains(current)))) {
        setText(ui.status,'این انتخاب با پنل دیگری مشترک است. کادر کوچک‌تر یا پنل دیگری را انتخاب کن.');
        return;
      }
      picked.set(key,current);
      stopPick();
      invalidateGeometry();
      setText(ui.status,labels[key] + ' انتخاب شد.');
    },ui.pickActions);
    makeButton('لغو',stopPick,ui.pickActions);
    showPickRing();
  }

  function onEscape(event) {
    if (event.key !== 'Escape' || (ui.settings.hidden && !state.cinema)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (state.cinema) leaveCinema();
    else if (pick) stopPick();
    else {
      showSettings(false);
      buttons.settings.focus();
    }
  }

  function mountedUi() {
    host = document.createElement('div');
    host.id = 'vadamp-studio';
    ui = globalThis.VadampShell.create(host);
    document.documentElement.append(host);
    buttons.tools = makeButton('ابزارهای کلاس',() => {
      if (!toolbar) {
        notify('نوار اصلی کلاس هنوز در دسترس نیست.');
        return;
      }
      state.tools = !state.tools;
      schedule(true);
    },ui.top,{icon:'tools',title:'نمایش یا جمع‌کردن نوار اصلی اتاق'});
    buttons.settings = makeButton('تنظیم نما',() => showSettings(),ui.top,{icon:'settings'});
    buttons.settings.setAttribute('aria-expanded','false');
    buttons.retry = makeButton('تلاش دوباره',() => {
      state.nativeMode = false;
      invalidateGeometry();
    },ui.top);
    buttons.retry.hidden = true;
    buttons.focus = makeButton('تمرکز',() => {
      state.focus = !state.focus;
      schedule();
    },ui.panels,{icon:'focus',title:'تغییر بین ارائهٔ بزرگ و پنل‌ها'});
    buttons.fullscreen = makeButton('تمام‌صفحه',enterCinema,ui.panels,{icon:'fullscreen',title:'ارائهٔ تمام‌صفحه با چت و اعضای شناور'});
    liveCaptions = globalThis.VadanaLiveCaptions?.create(ui);
    const tabs = [ui.find('#vadana-roster-tab'),ui.find('#vadana-text-tab')];
    const selectSide = index => { state.sideTab = index === 0 ? 'people' : 'text'; schedule(); };
    tabs.forEach((tab,index) => {
      tab.addEventListener('click',() => selectSide(index));
      tab.addEventListener('keydown',event => {
        if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - index;
        selectSide(next);
        tabs[next].focus();
      });
    });
    ui.find('.cinema-exit').addEventListener('click',() => leaveCinema());
    ui.find('.members-toggle').addEventListener('click',() => {
      state.cinemaMembers = !state.cinemaMembers;
      schedule();
    });
    buttons.chat = makeButton('گفت‌وگو',() => pickView('chat'),ui.panels,{icon:'chat'});
    buttons.people = makeButton('پنل کلاس',() => pickView('people'),ui.panels,{icon:'people'});
    buttons.compose = makeButton('پنل گفت‌وگو',() => {
      state.composer = !state.composer || state.focus;
      state.focus = false;
      schedule();
    },ui.panels,{icon:'chat'});
    for (const key of actions) {
      buttons[key] = makeButton(labels[key],() => invoke(key),ui.controls,{icon:key});
      if (['speaker','mic','camera'].includes(key)) buttons[key].dataset.audio = '';
    }
    for (const role of ['chat','people']) {
      const box = ui.drawer[role].querySelector('.drawer-actions');
      makeButton('',() => {
        const composer = role === 'chat' && prefs.chatView === 'stream';
        if (composer) state.composer = false;
        else if (role === 'people' && state.cinema) state.cinemaMembers = false;
        else state[role] = false;
        schedule();
        (role === 'people' && state.cinema ? ui.find('.members-toggle') : composer ? buttons.compose : buttons[role]).focus();
      },box,{icon:'close',className:'bare-close',label:'بستن ' + labels[role]});
    }
    bridge = globalThis.VadampPanels.connect(ui,openOriginal);
    for (const role of ['chat','people']) installGrip(ui.grips[role],role);
    ui.find('[data-settings-close]').addEventListener('click',() => {
      showSettings(false);
      buttons.settings.focus();
    });
    ui.settings.addEventListener('change',event => {
      const input = event.target;
      if (!input.matches('input[type=radio]') || !input.checked) return;
      if (input.name === 'chatView') {
        state.composer = false;
        state.chat = true;
      }
      prefs[input.name] = input.value;
      applyPrefs();
      save();
    });
    makeButton('عرض پیش‌فرض پنل‌ها',() => {
      for (const key of ['chatWidth','peopleWidth']) prefs[key] = defaults[key];
      schedule();
      save();
      setText(ui.status,'اندازهٔ پنل‌ها بازنشانی شد.');
    },ui.settingsActions);
    makeButton('تشخیص دوبارهٔ پنل‌ها',() => {
      stopPick();
      picked.clear();
      invalidateGeometry();
      setText(ui.status,'پنل‌ها دوباره شناسایی شدند.');
    },ui.mappings);
    for (const key of [...roles,...actions]) makeButton(labels[key],() => startPick(key),ui.mappings);
    makeButton('خاموش کردن نمای جدید',() => {
      globalThis.chrome?.runtime?.sendMessage?.({type:'vadampStudioOff'})?.catch(() => {});
      deactivate();
    },ui.settingsActions);
  }

  function startObserver() {
    observer = new MutationObserver(records => {
      if (!active) return;
      const relevant = records.some(record => {
        if (record.type === 'attributes') {
          if (!['aria-label','title','placeholder','aria-pressed','aria-selected','aria-disabled','hidden','disabled'].includes(record.attributeName)) return false;
          const el = record.target;
          if (['aria-label','title','placeholder'].includes(record.attributeName) &&
              locale.original(el,record.attributeName) !== el.getAttribute(record.attributeName)) return false;
          return true;
        }
        if (record.type === 'characterData') return record.target.data === locale.originalText(record.target);
        return record.addedNodes.length > 0 || record.removedNodes.length > 0;
      });
      if (relevant) schedule(true);
    });
    observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,
      attributeFilter:['aria-label','title','placeholder','aria-pressed','aria-selected','aria-disabled','hidden','disabled']});
    timer = setInterval(() => schedule(false),1000);
  }

  function activate() {
    if (active || !document.body) return;
    active = true;
    styled = true;
    scopeGeneration++;
    localeDirty = true;
    Object.assign(state,{cinema:false,cinemaMembers:false,chat:true,people:true,sideTab:'text',composer:false,focus:false,nativeMode:false,tools:false,compat:false,geometryFailed:false});
    mountedUi();
    dockObserver = new ResizeObserver(() => {
      const rectangle = ui.dock.getBoundingClientRect();
      if (!rectangle.height) return;
      setVar(host,'--dock-reserve',Math.ceil(innerHeight - rectangle.top + 10));
      schedule();
    });
    dockObserver.observe(ui.dock);
    globalThis.VadampFont();
    applyPrefs();
    loadPrefs();
    drawLayout();
    redrawLocale();
    startObserver();
    if (!parts.stage && !parts.chat && !parts.people) {
      notify('اگر اتاق هنوز باز نشده، صبر کن یا پنل‌ها را از «تنظیم نما» مشخص کن.');
    }
    addEventListener('resize',invalidateGeometry);
    document.addEventListener('pointerover',pickTargets,true);
    document.addEventListener('click',confirmPick,true);
    document.addEventListener('keydown',onEscape,true);
  }

  function deactivate() {
    if (!active) return;
    active = false;
    leaveCinema(true,false);
    observer?.disconnect();
    dockObserver?.disconnect();
    liveCaptions?.destroy();
    liveCaptions = null;
    clearInterval(timer);
    clearTimeout(noticeTimer);
    cancelAnimationFrame(scheduled);
    scheduled = null;
    drag = null;
    pick = null;
    removeEventListener('resize',invalidateGeometry);
    document.removeEventListener('pointerover',pickTargets,true);
    document.removeEventListener('click',confirmPick,true);
    document.removeEventListener('keydown',onEscape,true);
    useOriginalLayout();
    extraButtons.clear();
    bridge?.destroy();
    bridge = null;
    lastBridge = null;
    toolbar?.removeAttribute('data-vd-native-toolbar');
    toolbar = null;
    locale.restore();
    document.documentElement.removeAttribute('data-vd-skin');
    document.documentElement.removeAttribute('data-vd-effect');
    document.documentElement.style.removeProperty('--vd-text-size');
    host?.remove();
  }

  function probe() {
    const names = [...document.querySelectorAll(candidatesSelector)].map(labelOf);
    const detected = roles.filter(role => names.some(name => patterns[role].test(name)));
    return {active, styled, score:detected.length * 5 + (detected.includes('chat') && detected.includes('people') ? 3 : 0)};
  }

  globalThis.__vadampLayout = {probe,toggle() {
    if (active) deactivate();
    else activate();
    return active;
  }};
  return probe();
})();
