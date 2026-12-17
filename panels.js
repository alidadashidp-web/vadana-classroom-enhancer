(() => {
  if (globalThis.VadampPanels) return;
  const locale = globalThis.VadampLocale;
  const chatRow = '[class*="chatIndividualMessage--"],.demo-message';
  const chatBody = '[class*="chatIndividualMessageContent--"],[data-chat-content],.demo-bubble > div';
  const chatSender = '[class*="chatMessageSender--"],.demo-sender';
  const chatTime = '[class*="chatMessageTime--"],.demo-time';
  const rosterRow = '[class*="attendeeItem--"],.demo-person';
  const rosterName = '[class*="attendeeUserName--"],[class*="attendeeUserNameInnerDiv--"],.demo-person strong';
  const originalLabel = n => locale.original(n,'aria-label') || '';
  const text = n => n?.textContent?.trim() || '';
  const local = value => locale.translate(value) || value;

  function append(tag, parent, className = '', value = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value) node.textContent = value;
    parent.append(node);
    return node;
  }

  function linkTarget(anchor) {
    try {
      const url = new URL(anchor.getAttribute('href'),document.baseURI);
      return ['https:','http:'].includes(url.protocol) ? url.href : null;
    } catch { return null; }
  }

  function segments(root) {
    const fragments = [];
    function visit(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        if (node.data) fragments.push([node.data,null]);
      } else if (node instanceof Element) {
        if (node.matches('script,style,svg')) return;
        if (node.matches('br')) fragments.push(['\n',null]);
        else if (node.matches('a[href]')) fragments.push([text(node),linkTarget(node)]);
        else {
          for (const child of node.childNodes) visit(child);
          if (node.matches('p,div,li') && node !== root && node.nextSibling) fragments.push(['\n',null]);
        }
      }
    }
    visit(root);
    return fragments;
  }

  function latestRows(pod) {
    if (!pod) return [];
    return [...pod.querySelectorAll(chatRow)].filter(row => row.getClientRects().length > 0).flatMap(row => {
      const body = row.querySelector(chatBody);
      if (!body) return [];
      const from = text(row.querySelector(chatSender)).replace(/\s*[:：]\s*$/u,'');
      const own = /^(?:you|شما)$/i.test(from);
      return [{from, own, time:text(row.querySelector(chatTime)), parts:segments(body)}];
    });
  }

  function roster(pod) {
    if (!pod) return [];
    let group = '';
    const records = [];
    const elements = pod.querySelectorAll('[class*="customAttendeeGroupText--"],' + rosterRow);
    for (const node of elements) {
      if (node.matches(rosterRow)) {
        const name = text(node.querySelector(rosterName));
        if (name && node.getClientRects().length) records.push({name,group});
      } else if (node.getClientRects().length) group = local(text(node)).replace(/\s*[·(]\s*[۰-۹0-9]+\)?\s*$/u,'');
    }
    return records;
  }

  function editNative(field,value) {
    const win = field.ownerDocument.defaultView;
    const type = field.tagName === 'TEXTAREA' ? win.HTMLTextAreaElement : win.HTMLInputElement;
    Object.getOwnPropertyDescriptor(type.prototype,'value').set.call(field,value);
    field.dispatchEvent(new win.InputEvent('input',{bubbles:true,composed:true,inputType:'insertText',data:value}));
  }

  function channelList(pod) {
    return [...(pod?.querySelectorAll('[role="tab"]') || [])].map((node,index) => {
      const caption = text(node.querySelector('[class*="chatTabDisplayName"]')) ||
        text(node) || originalLabel(node).replace(/\s+tab\..*$/i,'');
      return {node, title:local(caption) || 'گفت‌وگو', active:node.getAttribute('aria-selected') === 'true' ||
        node.classList.contains('is-selected'), index};
    });
  }

  function sendControl(pod) {
    return pod?.querySelector('button[class*="sendButton--"],[data-chat-send],form button[type="submit"]') ||
      [...(pod?.querySelectorAll('button') || [])].find(node => /send (?:the )?message/i.test(originalLabel(node)));
  }

  function locked(node) {
    return !node || node.matches(':disabled,[aria-disabled="true"]');
  }

  function connect(ui,openOriginal) {
    const chat = ui.anchors.chat;
    const people = ui.anchors.people;
    const scroll = chat.querySelector('.messages');
    const destination = chat.querySelector('select');
    const dock = chat.querySelector('.input-dock');
    const form = dock.querySelector('form');
    const editor = form.querySelector('textarea');
    const send = chat.querySelector('[type=submit]');
    const status = chat.querySelector('.chat-status');
    const search = people.querySelector('input');
    const list = people.querySelector('.people-list');
    const rosterStatus = people.querySelector('.roster-status');
    const streamShell = ui.find('.stream-shell');
    const streamComposer = ui.find('.stream-composer');
    const recipient = ui.find('.stream-recipient');
    const latest = chat.querySelector('.jump-latest');
    const latestLabel = latest.querySelector('.jump-text');
    const {create,stamp,updates} = globalThis.VadampStream;
    const stream = create(ui.find('.stream'));
    const cache = {chat:'',roster:'',channels:''};
    let sources = {};
    let loadedRoster = [];
    let previousRows = [];
    let unread = 0;
    let pending = false;
    let activeChannel = '';
    let connected = true;
    const drafts = new Map();

    function statusText(value) { status.textContent = value; }
    function syncInput() {
      send.disabled = pending || !editor.value.trim() || !sources.chat;
    }

    function atBottom() {
      return scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 34;
    }

    function updateJump() {
      const near = atBottom();
      if (near) unread = 0;
      latest.hidden = near;
      latestLabel.textContent = unread ? locale.numbers(unread) + ' پیام تازه' : 'آخرین پیام';
    }

    function followLatest() {
      scroll.scrollTop = scroll.scrollHeight;
      updateJump();
    }

    function moveComposer(show) {
      streamShell.hidden = !show.stream;
      const target = show.stream ? streamComposer : chat;
      if (dock.parentElement === target) return;
      const focused = ui.shadow.activeElement === editor;
      const selection = [editor.selectionStart,editor.selectionEnd];
      target.append(dock);
      if (focused && (show.chat || show.stream)) {
        editor.focus({preventScroll:true});
        editor.setSelectionRange(...selection);
      }
    }

    function rows(rows, forceBottom) {
      const key = JSON.stringify(rows);
      if (key === cache.chat && !forceBottom) {
        updateJump();
        return;
      }
      const follow = forceBottom || atBottom();
      const oldTop = scroll.scrollTop;
      const next = rows.slice(-80).map(stamp);
      if (!follow && previousRows.length) unread += updates(previousRows,next).length;
      previousRows = next;
      cache.chat = key;
      scroll.replaceChildren();
      if (!rows.length) append('p',scroll,'panel-copy','پیامی برای این گفت‌وگو نمایش داده نشده.');
      for (const item of rows) {
        const name = item.own ? 'شما' : item.from;
        const row = append('article',scroll,item.own ? 'message-row own' : 'message-row');
        row.append(globalThis.VadampIcons.avatar(name));
        const bubble = append('div',row,'message');
        const meta = append('div',bubble,'message-meta');
        append('strong',meta,'',name);
        if (item.time) append('time',meta,'',locale.numbers(item.time));
        const body = append('div',bubble,'message-body');
        body.dir = 'auto';
        for (const [value,url] of item.parts) {
          if (!url) body.append(document.createTextNode(value));
          else {
            const anchor = append('a',body,'',value);
            anchor.href = url;
            anchor.target = '_blank';
            anchor.rel = 'noopener noreferrer';
          }
        }
      }
      scroll.scrollTop = follow ? scroll.scrollHeight : oldTop;
      updateJump();
    }

    function syncChannels(channels) {
      const current = channels.find(n => n.active) || channels[0];
      const next = current ? current.index + ':' + current.title : 'default';
      const changed = activeChannel !== next;
      if (changed) {
        if (activeChannel) drafts.set(activeChannel,editor.value);
        activeChannel = next;
        editor.value = drafts.get(next) || '';
        statusText('');
      }
      const signature = JSON.stringify(channels.map(n => [n.title,n.index]));
      if (signature !== cache.channels) {
        cache.channels = signature;
        destination.replaceChildren();
        for (const entry of channels.length ? channels : [{title:'همهٔ اعضا',index:0}]) {
          const option = append('option',destination,'',entry.title);
          option.value = String(entry.index);
        }
      }
      destination.value = String(current?.index || 0);
      destination.hidden = channels.length < 2;
      const audience = current?.title || 'همهٔ اعضا';
      recipient.textContent = 'ارسال به ' + audience;
      recipient.toggleAttribute('data-private',audience !== 'همهٔ اعضا');
      return changed;
    }

    function renderRoster(force = false) {
      const query = search.value.trim().toLocaleLowerCase('fa').replace(/ي/g,'ی').replace(/ك/g,'ک');
      const records = loadedRoster.filter(row => row.name.toLocaleLowerCase('fa')
        .replace(/ي/g,'ی').replace(/ك/g,'ک').includes(query));
      const key = JSON.stringify([records,sources.count,query]);
      if (key === cache.roster && !force) return;
      cache.roster = key;
      const oldTop = list.scrollTop;
      list.replaceChildren();
      if (!records.length) append('p',list,'panel-copy',query ? 'نامی پیدا نشد.' : 'فهرست اعضا هنوز در دسترس نیست.');
      let lastGroup = '';
      for (const row of records) {
        if (row.group && row.group !== lastGroup) append('h3',list,'group-name',row.group);
        lastGroup = row.group;
        const card = append('div',list,'person');
        card.append(globalThis.VadampIcons.avatar(row.name));
        const name = append('bdi',card,'person-name',row.name);
        name.dir = 'auto';
      }
      list.scrollTop = force ? 0 : oldTop;
      const actualCount = Number(String(sources.count || '').replace(/[۰-۹]/g,c => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
      rosterStatus.textContent = actualCount > loadedRoster.length ?
        'بعضی گروه‌ها در فهرست اصلی بسته‌اند یا هنوز بارگذاری نشده‌اند.' : '';
    }

    scroll.addEventListener('scroll',updateJump,{passive:true});
    latest.addEventListener('click',followLatest);
    search.addEventListener('input',() => renderRoster(true));
    editor.addEventListener('input',syncInput);
    destination.addEventListener('change',() => {
      const target = channelList(sources.chat)[Number(destination.value)];
      target?.node.click();
    });
    editor.addEventListener('keydown',event => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
        event.preventDefault();
        if (!send.disabled) form.requestSubmit();
      }
    });
    form.addEventListener('submit',async event => {
      event.preventDefault();
      if (pending) return;
      const pod = sources.chat;
      const value = editor.value.trim();
      const savedChannel = activeChannel;
      const input = pod?.querySelector('textarea,[data-chat-editor],input[type="text"]');
      const button = sendControl(pod);
      if (!value || locked(input) || !button || !button.isConnected) {
        if (value) statusText('ارسال در این نما در دسترس نیست. گفت‌وگوی اصلی را باز کن.');
        return;
      }
      if (input.value.trim() && input.value.trim() !== value) {
        statusText('در گفت‌وگوی اصلی یک متن ارسال‌نشده هست. ابتدا آن را بررسی کن.');
        return;
      }
      const nativeChannel = channelList(pod).find(n => n.active)?.node;
      const previous = new Set(pod.querySelectorAll(chatRow));
      const submitted = editor.value;
      pending = true;
      syncInput();
      try {
        editNative(input,value);
        await new Promise(resolve => requestAnimationFrame(resolve));
        if (!connected) return;
        if (sources.chat !== pod || (nativeChannel && !channelList(pod).some(n => n.active && n.node === nativeChannel)) ||
            input.value.trim() !== value || locked(button)) {
          statusText('وضعیت ارسال آماده نیست. گفت‌وگوی اصلی را بررسی کن.');
          return;
        }
        button.click();
        await new Promise(resolve => setTimeout(resolve,560));
        if (!connected) return;
        const echoed = [...pod.querySelectorAll(chatRow)].some(row => !previous.has(row) &&
          /^(?:you|شما)\s*[:：]?$/i.test(text(row.querySelector(chatSender))) &&
          text(row.querySelector(chatBody)) === value);
        if (echoed) {
          if (savedChannel === activeChannel && editor.value === submitted) editor.value = '';
          if (savedChannel !== activeChannel && drafts.get(savedChannel) === submitted) drafts.delete(savedChannel);
          statusText('');
        } else {
          statusText('ارسال در تاریخچه تأیید نشد. پیش از ارسال دوباره، پیام‌ها را بررسی کن.');
        }
      } catch {
        if (connected) statusText('ارسال در این نما در دسترس نیست. گفت‌وگوی اصلی را باز کن.');
      } finally {
        pending = false;
        if (connected) syncInput();
      }
    });
    for (const control of ui.shadow.querySelectorAll('[data-original]')) {
      control.addEventListener('click',() => openOriginal(control.dataset.original));
    }

    return {
      update(parts,show,count) {
        sources = {chat:parts.chat,people:parts.people,count};
        moveComposer(show);
        if (show.chat || show.stream) {
          const changed = syncChannels(channelList(parts.chat));
          const current = latestRows(parts.chat);
          if (show.chat) rows(current,changed || !cache.chat);
          else {
            cache.chat = '';
            previousRows = [];
            unread = 0;
          }
          syncInput();
          stream.update(current,activeChannel,show.stream,show.cinema === true);
        } else stream.update([],'',false);
        if (show.people) {
          loadedRoster = roster(parts.people);
          renderRoster();
        }
      },
      destroy() { connected = false; stream.destroy(); }
    };
  }
  globalThis.VadampPanels = {connect};
})();
