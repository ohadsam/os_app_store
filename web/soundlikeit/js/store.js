// The library lives only in this browser: IndexedDB for songs, playlists and audio files, localStorage for small preferences. Nothing is sent anywhere.
const DB = 'soundlikeit-web';
let dbp;
function open() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('songs', { keyPath: 'id' }); d.createObjectStore('playlists', { keyPath: 'id' }); d.createObjectStore('blobs'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(store, mode, fn) {
  const d = await open();
  return new Promise((res, rej) => { const t = d.transaction(store, mode); const out = fn(t.objectStore(store)); t.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
}
export const db = {
  all: (store) => tx(store, 'readonly', (s) => s.getAll()),
  put: (store, v, key) => tx(store, 'readwrite', (s) => (key === undefined ? s.put(v) : s.put(v, key))),
  putMany: (store, vs) => tx(store, 'readwrite', (s) => { vs.forEach((v) => s.put(v)); }),
  del: (store, key) => tx(store, 'readwrite', (s) => s.delete(key)),
  get: (store, key) => tx(store, 'readonly', (s) => s.get(key)),
  clear: async () => { for (const s of ['songs', 'playlists', 'blobs']) await tx(s, 'readwrite', (o) => o.clear()); },
};
export const prefs = {
  get(k, d) { try { const v = localStorage.getItem('slw.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('slw.' + k, JSON.stringify(v)); } catch { /* private mode: keep going without saving */ } },
};
