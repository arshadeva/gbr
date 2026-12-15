// Sistem simpan GBL27: tanpa batas slot, auto-save, backup/restore (file JSON)
const KEY = 'gbl27_data_v1';
const VERSION = 1;

function blank() { return { v: VERSION, saves: [], settings: {}, edits: { teamNames: {}, playerNames: {}, transfers: {}, looks: {} } }; }

let store = null;

export function loadStore() {
  if (store) return store;
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { /* abaikan */ }
  // cadangan internal Android (bertahan walau cache WebView dibersihkan)
  if (!raw && window.Android && window.Android.restore) { try { raw = window.Android.restore(); } catch (e) { raw = null; } }
  try { store = raw ? migrate(JSON.parse(raw)) : blank(); } catch (e) { store = blank(); }
  return store;
}

function migrate(s) {
  const b = blank();
  return { ...b, ...s, edits: { ...b.edits, ...(s.edits || {}) }, settings: { ...(s.settings || {}) }, saves: Array.isArray(s.saves) ? s.saves : [] };
}

export function persist() {
  const json = JSON.stringify(store);
  try { localStorage.setItem(KEY, json); } catch (e) { console.warn('localStorage penuh', e); }
  if (window.Android && window.Android.persist) { try { window.Android.persist(json); } catch (e) { /* abaikan */ } }
}

export function settings() { return loadStore().settings; }
export function setSetting(k, v) { loadStore().settings[k] = v; persist(); }

export function listSaves(mode) { return loadStore().saves.filter((s) => s.mode === mode).sort((a, b) => b.updated - a.updated); }
export function getSave(id) { return loadStore().saves.find((s) => s.id === id); }
export function createSave(mode, name, data) {
  const s = { id: 's' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), mode, name, created: Date.now(), updated: Date.now(), data };
  loadStore().saves.push(s); persist();
  return s;
}
export function writeSave(save) { save.updated = Date.now(); persist(); }
export function deleteSave(id) { const st = loadStore(); st.saves = st.saves.filter((s) => s.id !== id); persist(); }

export function exportBackup() {
  const json = JSON.stringify({ ...loadStore(), backupAt: new Date().toISOString(), game: 'GBL27' });
  const name = `GBL27_backup_${new Date().toISOString().slice(0, 10)}.json`;
  if (window.Android && window.Android.saveFile) {
    try { return { ok: true, where: window.Android.saveFile(name, json) }; } catch (e) { /* lanjut fallback */ }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  return { ok: true, where: name };
}

export function importBackup(text, mergeMode = 'merge') {
  const obj = JSON.parse(text);
  if (!obj || !Array.isArray(obj.saves)) throw new Error('File backup tidak valid');
  const incoming = migrate(obj);
  const st = loadStore();
  if (mergeMode === 'replace') { store = incoming; }
  else {
    for (const s of incoming.saves) if (!st.saves.find((x) => x.id === s.id)) st.saves.push(s);
    st.edits = { teamNames: { ...st.edits.teamNames, ...incoming.edits.teamNames }, playerNames: { ...st.edits.playerNames, ...incoming.edits.playerNames }, transfers: { ...st.edits.transfers, ...incoming.edits.transfers }, looks: { ...(st.edits.looks || {}), ...(incoming.edits.looks || {}) } };
    st.settings = { ...incoming.settings, ...st.settings };
  }
  persist();
  return incoming.saves.length;
}
