/* Data layer: IndexedDB, one atomic snapshot per commit */
window.DB = {
  open() { return new Promise((ok, no) => { const r = indexedDB.open('mizan', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); },
  async get() { const d = await this.open(); return new Promise((ok, no) => { const q = d.transaction('kv').objectStore('kv').get('state'); q.onsuccess = () => ok(q.result || null); q.onerror = () => no(q.error); }); },
  async set(s) { const d = await this.open(); return new Promise((ok, no) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(s, 'state'); t.oncomplete = ok; t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); }
};
