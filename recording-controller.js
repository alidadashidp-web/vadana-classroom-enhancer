const recorderPage = chrome.runtime.getURL('recorder.html');
let creatingRecorder;
let armingTab;
let recordingBadgeTab;
const restoredBadge = chrome.storage.session.get('vadanaRecordingTab').then(({vadanaRecordingTab}) => {
  recordingBadgeTab ??= vadanaRecordingTab;
});


async function recorder(command,details = {}) {
  const contexts = await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT'],documentUrls:[recorderPage]});
  if (!contexts.length) {
    if (!creatingRecorder) {
      creatingRecorder = chrome.offscreen.createDocument({
        url:'recorder.html',
        reasons:['USER_MEDIA','WORKERS','BLOBS'],
        justification:'Capture the user-selected classroom tab, transcribe locally and prepare file downloads.'
      }).finally(() => { creatingRecorder = undefined; });
    }
    await creatingRecorder;
  }
  const reply = await chrome.runtime.sendMessage({target:'vadana-offscreen',command,...details});
  if (!reply || reply.error) throw new Error(reply?.error || 'Recorder did not respond');
  return reply.result;
}

async function watchRoom(tabId) {
  await inFrames(tabId,{files:[...roomScripts,'recording-watch.js']});
}

async function removeWatch(tabId) {
  await inFrames(tabId,{func:() => globalThis.__vadanaRecordingWatch?.()}).catch(() => {});
}

async function updateRecordingBadge() {
  await restoredBadge;
  const state = await recorder('status');
  const label = state.video?.phase === 'recording' ? 'REC' : state.video?.phase === 'paused' ? 'Ⅱ' :
    state.phase === 'waiting' ? 'ARM' : state.wantText && state.phase === 'room' ? 'TXT' : '';
  const defaultLabel = label || (state.sessions.some(session => session.bytes || session.hasText) ? '↓' : '');
  await chrome.action.setBadgeBackgroundColor({color:state.video?.phase === 'recording' ? '#b5223e' : '#335d59'});
  await chrome.action.setBadgeText({text:defaultLabel});
  const previous = recordingBadgeTab;
  recordingBadgeTab = state.tabId;
  if (state.tabId !== previous) {
    if (state.tabId === undefined) await chrome.storage.session.remove('vadanaRecordingTab');
    else await chrome.storage.session.set({vadanaRecordingTab:state.tabId});
  }
  if (previous !== undefined && previous !== state.tabId) {
    const view = await currentStatus(previous).catch(() => null);
    await chrome.action.setBadgeBackgroundColor({tabId:previous,color:'#335d59'}).catch(() => {});
    await chrome.action.setBadgeText({tabId:previous,text:view?.active ? 'ON' : defaultLabel}).catch(() => {});
    await removeWatch(previous);
  }
  if (state.tabId !== undefined) {
    await chrome.action.setBadgeBackgroundColor({tabId:state.tabId,color:state.video?.phase === 'recording' ? '#b5223e' : '#335d59'}).catch(() => {});
    await chrome.action.setBadgeText({tabId:state.tabId,text:label || ''}).catch(() => {});
  }
  return state;
}

async function downloadRecording(id,format) {
  const {url,filename} = await recorder('export',{id,format});
  try {
    const downloadId = await chrome.downloads.download({url,filename,saveAs:false,conflictAction:'uniquify'});
    const [download] = await chrome.downloads.search({id:downloadId});
    if (download && download.state !== 'in_progress') await recorder('release',{url});
  } catch (error) {
    await recorder('release',{url});
    throw error;
  }
}

async function releaseDownload(id) {
  const [download] = await chrome.downloads.search({id});
  if (download?.url.startsWith('blob:' + chrome.runtime.getURL(''))) {
    await recorder('release',{url:download.url});
  }
}

chrome.downloads.onChanged.addListener(change => {
  if (['complete','interrupted'].includes(change.state?.current)) releaseDownload(change.id).catch(console.warn);
});

chrome.tabs.onRemoved.addListener(tabId => {
  // The capture track also ends if the browser closes its source tab.
  restoredBadge.then(() => {
    if (tabId === recordingBadgeTab || tabId === armingTab) return recorder('stop',{reason:'tab-closed',tabId});
  }).catch(console.warn);
});

chrome.tabs.onUpdated.addListener((tabId,change) => {
  if (!change.status && !change.url) return;
  (async () => {
    await restoredBadge;
    if (tabId !== recordingBadgeTab && tabId !== armingTab) return;
    const state = await recorder('status');
    if (state.tabId !== tabId) return;
    if (state.phase === 'room' && (change.status === 'loading' || change.url)) {
      await recorder('stop',{tabId,reason:'room-left'});
    } else if (state.phase === 'waiting' && change.status === 'complete') {
      await watchRoom(tabId).catch(() => {});
    }
  })().catch(console.warn);
});

async function setCaptureFeature(tabId,feature,action) {
  const state = await recorder('status');
  if (state.tabId === tabId && state.phase !== 'idle') {
    return recorder('control',{tabId,feature,action});
  }
  if (action !== 'start') return state;
  if (state.phase !== 'idle' || armingTab !== undefined) throw new Error('Another tab is using capture');
  armingTab = tabId;
  try {
    const streamId = await chrome.tabCapture.getMediaStreamId({targetTabId:tabId});
    await recorder('arm',{streamId,tabId,feature});
    recordingBadgeTab = tabId;
    await chrome.storage.session.set({vadanaRecordingTab:tabId});
    try {
      await watchRoom(tabId);
    } catch (error) {
      await recorder('stop',{reason:'unavailable',tabId});
      throw error;
    }
  } finally {
    armingTab = undefined;
  }
  return recorder('status');
}

chrome.runtime.onMessage.addListener((message,sender,respond) => {
  const type = message?.type;
  if (type === 'vadanaRecorderChanged' && sender.url === recorderPage) {
    updateRecordingBadge().catch(console.warn);
    return;
  }
  if (type === 'vadanaLiveCaptions' && typeof sender.tab?.id === 'number') {
    recorder('captions',{tabId:sender.tab.id,frameId:sender.frameId,documentId:sender.documentId,
      id:message.id,after:message.after}).then(respond,() => respond({status:'idle',segments:[]}));
    return true;
  }
  if (['vadanaRoomJoined','vadanaRoomLeft'].includes(type) && typeof sender.tab?.id === 'number') {
    (async () => {
      const tabId = sender.tab.id;
      const state = await recorder('status');
      if (state.tabId !== tabId) return {accepted:false};
      if (type === 'vadanaRoomLeft') {
        await recorder('stop',{tabId,documentId:sender.documentId,reason:'room-left'});
        return {accepted:true};
      }
      if (state.phase !== 'waiting') return {accepted:false};
      const next = await recorder('start',{tabId,documentId:sender.documentId,frameId:sender.frameId,title:message.title});
      return {accepted:next.phase === 'room' && next.frameId === sender.frameId};
    })().then(respond,error => { console.warn(error); respond({accepted:false}); });
    return true;
  }
  if (sender.url !== chrome.runtime.getURL('popup.html') || !['vadanaRecordingStatus','vadanaCaptureControl',
    'vadanaRecordingDownload','vadanaRecordingDelete'].includes(type)) return;
  (async () => {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    const tabId = tab?.id;
    if (type === 'vadanaCaptureControl') {
      const feature = message.feature;
      const action = message.action;
      if (typeof tabId !== 'number' || !['text','video'].includes(feature) ||
          !(feature === 'text' ? ['start','stop'] : ['start','stop','pause','resume']).includes(action)) {
        throw new Error('Invalid capture request');
      }
      await setCaptureFeature(tabId,feature,action);
      if (feature === 'text') await chrome.storage.local.set({vadanaAutoText:action === 'start'});
    } else if (type === 'vadanaRecordingDownload') {
      await downloadRecording(message.id,message.format);
    } else if (type === 'vadanaRecordingDelete') {
      await recorder('delete',{id:message.id});
    }
    const state = type === 'vadanaRecordingStatus' ? await recorder('status') : await updateRecordingBadge();
    return {...state,otherTab:state.tabId !== undefined && state.tabId !== tabId};
  })().then(respond,error => { console.warn(error); respond({requestError:true}); });
  return true;
});
