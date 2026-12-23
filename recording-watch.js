(() => {
  if (globalThis.__vadanaRecordingWatch) return;
  const terminal = /(?:meeting|session|class)\s+(?:(?:has(?:\s+been)?|is|was)\s+)?ended|(?:you (?:have been|were) (?:removed|kicked)|logged out of (?:this|the) meeting)|(?:جلسه|کلاس)\s+(?:به پایان رسید(?:ه است)?|پایان یافت(?:ه است)?|تمام شد(?:ه است)?)|از (?:کلاس|جلسه) حذف شدید/i;
  const alerts = '[role="dialog"],[role="alertdialog"],[role="alert"],h1,h2';
  let joined = false;
  let absentSince = 0;
  let timer;

  function send(type) {
    return chrome.runtime.sendMessage({type,title:document.title.trim().slice(0,120)});
  }

  function ended() {
    return [...document.querySelectorAll(alerts)].some(element => {
      const text = element.textContent.trim();
      return text.length < 500 && element.getClientRects().length > 0 && terminal.test(text);
    });
  }

  function stop() {
    clearInterval(timer);
    removeEventListener('pagehide',leave);
    delete globalThis.__vadanaRecordingWatch;
  }

  function leave() {
    if (joined) send('vadanaRoomLeft').catch(() => {});
    stop();
  }

  function check() {
    if (joined && ended()) {
      leave();
      return;
    }
    const score = globalThis.__vadampLayout?.probe().score ?? 0;
    const toolbar = document.querySelector('#actionBar,[class^="actionBar--"],[data-demo-toolbar]');
    const inRoom = score >= 10 || (score >= 5 && toolbar);
    if (!joined && inRoom && !ended()) {
      joined = true;
      send('vadanaRoomJoined').then(reply => {
        if (!reply?.accepted) stop();
      }).catch(stop);
    } else if (joined && !inRoom) {
      absentSince ||= Date.now();
      if (Date.now() - absentSince >= 5000) leave();
    } else {
      absentSince = 0;
    }
  }

  globalThis.__vadanaRecordingWatch = stop;
  addEventListener('pagehide',leave);
  timer = setInterval(check,750);
  check();
})();
