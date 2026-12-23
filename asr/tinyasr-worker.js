// Uses the single-threaded WebAssembly ABI documented by the upstream TinyASR web demo.
// SPDX-License-Identifier: GPL-3.0-or-later
let api;
let model;
let session;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function put(bytes) {
  const pointer = api.tinyasr_alloc(bytes.byteLength);
  if (!pointer) throw new Error('TinyASR could not allocate memory');
  new Uint8Array(api.memory.buffer,pointer,bytes.byteLength).set(bytes);
  return pointer;
}

function readString(pointer) {
  if (!pointer) return '';
  const memory = new Uint8Array(api.memory.buffer);
  return decoder.decode(memory.subarray(pointer,memory.indexOf(0,pointer)));
}

async function unpack(name) {
  const response = await fetch(name);
  if (!response.ok) throw new Error('TinyASR asset unavailable: ' + name);
  return new Uint8Array(await new Response(
    response.body.pipeThrough(new DecompressionStream('gzip'))
  ).arrayBuffer());
}

async function load() {
  const wasm = fetch('tinyasr.wasm').then(response => response.arrayBuffer());
  const [binary,weights,vad] = await Promise.all([wasm,unpack('fa.tzf.gz'),unpack('silero_vad.onnx.gz')]);
  const {instance} = await WebAssembly.instantiate(binary,{env:{now:() => performance.now() / 1000}});
  api = instance.exports;
  const weightsPointer = put(weights);
  const vadPointer = put(vad);
  const errorPointer = put(new Uint8Array(512));
  try {
    model = api.tinyasr_load(weightsPointer,weights.length,vadPointer,vad.length,errorPointer,512);
    if (!model) throw new Error(readString(errorPointer) || 'TinyASR model could not start');
  } finally {
    api.tinyasr_dealloc(weightsPointer,weights.length);
    api.tinyasr_dealloc(vadPointer,vad.length);
    api.tinyasr_dealloc(errorPointer,512);
  }
  const language = encoder.encode('fa\0');
  const pointer = put(language);
  try {
    session = api.tinyasr_session_new(model,pointer,pointer,api.tinyasr_clock(),1,0);
    if (!session) throw new Error('TinyASR session could not start');
  } finally {
    api.tinyasr_dealloc(pointer,language.length);
  }
}

function makeText(words) {
  return words.map((word,index) =>
    (index && !word.join && !word.text.startsWith('\n') ? ' ' : '') + word.text
  ).join('').trim();
}

function splitSpeech(words) {
  const segments = [];
  let paragraph = [];
  const minute = word => Math.floor(Math.max(0,Number(word.start) || 0) / 60);
  function finish() {
    if (!paragraph.length) return;
    const text = makeText(paragraph);
    if (text) segments.push({minute:minute(paragraph[0]),text});
    paragraph = [];
  }
  for (const word of words) {
    const previous = paragraph.at(-1);
    if (previous && (minute(word) > minute(paragraph[0]) || word.start - previous.end >= 1.15 ||
        paragraph.length >= 26)) finish();
    paragraph.push(word);
    if (/[؟?!！。…]$|[.](?:[»”"')])?$|\n$/.test(word.text)) finish();
  }
  finish();
  return segments;
}

function publish(pointer) {
  for (const event of JSON.parse(readString(pointer) || '[]')) {
    if (event.type === 'commit') {
      postMessage({type:'text',segments:splitSpeech(event.words)});
    } else if (event.type === 'partial') {
      postMessage({type:'draft',text:makeText([...event.open,...event.tail])});
    }
  }
}

let queue = Promise.resolve();
self.onmessage = ({data}) => {
  // Audio messages sent during model initialization retain their original order.
  queue = queue.then(async () => {
    if (data.type === 'start') {
      await load();
      postMessage({type:'ready'});
    } else if (data.type === 'audio' && session) {
      const pcm = data.pcm;
      const pointer = put(new Uint8Array(pcm.buffer,pcm.byteOffset,pcm.byteLength));
      try {
        publish(api.tinyasr_session_push(session,pointer,pcm.length));
      } finally {
        api.tinyasr_dealloc(pointer,pcm.byteLength);
      }
    } else if (data.type === 'stop') {
      if (session) {
        publish(api.tinyasr_session_finish(session));
        api.tinyasr_session_free(session);
        session = 0;
      }
      postMessage({type:'done'});
    }
  }).catch(error => {
    postMessage({type:'error',message:error.message});
    self.close();
  });
};
