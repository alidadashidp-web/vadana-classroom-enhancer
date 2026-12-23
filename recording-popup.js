(() => {
  const hint = document.querySelector('.recording-state');
  const feedback = document.querySelector('.recording-feedback');
  const mainButton = document.querySelector('.recording-action');
  const transcriptToggle = document.querySelector('.transcript-toggle');
  const transcriptState = document.querySelector('.transcript-state');
  const clock = document.querySelector('.recording-clock');
  const timer = clock.querySelector('time');
  const pause = document.querySelector('.recording-pause');
  const stop = document.querySelector('.recording-stop');
  const archive = document.querySelector('.recording-archive');
  const files = document.querySelector('.recording-files');
  const date = new Intl.DateTimeFormat('fa-IR',{dateStyle:'short',timeStyle:'short'});
  const reasons = {
    'room-left':'کلاس پایان یافت یا اتاق بسته شد.',
    'tab-closed':'تب کلاس بسته شد.',
    'capture-ended':'کروم اشتراک تب را پایان داد.',
    'capture-error':'ضبط این تب متوقف شد.',
    interrupted:'کروم یا افزونه بسته شد. بخش‌های ذخیره‌شده در دسترس‌اند.',
    storage:'فضای ذخیره‌سازی دچار خطا شد. بخش‌های ذخیره‌شده در دسترس‌اند.'
  };
  const transcripts = {
    working:'متن در حال آماده‌شدن است.',
    ready:'متن فارسی آماده است.',
    empty:'گفتار قابل‌تشخیص پیدا نشد.',
    failed:'متن‌نویسی با خطا روبه‌رو شد.',
    interrupted:'متن‌نویسی قطع شد.'
  };
  let state;
  let running = false;
  let checking = false;
  let revision = 0;
  let previousFiles;

  function say(text) {
    feedback.textContent = text;
    feedback.hidden = !text;
  }

  function button(label,action) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.addEventListener('click',action);
    return element;
  }

  function download(session,format) {
    return request({type:'vadanaRecordingDownload',id:session.id,format},'دانلود آغاز شد.');
  }

  function renderFile(session) {
    const row = document.createElement('li');
    const details = document.createElement('div');
    details.className = 'recording-file-details';
    const name = document.createElement('strong');
    name.textContent = session.title || 'جلسهٔ وادانا';
    const stamp = document.createElement('time');
    stamp.dateTime = new Date(session.started).toISOString();
    stamp.textContent = date.format(session.started);
    const note = document.createElement('span');
    note.className = 'recording-file-note';
    note.textContent = [reasons[session.reason],transcripts[session.transcript]].filter(Boolean).join(' ');
    const type = document.createElement('span');
    type.className = 'file-kind';
    type.textContent = session.kind === 'text' ? 'متن جلسه' : session.kind === 'video' ? 'ویدیو' : 'ضبط جلسه';
    details.append(name,type,stamp,note);
    const actions = document.createElement('div');
    actions.className = 'recording-file-actions';
    if (session.bytes) actions.append(button('دانلود ویدیو',() => download(session,'webm')));
    if (session.hasText) actions.append(button('دانلود متن جلسه',() => download(session,'txt')));
    if (session.transcript !== 'working') actions.append(button('حذف',() => {
      if (confirm('این مورد از فایل‌های جلسه حذف شود؟')) {
        request({type:'vadanaRecordingDelete',id:session.id},'فایل از افزونه حذف شد.');
      }
    }));
    row.append(details,actions);
    return row;
  }

  function updateClock() {
    const video = state?.video;
    if (!video || state.otherTab) return;
    const seconds = Math.floor((video.elapsed + (video.resumed === undefined ? 0 : Date.now() - video.resumed)) / 1000);
    const values = seconds >= 3600 ? [Math.floor(seconds / 3600),Math.floor(seconds / 60) % 60,seconds % 60] :
      [Math.floor(seconds / 60),seconds % 60];
    timer.textContent = values.map(value => String(value).padStart(2,'0')).join(':');
    timer.dateTime = 'PT' + seconds + 'S';
  }

  function render(next) {
    state = next;
    const {video,otherTab,phase,wantText,wantVideo} = state;
    const waiting = phase === 'waiting' || phase === 'arming';
    const videoVisible = Boolean(video && !otherTab);
    const blocked = running || otherTab || phase === 'stopping';
    transcriptToggle.setAttribute('aria-checked',String(wantText && !otherTab));
    transcriptToggle.disabled = blocked;
    transcriptState.textContent = otherTab ? 'در تب دیگری فعال است' : wantText ?
      waiting ? 'در انتظار ورود به کلاس' : 'روشن' : 'خاموش';
    hint.textContent = otherTab ? 'کنترل ضبط در تب کلاس در دسترس است.' :
      video?.phase === 'recording' ? 'در حال ضبط تصویر و صدای تب' : video?.phase === 'paused' ? 'ضبط در مکث است' :
        video?.phase === 'stopping' ? 'در حال ذخیرهٔ ویدیو…' : waiting && wantVideo ? 'ضبط با ورود به کلاس شروع می‌شود.' : 'آمادهٔ ضبط';
    if (state.error === 'wait-expired') hint.textContent = 'اتاق کلاس باز نشد. تب کلاس را دوباره انتخاب کن.';
    if (state.error === 'storage') hint.textContent = 'ذخیرهٔ ویدیو با خطا روبه‌رو شد.';
    clock.hidden = !videoVisible;
    clock.dataset.phase = video?.phase || '';
    mainButton.hidden = videoVisible || (waiting && wantVideo);
    mainButton.disabled = blocked;
    pause.hidden = !videoVisible;
    pause.disabled = blocked || video?.phase === 'stopping';
    pause.querySelector('.pause-label').textContent = video?.phase === 'paused' ? 'ادامه' : 'مکث';
    stop.hidden = !videoVisible && !(waiting && wantVideo && !otherTab);
    stop.disabled = blocked || video?.phase === 'stopping';
    stop.lastChild.textContent = waiting ? 'لغو ضبط' : 'پایان ضبط';
    updateClock();

    const saved = state.sessions.filter(session => session.status === 'stopped');
    const snapshot = JSON.stringify(saved);
    if (snapshot !== previousFiles) {
      files.replaceChildren(...saved.map(renderFile));
      archive.hidden = !saved.length;
      previousFiles = snapshot;
    }
  }

  async function request(message,success) {
    const action = message.type !== 'vadanaRecordingStatus';
    if (running || (!action && checking)) return;
    if (action) {
      revision++;
      running = true;
      for (const control of [mainButton,transcriptToggle,pause,stop]) control.disabled = true;
      say('');
    } else {
      checking = true;
    }
    const version = revision;
    try {
      const next = await chrome.runtime.sendMessage(message);
      if (!next || next.requestError) throw new Error('Recorder unavailable');
      if (action) running = false;
      if (version === revision) render(next);
      if (success) say(success);
    } catch {
      if (action) {
        running = false;
        if (state) render(state);
        say('این کار انجام نشد. افزونه را از نوار کروم در همان تب کلاس باز کن.');
      }
    } finally {
      if (!action) checking = false;
    }
  }

  function control(feature,action) {
    request({type:'vadanaCaptureControl',feature,action});
  }

  transcriptToggle.addEventListener('click',() => control('text',state?.wantText ? 'stop' : 'start'));
  mainButton.addEventListener('click',() => control('video','start'));
  pause.addEventListener('click',() => control('video',state?.video?.phase === 'paused' ? 'resume' : 'pause'));
  stop.addEventListener('click',() => control('video','stop'));
  chrome.runtime.onMessage.addListener(message => {
    if (message?.type === 'vadanaRecorderChanged') request({type:'vadanaRecordingStatus'});
  });
  request({type:'vadanaRecordingStatus'});
  setInterval(() => request({type:'vadanaRecordingStatus'}),1200);
  setInterval(updateClock,250);
})();
