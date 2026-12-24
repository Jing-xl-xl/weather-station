// T2 verify: edit-fidelity helpers and return-to-today view shaping (not part of the release bundle).
// Run: node scripts/verify-edit-return.mjs
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
  clear: () => store.clear(),
};

const {
  timePhaseForMinutes, sameControls, viewFromEntry, editIdentityUnchanged,
  validateCurrentView, saveCurrentView, loadCurrentView,
} = await import('../src/storage.js');

// --- timePhaseForMinutes ---
assert.equal(timePhaseForMinutes(300), 'dawn');
assert.equal(timePhaseForMinutes(419), 'dawn');
assert.equal(timePhaseForMinutes(420), 'day');
assert.equal(timePhaseForMinutes(1049), 'day');
assert.equal(timePhaseForMinutes(1050), 'dusk');
assert.equal(timePhaseForMinutes(1169), 'dusk');
assert.equal(timePhaseForMinutes(1170), 'night');
assert.equal(timePhaseForMinutes(1320), 'night');
assert.equal(timePhaseForMinutes('noon'), 'day');

// --- sameControls ---
assert.equal(sameControls({ rain: 0.9, mist: 0.2 }, { rain: 0.9, mist: 0.2 }), true);
assert.equal(sameControls({ rain: 0.9 }, { rain: 0.9, mist: 0.2 }), false, 'partial vs full differs');
assert.equal(sameControls({ rain: 0.9 }, { rain: 0.91 }), false);
assert.equal(sameControls({}, {}), true);
assert.equal(sameControls(undefined, {}), true);

// --- editIdentityUnchanged ---
const original = {
  sceneId: 'tundra', weather: 'rain', timeMinutes: 1320, timeMode: 'manual',
  workControls: { rain: 0.9, wet: 0.75, wind: 0.3, mist: 0.25 },
};
const liveSame = { sceneId: 'tundra', weather: 'rain', timeMinutes: 1320, timeMode: 'manual', controls: { ...original.workControls } };
assert.equal(editIdentityUnchanged(original, liveSame), true, 'untouched edit keeps identity');
assert.equal(editIdentityUnchanged(original, { ...liveSame, sceneId: 'cloud' }), false, 'scene change detected');
assert.equal(editIdentityUnchanged(original, { ...liveSame, weather: 'snow' }), false, 'weather change detected');
assert.equal(editIdentityUnchanged(original, { ...liveSame, timeMinutes: 720 }), false, 'time change detected');
assert.equal(editIdentityUnchanged(original, { ...liveSame, timeMode: 'auto' }), false, 'timeMode change detected');
assert.equal(editIdentityUnchanged(original, { ...liveSame, controls: { ...original.workControls, rain: 0.5 } }), false, 'controls change detected');
assert.equal(editIdentityUnchanged(null, liveSame), false, 'no original (new record) -> false');

// --- viewFromEntry normalization + snapshot compatibility (return-to-today path) ---
const entry = {
  id: 'mood-42', sceneId: 'tundra', weather: 'rain',
  timeMinutes: 1320, timeMode: 'auto', timePhase: 'night',
  controls: { rain: 0.92, wet: 0.75, wind: 0.3, mist: 0.25 },
};
const view = viewFromEntry(entry);
assert.equal(view.entryId, 'mood-42');
assert.equal(view.timeMode, 'auto');
assert.equal(view.timePhase, 'night');
assert.deepEqual(view.controls, entry.controls);
assert.ok(validateCurrentView(view), 'viewFromEntry output passes snapshot validation');
assert.equal(saveCurrentView(view), true, 'return-to-today snapshot writes');
const reloaded = loadCurrentView();
assert.equal(reloaded.sceneId, 'tundra');
assert.equal(reloaded.weather, 'rain');
assert.equal(reloaded.timeMinutes, 1320);
assert.equal(reloaded.timeMode, 'auto');
assert.equal(reloaded.entryId, 'mood-42');

const legacy = viewFromEntry({ id: 'old-1', sceneId: 'cloud', weather: 'classic' });
assert.equal(legacy.timeMinutes, 720);
assert.equal(legacy.timeMode, 'auto');
assert.equal(legacy.timePhase, 'day');
assert.deepEqual(legacy.controls, {});
assert.ok(validateCurrentView(legacy), 'legacy entry still yields a valid view');

// no-record today fallback shape (cloud/classic/local time/auto)
assert.ok(validateCurrentView({
  version: 1, savedAt: Date.now(), entryId: '',
  sceneId: 'cloud', weather: 'classic', timeMinutes: 600, timeMode: 'auto', timePhase: 'day', controls: {},
}), 'fallback view passes snapshot validation');

console.log('verify-edit-return: all assertions passed');
