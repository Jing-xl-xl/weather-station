const DB_NAME = 'weather-station-data';
const STORE = 'snapshots';
const DATA_STORES = ['entries', 'cards', 'modules', 'usage'];
const SNAPSHOT_KEY = 'current';
const LAST_SYNC_KEY = 'weather-station.last-sync.v1';
const KEYS = {
  entries: 'weather-station.moods.v1',
  cards: 'weather-station.cards.v1',
  modules: 'weather-station.scene-modules.v1',
  usage: 'weather-station.usage.v1',
};
const CURRENT_VIEW_KEY = 'weather-station.current-view.v1';
const CURRENT_VIEW_VERSION = 1;

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      if (!db.objectStoreNames.contains('entries')) db.createObjectStore('entries', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('cards')) db.createObjectStore('cards', { keyPath: 'cardId' });
      if (!db.objectStoreNames.contains('modules')) db.createObjectStore('modules', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('usage')) db.createObjectStore('usage', { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('IndexedDB blocked'));
  });
}
function readValue(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}
function writeValue(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}
export function currentSnapshot() {
  return {
    format: 'weather-station-data',
    version: 1,
    savedAt: Date.now(),
    entries: readValue(KEYS.entries) || [],
    cards: readValue(KEYS.cards) || {},
    modules: readValue(KEYS.modules) || {},
    usage: readValue(KEYS.usage) || [],
  };
}
export async function persistSnapshot() {
  if (!('indexedDB' in window)) return;
  const db = await openDB();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction([STORE, ...DATA_STORES], 'readwrite');
      const snapshot = currentSnapshot();
      localStorage.setItem(LAST_SYNC_KEY, String(snapshot.savedAt));
      tx.objectStore(STORE).put(snapshot, SNAPSHOT_KEY);
      const entries = tx.objectStore('entries');
      entries.clear();
      for (const entry of snapshot.entries) entries.put(entry);
      const cards = tx.objectStore('cards');
      cards.clear();
      for (const [cardId, unlock] of Object.entries(snapshot.cards || {})) cards.put({ ...unlock, cardId });
      const modules = tx.objectStore('modules');
      modules.clear();
      for (const [sceneId, items] of Object.entries(snapshot.modules || {})) {
        for (const item of items) modules.put({ key: `${sceneId}:${item.slot}`, sceneId, slot: item.slot, componentId: item.id });
      }
      const usage = tx.objectStore('usage');
      usage.clear();
      for (const event of snapshot.usage || []) usage.put(event);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function loadSnapshot() {
  if (!('indexedDB' in window)) return null;
  const db = await openDB();
  try {
    const snapshot = await new Promise((resolve, reject) => {
      const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(SNAPSHOT_KEY);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
    if (snapshot) return snapshot;
    const entries = await new Promise((resolve, reject) => {
      const request = db.transaction('entries', 'readonly').objectStore('entries').getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
    if (!entries.length) return null;
    const cards = await new Promise((resolve, reject) => {
      const request = db.transaction('cards', 'readonly').objectStore('cards').getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
    const modules = await new Promise((resolve, reject) => {
      const request = db.transaction('modules', 'readonly').objectStore('modules').getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
    const usage = await new Promise((resolve, reject) => {
      const request = db.transaction('usage', 'readonly').objectStore('usage').getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
    const moduleMap = {};
    for (const item of modules) {
      if (!moduleMap[item.sceneId]) moduleMap[item.sceneId] = [];
      moduleMap[item.sceneId].push({ id: item.componentId, slot: item.slot });
    }
    return {
      format: 'weather-station-data', version: 1, savedAt: Date.now(),
      entries,
      cards: Object.fromEntries(cards.map((item) => [item.cardId, item])),
      modules: moduleMap,
      usage,
    };
  } finally {
    db.close();
  }
}
export async function hydratePrimaryData() {
  try {
    const hasLocal = Boolean(localStorage.getItem(KEYS.entries));
    if (hasLocal) {
      persistSnapshot().catch(() => {});
      return 'localStorage';
    }
    const snapshot = await Promise.race([
      loadSnapshot(),
      new Promise((resolve) => setTimeout(() => resolve(null), 900)),
    ]);
    const localLast = Number(localStorage.getItem(LAST_SYNC_KEY) || 0);
    const snapshotHasData = Boolean(snapshot && Array.isArray(snapshot.entries) && snapshot.entries.length);
    if (snapshotHasData && (!hasLocal || snapshot.savedAt >= localLast)) {
      writeValue(KEYS.entries, snapshot.entries || []);
      writeValue(KEYS.cards, snapshot.cards || {});
      writeValue(KEYS.modules, snapshot.modules || {});
      writeValue(KEYS.usage, snapshot.usage || []);
      localStorage.setItem(LAST_SYNC_KEY, String(snapshot.savedAt || Date.now()));
      return 'indexeddb';
    }
    if (hasLocal) {
      persistSnapshot().catch(() => {});
      return 'localStorage';
    }
  } catch (error) {
    // Keep localStorage as the fallback when IndexedDB is unavailable.
  }
  return 'localStorage';
}
export async function requestPersistentStorage() {
  if (!navigator.storage?.persist) return 'unsupported';
  try {
    const already = await navigator.storage.persisted();
    if (already) return 'persisted';
    return (await navigator.storage.persist()) ? 'granted' : 'denied';
  } catch (e) { return 'error'; }
}

// Versioned "current view" snapshot: restores the observatory state after reload.
// Kept out of the entries/cards/modules/usage stores and the backup payload on purpose.
export function validateCurrentView(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.version !== CURRENT_VIEW_VERSION) return null;
  const timeMinutes = Number(raw.timeMinutes);
  if (typeof raw.sceneId !== 'string' || !raw.sceneId) return null;
  if (typeof raw.weather !== 'string' || !raw.weather) return null;
  if (typeof raw.timePhase !== 'string' || !raw.timePhase) return null;
  if (raw.timeMode !== 'auto' && raw.timeMode !== 'manual') return null;
  if (!Number.isFinite(timeMinutes) || timeMinutes < 0 || timeMinutes > 1439) return null;
  if (!raw.controls || typeof raw.controls !== 'object' || Array.isArray(raw.controls)) return null;
  return {
    version: CURRENT_VIEW_VERSION,
    savedAt: Number.isFinite(Number(raw.savedAt)) ? Number(raw.savedAt) : 0,
    entryId: typeof raw.entryId === 'string' ? raw.entryId : '',
    sceneId: raw.sceneId,
    weather: raw.weather,
    timeMinutes: Math.round(timeMinutes),
    timeMode: raw.timeMode,
    timePhase: raw.timePhase,
    controls: { ...raw.controls },
  };
}

export function saveCurrentView(view) {
  const payload = validateCurrentView({
    version: CURRENT_VIEW_VERSION,
    savedAt: Date.now(),
    entryId: typeof view?.entryId === 'string' ? view.entryId : '',
    sceneId: view?.sceneId,
    weather: view?.weather,
    timeMinutes: view?.timeMinutes,
    timeMode: view?.timeMode,
    timePhase: view?.timePhase,
    controls: view?.controls,
  });
  if (!payload) return false;
  try {
    localStorage.setItem(CURRENT_VIEW_KEY, JSON.stringify(payload));
    return true;
  } catch (e) {
    return false;
  }
}

export function loadCurrentView() {
  try {
    const raw = localStorage.getItem(CURRENT_VIEW_KEY);
    if (!raw) return null;
    return validateCurrentView(JSON.parse(raw));
  } catch (e) {
    return null;
  }
}

// T2: pure helpers for edit fidelity / return-to-today (no DOM).
export function timePhaseForMinutes(minutes) {
  const m = Number(minutes);
  if (!Number.isFinite(m)) return 'day';
  if (m >= 300 && m < 420) return 'dawn';
  if (m >= 420 && m < 1050) return 'day';
  if (m >= 1050 && m < 1170) return 'dusk';
  return 'night';
}

export function sameControls(a, b) {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  for (const key of keys) {
    if (Number(a?.[key]) !== Number(b?.[key])) return false;
  }
  return true;
}

export function viewFromEntry(entry) {
  if (!entry) return null;
  const timeMinutes = Number(entry.timeMinutes);
  return {
    version: CURRENT_VIEW_VERSION,
    savedAt: Date.now(),
    entryId: typeof entry.id === 'string' ? entry.id : '',
    sceneId: entry.sceneId,
    weather: entry.weather,
    timeMinutes: Number.isFinite(timeMinutes) ? timeMinutes : 720,
    timeMode: entry.timeMode === 'manual' ? 'manual' : 'auto',
    timePhase: typeof entry.timePhase === 'string' && entry.timePhase ? entry.timePhase : timePhaseForMinutes(timeMinutes),
    controls: entry.controls && typeof entry.controls === 'object' && !Array.isArray(entry.controls) ? { ...entry.controls } : {},
  };
}

// Identity fields (scene/weather/time/controls) survive an edit unless the user changed them.
export function editIdentityUnchanged(original, live) {
  if (!original) return false;
  return original.sceneId === live.sceneId
    && original.weather === live.weather
    && original.timeMinutes === live.timeMinutes
    && original.timeMode === live.timeMode
    && sameControls(original.workControls, live.controls);
}

export { KEYS, LAST_SYNC_KEY, CURRENT_VIEW_KEY, CURRENT_VIEW_VERSION };
