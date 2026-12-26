/* Browser storage. Small settings go in localStorage and hold no customer text. Saved analyses go in
   IndexedDB, encrypted with AES-GCM and a key that scripts can't export. Nothing leaves the browser. */
(function (root) {
  const PREFS = 'signaldesk.prefs';
  let memory = {};

  function prefs() {
    try { const v = JSON.parse(localStorage.getItem(PREFS)); return v && typeof v === 'object' ? v : { ...memory }; }
    catch { return { ...memory }; }
  }
  function setPrefs(change) {
    memory = { ...prefs(), ...change };
    try { localStorage.setItem(PREFS, JSON.stringify(memory)); } catch { /* blocked storage: keep it for this visit */ }
  }

  const done = tx => new Promise((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = tx.onerror = () => reject(tx.error); });
  const wrap = request => new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
  let opening;
  const open = () => opening ||= new Promise((resolve, reject) => {
    const request = indexedDB.open('signaldesk', 1);
    request.onupgradeneeded = () => { request.result.createObjectStore('keys'); request.result.createObjectStore('analyses', { keyPath: 'id' }); };
    request.onsuccess = () => { request.result.onclose = () => { opening = undefined; }; resolve(request.result); };
    request.onerror = () => { opening = undefined; reject(request.error); };
  });
  const table = async (name, mode) => (await open()).transaction(name, mode).objectStore(name);

  /* Read every time, never cached: another tab may have deleted the data and made a new key. */
  async function key() {
    const existing = await wrap((await table('keys', 'readonly')).get('main'));
    if (existing) return existing;
    const fresh = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    try { await wrap((await table('keys', 'readwrite')).add(fresh, 'main')); return fresh; }
    catch { return wrap((await table('keys', 'readonly')).get('main')); } // another tab made the key first
  }

  const available = () => Boolean(root.indexedDB && root.crypto?.subtle);
  const bound = (id, at) => new TextEncoder().encode(id + '|' + at);

  async function save(record, plan) {
    const secret = await key(), iv = crypto.getRandomValues(new Uint8Array(12));
    const { id, at } = record;
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bound(id, at) }, secret, new TextEncoder().encode(JSON.stringify(record)));
    /* Count and write in one transaction, so two tabs can't both take the last place. Saved means on disk. */
    const store = await table('analyses', 'readwrite'), saved = done(store.transaction), existing = await wrap(store.getAllKeys());
    if (!existing.includes(id) && existing.length >= plan.maxSaved) throw new Error('full');
    store.put({ id, at, keep: plan.history, iv, data });
    await saved;
  }

  /* Deletes expired records, then returns the readable ones, newest first. A record keeps the longer of the
     plan it was saved on and today's plan, so a downgrade never deletes work early. */
  async function list(plan, now) {
    const rows = await wrap((await table('analyses', 'readonly')).getAll());
    const secret = await key(), out = [];
    let unreadable = 0;
    for (const row of rows) {
      if (row.at < now - Math.max(row.keep || 0, plan.history) * 864e5) { await remove(row.id); continue; }
      try { out.push(JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: row.iv, additionalData: bound(row.id, row.at) }, secret, row.data)))); }
      catch { unreadable++; }
    }
    return { records: out.sort((a, b) => b.at - a.at), unreadable };
  }
  async function remove(id) {
    const store = await table('analyses', 'readwrite');
    store.delete(id);
    await done(store.transaction);
  }

  async function wipe() {
    memory = {};
    try { localStorage.removeItem(PREFS); } catch { /* nothing stored */ }
    if (!available()) return;
    const tx = (await open()).transaction(['analyses', 'keys'], 'readwrite');
    tx.objectStore('analyses').clear();
    tx.objectStore('keys').clear();
    await done(tx);
  }

  root.SD_STORE = { prefs, setPrefs, available, save, list, remove, wipe };
})(self);
