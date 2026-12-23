const roomScripts = ['font.js','localize.js','icons.js','shell.js','stream.js','panels.js','live-captions.js','room.js'];
importScripts('recording-controller.js');

async function inFrames(tabId,task) {
  try {
    return await chrome.scripting.executeScript({target:{tabId,allFrames:true},...task});
  } catch {
    return chrome.scripting.executeScript({target:{tabId},...task});
  }
}

async function currentStatus(tabId) {
  if (typeof tabId !== 'number') return {active:false,available:false};
  const frames = await inFrames(tabId,{
    func:() => globalThis.__vadampLayout?.probe() ?? null
  });
  return {active:frames.some(frame => frame.result?.active === true),available:true};
}

async function setClass(tabId,enabled) {
  if (typeof tabId !== 'number') return {active:false,available:false};
  const frames = await inFrames(tabId,{files:roomScripts});
  const match = frames
    .filter(frame => frame.result?.active || frame.result?.score > 0)
    .sort((a,b) => Number(b.result.active) - Number(a.result.active) || b.result.score - a.result.score)[0];
  if (!match) return {active:false,available:true,error:'no-room'};
  let active = match.result.active;
  if (active !== enabled) {
    const target = {tabId,frameIds:[match.frameId]};
    if (enabled && !match.result.styled) {
      await chrome.scripting.insertCSS({target,files:['native.css'],origin:'USER'});
    }
    const [reply] = await chrome.scripting.executeScript({
      target,
      func:() => globalThis.__vadampLayout.toggle()
    });
    active = reply.result === true;
  }
  if (tabId !== recordingBadgeTab) {
    await chrome.action.setBadgeText({tabId,text:active ? 'ON' : null});
    await chrome.action.setBadgeBackgroundColor({tabId,color:'#335d59'});
  }
  return {active,available:true};
}

chrome.runtime.onMessage.addListener((message,sender,respond) => {
  if (message?.type === 'vadampStudioOff' && typeof sender.tab?.id === 'number') {
    if (sender.tab.id !== recordingBadgeTab) chrome.action.setBadgeText({tabId:sender.tab.id,text:null});
    return;
  }
  if (sender.url !== chrome.runtime.getURL('popup.html') ||
      !['vadampStatus','vadampSetEnabled'].includes(message?.type)) return;
  (async () => {
    try {
      const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
      const result = message.type === 'vadampStatus' ? await currentStatus(tab?.id) :
        await setClass(tab?.id,message.enabled === true);
      if (message.type === 'vadampSetEnabled' && message.enabled && result.active) {
      const {vadanaAutoText} = await chrome.storage.local.get('vadanaAutoText');
      if (vadanaAutoText !== false) {
        await setCaptureFeature(tab.id,'text','start').catch(console.warn);
      }
    }
    respond(result);
    } catch {
      respond({active:false,available:false,error:'unavailable'});
    }
  })();
  return true;
});
