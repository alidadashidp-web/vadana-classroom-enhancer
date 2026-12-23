import {recordings} from './recording-db.js';

let current;
let lastError = '';
let lastCaptionRoom;
const urls = new Set();
const recovered = recordings.list().then(async sessions => {
  for (const session of sessions) {
    if (session.status === 'recording' || session.status === 'stopping' || session.transcript === 'working') {
      session.status = 'stopped';
      session.reason = 'interrupted';
      if (session.transcript === 'working') session.transcript = 'interrupted';
      session.hasText = Boolean(await recordings.hasCaptions(session.id));
      await recordings.save(session);
    }
  }
});

function changed() {
  chrome.runtime.sendMessage({type:'vadanaRecorderChanged'}).catch(() => {});
}

function releaseCapture(state) {
  clearTimeout(state.expiry);
  state.stream?.getTracks().forEach(track => track.stop());
  state.output?.close().catch(() => {});
}

async function arm({streamId,tabId,feature}) {
  if (current) return;
  lastError = '';
  const state = {tabId,phase:'arming',wantText:feature === 'text',wantVideo:feature === 'video'};
  current = state;
  try {
    const mandatory = {chromeMediaSource:'tab',chromeMediaSourceId:streamId};
    const stream = await navigator.mediaDevices.getUserMedia({video:{mandatory},audio:{mandatory}});
    if (current !== state) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    state.stream = stream;
    for (const track of stream.getVideoTracks()) track.enabled = false;
    for (const track of stream.getTracks()) {
      track.addEventListener('ended',() => stop('capture-ended',tabId),{once:true});
    }
    state.output = new AudioContext();
    state.source = state.output.createMediaStreamSource(stream);
    state.source.connect(state.output.destination);
    state.pcmModule = state.output.audioWorklet.addModule('asr/pcm.js');
    state.pcmModule.catch(console.warn);
    state.output.resume().catch(console.warn);
    state.phase = 'waiting';
    state.expiry = setTimeout(() => stop('wait-expired',tabId),600000);
    changed();
  } catch (error) {
    releaseCapture(state);
    if (current === state) {
      lastError = 'capture';
      current = undefined;
      changed();
    }
    throw error;
  }
}

function openTranscript(state) {
  const session = state.session;
  const worker = new Worker('asr/tinyasr-worker.js');
  const audio = state.output;
  let finish;
  let error;
  let pending = Promise.resolve();
  let paragraphs = 0;
  let flush;
  let worklet;
  let closingAudio;
  const completed = new Promise(resolve => { finish = resolve; });

  function fail(problem) {
    error = problem;
    state.transcript = 'failed';
    state.draft = '';
    finish();
    flush?.();
    worker.terminate();
    worklet?.disconnect();
  }

  worker.onmessage = ({data}) => {
    if (data.type === 'draft') {
      state.draft = data.text;
    } else if (data.type === 'text') {
      state.draft = '';
      const index = paragraphs;
      paragraphs += data.segments.length;
      pending = pending.then(() => recordings.addText(session.id,index,data.segments));
      pending.catch(fail);
    } else if (data.type === 'ready') {
      state.transcript = 'listening';
    } else if (data.type === 'done') {
      state.draft = '';
      finish();
    } else if (data.type === 'error') {
      fail(data.message);
    }
  };
  worker.onerror = event => fail(event.message || 'TinyASR worker failed');
  worker.postMessage({type:'start'});

  function flushAudio() {
    if (!worklet || audio.state !== 'running') return Promise.resolve();
    return new Promise(resolve => {
      const timeout = setTimeout(resolve,2000);
      flush = () => { clearTimeout(timeout); resolve(); };
      worklet.port.postMessage({flush:true});
    });
  }

  const attached = state.pcmModule.then(() => {
    if (error || state.closed) return;
    worklet = new AudioWorkletNode(audio,'vadana-pcm');
    worklet.port.onmessage = ({data}) => {
      if (data.done) flush?.();
      if (data.pcm && !error) worker.postMessage({type:'audio',pcm:data.pcm},[data.pcm.buffer]);
    };
    state.source.connect(worklet).connect(audio.destination);
    return audio.resume();
  }).catch(fail);

  return {
    closeAudio() {
      closingAudio ??= flushAudio().then(() => worklet?.disconnect());
      return closingAudio;
    },
    async finish() {
      let timeout;
      try {
        await attached;
        if (!error) worker.postMessage({type:'stop'});
        await Promise.race([completed,new Promise(resolve => {
          timeout = setTimeout(() => { error = 'TinyASR finalization timed out'; resolve(); },120000);
        })]);
        await pending;
      } catch (problem) {
        error = problem;
      } finally {
        clearTimeout(timeout);
        worker.terminate();
      }
      if (error) console.warn('Vadana transcription:',error);
      return {transcript:error ? 'failed' : paragraphs ? 'ready' : 'empty',hasText:Boolean(await recordings.hasCaptions(session.id))};
    }
  };
}

function newSession(state,kind) {
  return {
    id:crypto.randomUUID(),title:state.title,started:Date.now(),kind,status:'recording',
    bytes:0,transcript:kind === 'text' ? 'working' : undefined
  };
}

async function startText(state) {
  if (state.text && !state.text.closed) return;
  const text = {
    tabId:state.tabId,frameId:state.frameId,documentId:state.documentId,
    output:state.output,source:state.source,pcmModule:state.pcmModule,
    session:newSession(state,'text'),transcript:'loading'
  };
  state.text = lastCaptionRoom = text;
  text.saved = recordings.save(text.session);
  try {
    text.speech = openTranscript(text);
    await text.saved;
  } catch (error) {
    text.transcript = 'failed';
    console.warn('Vadana transcription:',error);
  }
  changed();
}

function finishText(state,reason) {
  const text = state.text;
  if (!text) return;
  if (text.finishing) return text.finishing;
  text.closed = true;
  if (text.transcript !== 'failed') text.transcript = 'finishing';
  text.finishing = (async () => {
    try {
      await text.speech?.closeAudio();
      await text.saved;
      Object.assign(text.session,{status:'stopped',reason,ended:Date.now()});
      await recordings.save(text.session);
      changed();
      const result = text.speech ? await text.speech.finish() : {transcript:'failed',hasText:false};
      Object.assign(text.session,result);
      text.transcript = result.transcript;
      await recordings.save(text.session);
    } catch (error) {
      text.transcript = 'failed';
      console.warn('Vadana transcription finalization:',error);
      text.speech?.finish().catch(console.warn);
    } finally {
      if (state.text === text) state.text = undefined;
      changed();
    }
  })();
  return text.finishing;
}

async function startVideo(state) {
  if (state.video) return;
  const session = newSession(state,'video');
  const mimeType = ['video/webm;codecs=vp8,opus','video/webm'].find(type => MediaRecorder.isTypeSupported(type));
  for (const track of state.stream.getVideoTracks()) track.enabled = true;
  let recorder;
  try {
    recorder = new MediaRecorder(state.stream,{mimeType,videoBitsPerSecond:2500000});
    recorder.start(1500);
  } catch (error) {
    state.wantVideo = false;
    for (const track of state.stream.getVideoTracks()) track.enabled = false;
    throw error;
  }
  let resolveStop;
  const video = {
    session,recorder,index:0,elapsed:0,resumed:Date.now(),
    done:new Promise(resolve => { resolveStop = resolve; }),writes:recordings.save(session)
  };
  state.video = video;
  video.writes.catch(() => finishVideo(state,'storage'));
  recorder.ondataavailable = ({data}) => {
    if (!data.size) return;
    session.bytes += data.size;
    const snapshot = {...session};
    const index = video.index++;
    video.writes = video.writes.then(() => recordings.addVideo(snapshot,session.id,index,data));
    video.writes.catch(() => finishVideo(state,'storage'));
  };
  recorder.onstop = () => {
    resolveStop();
    finishVideo(state,'capture-ended');
  };
  recorder.onerror = () => finishVideo(state,'capture-error');
  changed();
}

function finishVideo(state,reason) {
  const video = state.video;
  if (!video) return;
  if (video.finishing) return video.finishing;
  state.wantVideo = false;
  const {recorder,session} = video;
  const ended = Date.now();
  if (video.resumed !== undefined) {
    video.elapsed += ended - video.resumed;
    video.resumed = undefined;
  }
  video.finishing = Promise.resolve().then(async () => {
    try {
      if (recorder.state !== 'inactive') recorder.stop();
      await video.done;
      try {
        await video.writes;
      } catch (error) {
        const saved = (await recordings.list()).find(item => item.id === session.id);
        session.bytes = saved?.bytes ?? 0;
        reason = 'storage';
        console.warn('Vadana video storage:',error);
      }
      Object.assign(session,{ended,reason,status:'stopped'});
      await recordings.save(session);
    } catch (error) {
      lastError = 'storage';
      console.warn('Vadana video finalization:',error);
    } finally {
      for (const track of state.stream.getVideoTracks()) track.enabled = false;
      state.video = undefined;
      changed();
      stopWhenIdle(state);
    }
  });
  changed();
  return video.finishing;
}

async function start({tabId,documentId,frameId,title}) {
  const state = current;
  if (state?.phase !== 'waiting' || state.tabId !== tabId) return;
  Object.assign(state,{phase:'room',documentId,frameId,title});
  clearTimeout(state.expiry);
  if (state.wantText) await startText(state);
  if (state.wantVideo) {
    try {
      await startVideo(state);
    } catch (error) {
      lastError = 'capture';
      console.warn(error);
      stopWhenIdle(state);
    }
  }
  changed();
}

function stopWhenIdle(state) {
  if (!state.wantText && !state.wantVideo && !state.video && state.phase !== 'stopping') {
    stop('manual',state.tabId).catch(console.warn);
  }
}

async function control({tabId,feature,action}) {
  const state = current;
  if (!state || state.tabId !== tabId || state.phase === 'stopping') return;
  if (feature === 'text') {
    state.wantText = action === 'start';
    if (state.phase === 'room' && state.wantText) await startText(state);
    if (!state.wantText) {
      if (state.wantVideo || state.video) finishText(state,'manual');
      else stopWhenIdle(state);
    }
  } else if (action === 'start') {
    state.wantVideo = true;
    if (state.phase === 'room') await startVideo(state);
  } else if (action === 'stop') {
    state.wantVideo = false;
    if (state.video) finishVideo(state,'manual');
    else stopWhenIdle(state);
  } else if (state.video && !state.video.finishing) {
    const video = state.video;
    if (action === 'pause' && video.recorder.state === 'recording') {
      video.recorder.pause();
      video.elapsed += Date.now() - video.resumed;
      video.resumed = undefined;
    } else if (action === 'resume' && video.recorder.state === 'paused') {
      video.recorder.resume();
      video.resumed = Date.now();
    }
  }
  changed();
}

async function stop(reason,tabId,documentId) {
  const state = current;
  if (!state || (tabId !== undefined && tabId !== state.tabId) ||
      (documentId && state.documentId !== documentId) || state.phase === 'stopping') return;
  if (reason === 'wait-expired') lastError = reason;
  state.phase = 'stopping';
  changed();
  try {
    const video = finishVideo(state,reason);
    const text = state.text;
    const transcript = finishText(state,reason);
    await text?.speech?.closeAudio();
    await video;
    releaseCapture(state);
    // Keep the text worker draining while an unrelated new room can start.
    transcript?.catch(console.warn);
  } finally {
    releaseCapture(state);
    if (current === state) current = undefined;
    changed();
  }
}

async function status() {
  const sessions = (await recordings.list()).sort((a,b) => b.started - a.started);
  const video = current?.video;
  return {
    phase:current?.phase ?? 'idle',tabId:current?.tabId,frameId:current?.frameId,
    wantText:current?.wantText ?? false,wantVideo:current?.wantVideo ?? false,
    video:video ? {
      phase:video.finishing ? 'stopping' : video.recorder.state,
      elapsed:video.elapsed,resumed:video.resumed
    } : undefined,
    error:lastError,sessions
  };
}

async function captions({tabId,frameId,documentId,id,after}) {
  const state = lastCaptionRoom;
  if (!state?.session || state.tabId !== tabId || state.frameId !== frameId || state.documentId !== documentId) {
    return {status:current?.tabId === tabId && current.phase === 'waiting' ? 'waiting' : 'idle',segments:[]};
  }
  const sessionId = state.session.id;
  const offset = sessionId === id && Number.isSafeInteger(after) && after >= -1 ? after : -1;
  return {
    id:sessionId,segments:await recordings.readCaptions(sessionId,offset),
    draft:state.draft ?? '',status:state.transcript
  };
}

async function makeDownload(id,format) {
  const session = (await recordings.list()).find(item => item.id === id);
  if (!session || session.status !== 'stopped' || (format !== 'webm' && session.transcript === 'working')) {
    throw new Error('Session file is not ready');
  }
  const video = format === 'webm';
  const parts = await recordings.getFileParts(id,video ? 'video' : 'captions');
  if (!parts.length) throw new Error('No downloadable data');
  const transcript = [];
  let minute;
  if (!video) {
    for (const part of parts) {
      if (part.minute !== minute) {
        minute = part.minute;
        transcript.push('[' + String(minute).padStart(2,'0') + ':00]');
      }
      transcript.push(part.text);
    }
  }
  const blob = video ? new Blob(parts.map(part => part.data),{type:'video/webm'}) :
    new Blob(['\uFEFF',transcript.join('\n\n'),'\n'],{type:'text/plain;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  urls.add(url);
  const stamp = new Date(session.started).toISOString().replaceAll(':','-').slice(0,19);
  return {url,filename:'Vadana-' + stamp + (video ? '.webm' : '.txt')};
}

chrome.runtime.onMessage.addListener((message,sender,respond) => {
  if (message?.target !== 'vadana-offscreen' || sender.id !== chrome.runtime.id || sender.tab) return;
  (async () => {
    await recovered;
    switch (message.command) {
      case 'arm': await arm(message); break;
      case 'start': await start(message); break;
      case 'control': await control(message); break;
      case 'stop': stop(message.reason,message.tabId,message.documentId).catch(console.warn); break;
      case 'export': return makeDownload(message.id,message.format);
      case 'captions': return captions(message);
      case 'release':
        if (urls.delete(message.url)) URL.revokeObjectURL(message.url);
        break;
      case 'delete':
        if ((await recordings.list()).some(session => session.id === message.id &&
            (session.status !== 'stopped' || session.transcript === 'working'))) {
          throw new Error('Session file is still open');
        }
        await recordings.remove(message.id);
        if (lastCaptionRoom?.session.id === message.id) lastCaptionRoom = undefined;
        break;
    }
    return status();
  })().then(result => respond({result}),error => respond({error:error.message}));
  return true;
});
