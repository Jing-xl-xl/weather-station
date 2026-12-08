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
export { KEYS, LAST_SYNC_KEY };
