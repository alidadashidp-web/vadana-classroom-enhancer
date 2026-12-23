(() => {
  if (globalThis.VadanaLiveCaptions) return;

  const messages = {
    idle:'متن‌نویسی را از آیکون افزونه در نوار کروم روشن کن.',
    waiting:'با ورود به اتاق، متن‌نویسی شروع می‌شود.',
    loading:'مدل فارسی در حال آماده‌شدن است…',
    listening:'در انتظار گفتار کلاس…',
    ready:'متن جلسه آمادهٔ دانلود است.',
    finishing:'در حال تکمیل متن جلسه…',
    empty:'گفتار قابل‌تشخیص پیدا نشد.',
    failed:'متن‌نویسی متوقف شد. متن ذخیره‌شده همچنان قابل مرور است.'
  };

  function create(ui) {
    const panel = ui.find('#vadana-live-captions');
    const history = panel.querySelector('.captions-history');
    const transcript = panel.querySelector('.captions-text');
    const draft = panel.querySelector('.captions-draft');
    const notice = panel.querySelector('.captions-notice');
    const jump = panel.querySelector('.captions-jump');
    let follow = true;
    let polling = false;
    let disposed = false;
    let timer;
    let session;
    let after = -1;
    let group;
    let minute;

    function goLive() {
      follow = true;
      history.scrollTop = history.scrollHeight;
      jump.hidden = true;
    }

    function addSegment(segment) {
      if (segment.index <= after) return;
      if (minute !== segment.minute) {
        minute = segment.minute;
        group = document.createElement('section');
        const stamp = document.createElement('h3');
        stamp.dir = 'ltr';
        stamp.textContent = String(minute).padStart(2,'0') + ':00';
        stamp.setAttribute('aria-label','دقیقهٔ ' + minute.toLocaleString('fa-IR'));
        group.append(stamp);
        transcript.append(group);
      }
      const paragraph = document.createElement('p');
      paragraph.dir = 'auto';
      paragraph.textContent = segment.text;
      const looksLikeQuestion = /[؟?](?:[»”"')])?$/.test(segment.text.trim());
      const beginsWithQuestion = /^(آیا|چرا|چطور|چگونه|کدام|چه زمانی|چه کسی|چه چیزی)(?:\s|$)/.test(segment.text);
      paragraph.classList.toggle('captions-question',looksLikeQuestion || beginsWithQuestion);
      if (!looksLikeQuestion && beginsWithQuestion) paragraph.title = 'پرسش احتمالی';
      group.append(paragraph);
      after = segment.index;
    }

    async function refresh() {
      if (disposed || panel.hidden || polling) return;
      polling = true;
      try {
        const response = await globalThis.chrome?.runtime?.sendMessage({type:'vadanaLiveCaptions',id:session,after});
        if (!response || panel.hidden || disposed) return;
        if (response.id && session !== response.id) {
          session = response.id;
          after = -1;
          minute = undefined;
          transcript.replaceChildren();
          follow = true;
        }
        for (const segment of response.segments) addSegment(segment);
        const text = response.draft || '';
        if (draft.textContent !== text) draft.textContent = text;
        draft.hidden = !text;
        const message = messages[response.status] || messages.idle;
        notice.hidden = response.status === 'listening' && (after >= 0 || Boolean(text));
        notice.parentElement.hidden = notice.hidden;
        if (notice.textContent !== message) notice.textContent = message;
        if (follow) goLive();
      } catch {
        if (!disposed) notice.hidden = after >= 0;
      } finally {
        polling = false;
      }
    }

    function show(visible) {
      if (panel.hidden === !visible) return;
      panel.hidden = !visible;
      if (!visible) {
        clearInterval(timer);
        return;
      }
      if (follow) goLive();
      refresh();
      timer = setInterval(refresh,1000);
    }

    history.addEventListener('scroll',() => {
      follow = history.scrollHeight - history.clientHeight - history.scrollTop < 35;
      jump.hidden = follow;
    },{passive:true});
    jump.addEventListener('click',goLive);
    return {
      show,
      destroy() {
        disposed = true;
        clearInterval(timer);
      }
    };
  }
  globalThis.VadanaLiveCaptions = {create};
})();
