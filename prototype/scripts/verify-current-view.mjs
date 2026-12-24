// T1 verify: current-view snapshot save/load/validate (not part of the release bundle).
// Run: node scripts/verify-current-view.mjs
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
  clear: () => store.clear(),
};

const {
  saveCurrentView, loadCurrentView, validateCurrentView, CURRENT_VIEW_KEY, CURRENT_VIEW_VERSION,
} = await import('../src/storage.js');

const base = {
  entryId: 'mood-1',
  sceneId: 'tundra',
  weather: 'rain',
  timeMinutes: 1320,
  timeMode: 'manual',
  timePhase: 'night',
  controls: { rain: 0.9, wet: 0.7, wind: 0.3, mist: 0.2 },
};

// 1. round-trip
assert.equal(saveCurrentView(base), true, 'saveCurrentView accepts a valid view');
const loaded = loadCurrentView();
assert.ok(loaded, 'loadCurrentView returns the snapshot');
assert.equal(loaded.version, CURRENT_VIEW_VERSION);
assert.equal(loaded.sceneId, 'tundra');
assert.equal(loaded.weather, 'rain');
assert.equal(loaded.timeMinutes, 1320);
assert.equal(loaded.timeMode, 'manual');
assert.equal(loaded.timePhase, 'night');
assert.equal(loaded.entryId, 'mood-1');
assert.deepEqual(loaded.controls, base.controls);
assert.ok(Number.isFinite(loaded.savedAt) && loaded.savedAt > 0, 'savedAt is written');
assert.ok(store.has(CURRENT_VIEW_KEY), 'persisted under the versioned key');

// 2. missing key -> null
store.clear();
assert.equal(loadCurrentView(), null, 'no key -> null');

// 3. structural rejects
assert.equal(validateCurrentView(null), null);
assert.equal(validateCurrentView('x'), null);
assert.equal(validateCurrentView({ ...base, version: 2 }), null, 'future version rejected');
assert.equal(validateCurrentView({ ...base, sceneId: '' }), null, 'empty sceneId rejected');
assert.equal(validateCurrentView({ ...base, weather: '' }), null, 'empty weather rejected');
assert.equal(validateCurrentView({ ...base, timePhase: '' }), null, 'empty timePhase rejected');
assert.equal(validateCurrentView({ ...base, timeMode: 'autoish' }), null, 'bad timeMode rejected');
assert.equal(validateCurrentView({ ...base, timeMinutes: 'noon' }), null, 'NaN minutes rejected');
assert.equal(validateCurrentView({ ...base, timeMinutes: 1440 }), null, 'minutes>1439 rejected');
assert.equal(validateCurrentView({ ...base, timeMinutes: -1 }), null, 'minutes<0 rejected');
assert.equal(validateCurrentView({ ...base, controls: [] }), null, 'array controls rejected');
assert.equal(validateCurrentView({ ...base, controls: null }), null, 'null controls rejected');

// 4. saveCurrentView refuses invalid payloads and writes nothing
store.clear();
assert.equal(saveCurrentView({ ...base, sceneId: '' }), false);
assert.equal(saveCurrentView({ ...base, timeMinutes: Number.NaN }), false);
assert.equal(loadCurrentView(), null, 'nothing written for invalid payloads');

// 5. corrupted JSON -> null (verifiable / self-healing via re-save)
store.set(CURRENT_VIEW_KEY, '{not json');
assert.equal(loadCurrentView(), null, 'corrupt JSON -> null');
assert.equal(saveCurrentView(base), true);
assert.ok(loadCurrentView(), 're-save heals a corrupt snapshot');

// 6. migration-shaped view (entry fields) still round-trips
store.clear();
assert.equal(saveCurrentView({
  entryId: 'mood-2',
  sceneId: 'cloud',
  weather: 'classic',
  timeMinutes: 500,
  timeMode: 'auto',
  timePhase: 'dawn',
  controls: {},
}), true);
const migrated = loadCurrentView();
assert.equal(migrated.timeMode, 'auto');
assert.equal(migrated.timePhase, 'dawn');
assert.deepEqual(migrated.controls, {});

console.log('verify-current-view: all assertions passed');
