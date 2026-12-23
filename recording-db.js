const database = new Promise((resolve,reject) => {
  const request = indexedDB.open('vadana-recordings',1);
  request.onupgradeneeded = () => {
    const db = request.result;
    db.createObjectStore('sessions',{keyPath:'id'});
    for (const name of ['video','captions']) db.createObjectStore(name,{keyPath:['id','index']});
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

async function transaction(stores,mode,operation) {
  const db = await database;
  return new Promise((resolve,reject) => {
    const tx = db.transaction(stores,mode,mode === 'readwrite' ? {durability:'strict'} : {});
    const result = operation(tx);
    tx.oncomplete = () => resolve(result?.result);
    tx.onabort = () => reject(tx.error ?? new Error('Storage transaction aborted'));
  });
}

const sessionRange = id => IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]);

export const recordings = {
  list() {
    return transaction(['sessions'],'readonly',tx => tx.objectStore('sessions').getAll());
  },
  save(session) {
    return transaction(['sessions'],'readwrite',tx => tx.objectStore('sessions').put(session));
  },
  addVideo(session,id,index,data) {
    return transaction(['sessions','video'],'readwrite',tx => {
      tx.objectStore('video').add({id,index,data});
      tx.objectStore('sessions').put(session);
    });
  },
  addText(id,index,segments) {
    return transaction(['captions'],'readwrite',tx => {
      const captions = tx.objectStore('captions');
      for (const [offset,segment] of segments.entries()) captions.add({id,index:index + offset,...segment});
    });
  },
  readCaptions(id,after) {
    const range = IDBKeyRange.bound([id,after + 1],[id,Number.MAX_SAFE_INTEGER]);
    return transaction(['captions'],'readonly',tx => tx.objectStore('captions').getAll(range,200));
  },
  hasCaptions(id) {
    return transaction(['captions'],'readonly',tx => tx.objectStore('captions').count(sessionRange(id)));
  },
  getFileParts(id,store) {
    return transaction([store],'readonly',tx => tx.objectStore(store).getAll(sessionRange(id)));
  },
  remove(id) {
    return transaction(['sessions','video','captions'],'readwrite',tx => {
      tx.objectStore('sessions').delete(id);
      tx.objectStore('video').delete(sessionRange(id));
      tx.objectStore('captions').delete(sessionRange(id));
    });
  }
};
