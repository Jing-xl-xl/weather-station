// T6A verify: modal accessibility contracts (not part of the release bundle).
// Run: node scripts/verify-a11y.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const main = readFileSync(join(root, 'src', 'main.js'), 'utf8');
const css = readFileSync(join(root, 'src', 'style.css'), 'utf8');

const MODALS = ['mood-sheet', 'archive-drawer', 'settings-drawer', 'entry-detail', 'card-detail', 'signed-card-modal'];

// --- 1) every modal is a dialog with aria-modal and a readable name ---
for (const id of MODALS) {
  const tag = html.match(new RegExp(`<[^>]+id="${id}"[^>]*>`, 'u'));
  assert.ok(tag, `${id} present`);
  assert.match(tag[0], /role="dialog"/, `${id} has role=dialog`);
  assert.match(tag[0], /aria-modal="true"/, `${id} has aria-modal`);
  assert.match(tag[0], /aria-(labelledby|label)=/, `${id} has a readable name`);
}
// signed-card: no nested duplicate dialog role
const signedBlock = html.slice(html.indexOf('id="signed-card-modal"'), html.indexOf('id="card-detail"'));
assert.equal((signedBlock.match(/role="dialog"/g) || []).length, 1, 'signed-card has exactly one dialog role');

// --- 2) unified modal stack in main.js ---
assert.ok(main.includes('const modalStack = []'), 'modal stack exists');
assert.ok(main.includes('function openModalLayer') && main.includes('function closeModalLayer'), 'shared open/close helpers');
assert.ok(main.includes('function syncModalChrome'), 'shared aria/inert sync');
assert.ok(main.includes('function trapModalFocus'), 'focus trap helper');
assert.ok(main.includes('function closeTopModal'), 'top-only close helper');
assert.ok(main.includes("setAttribute('aria-hidden'"), 'aria-hidden is managed in one place');
// open/close paths go through the stack
for (const id of MODALS) {
  assert.ok(main.includes(`openModalLayer('${id}'`), `${id} opens via openModalLayer`);
  assert.ok(main.includes(`closeModalLayer('${id}'`) || main.includes(`case '${id}':`), `${id} closes via stack/top-close`);
}
// Escape + overlay are stack-driven (close top only)
assert.ok(main.includes('if (closeTopModal()) return;'), 'Escape/backdrop use closeTopModal');
assert.ok(/function closeTopModal[\s\S]*case 'signed-card-modal'[\s\S]*case 'entry-detail'[\s\S]*case 'card-detail'/.test(main), 'closeTopModal covers nested details');
// focus restore happens before aria-hidden (close path)
const closeFn = main.slice(main.indexOf('function closeModalLayer'), main.indexOf('function topModalId'));
const focusAt = closeFn.indexOf('target.focus()');
const syncAt = closeFn.indexOf('syncModalChrome()');
assert.ok(focusAt > 0 && syncAt > focusAt, 'close restores focus before the final aria-hidden sync');
// opener fallback
assert.ok(closeFn.includes('focusFallback'), 'focus falls back when the opener is gone');

// --- 3) sheet handle: real drag-to-close, no fake affordance ---
assert.ok(main.includes('sheetHandleEl'), 'handle drag implemented');
assert.ok(main.includes('pointercancel'), 'handle drag handles pointercancel');
assert.ok(main.includes('DRAG_CLOSE_THRESHOLD'), 'handle drag has a close threshold');
const handleTag = html.match(/<div class="sheet-handle"[^>]*>/u);
assert.ok(handleTag, 'handle exists');
assert.match(handleTag[0], /aria-hidden="true"/, 'handle stays out of the a11y tree (pointer-only helper)');

// --- 4) focus-visible + touch targets in CSS ---
assert.ok(css.includes(':focus-visible'), 'focus-visible styles exist');
assert.ok(css.includes('@media (max-width: 480px)'), 'narrow-viewport touch-target block exists');
assert.ok(/min-height: 44px/.test(css), '44px minimum hit height declared');
assert.ok(css.includes('.sheet-handle') && css.includes('touch-action: none'), 'handle is drag-ready');

// legacy outline:none must not be the only story for the named inputs
for (const sel of ['.mood-text', '.mood-note', '.weather-slider', '.mood-slider']) {
  assert.ok(css.includes(sel), `${sel} addressed in focus/size rules`);
}

console.log('verify-a11y: all assertions passed');

// --- T6A follow-ups: dead mobile toggle removed, explicit openers, small-target fixes ---
assert.ok(!html.includes('mobile-weather-toggle'), 'dead mobile weather toggle is gone');
assert.ok(!main.includes('mobileWeatherToggle'), 'dead toggle handler is gone');
assert.ok(!main.includes("'#mobile-weather-toggle'"), 'background roots no longer reference it');
assert.ok(/\[hidden\] \{ display: none !important; \}/.test(css), 'global [hidden] wins over author display');
assert.ok(css.includes('#scene-menu-close'), 'scene-menu close covered by hit-target rules');
assert.ok(css.includes('#mood-date'), 'mood date input covered by hit-target rules');

// explicit opener wiring
assert.ok(main.includes('openCardDetail(card, { opener: tile })'), 'card tile passes itself as opener');
assert.ok(main.includes('openEntryDetail(entry, { opener: row })'), 'archive row passes itself as opener');
assert.ok(main.includes('openMoodSheet(entry, { opener: backRow })'), 'edit flow returns to the archive row');
assert.ok(main.includes('opener: backTile'), 'card->entry nesting returns to the card tile');

// focus restore ordering: landing zone re-enabled before any focusable test
const closeFn2 = main.slice(main.indexOf('function closeModalLayer'), main.indexOf('function topModalId'));
const prepAt = closeFn2.indexOf('prepareFocusLanding()');
const focusableAt = closeFn2.indexOf('isElementFocusable(opener)');
assert.ok(prepAt > 0 && focusableAt > prepAt, 'closeModalLayer un-inerts the landing zone before testing the opener');

console.log('verify-a11y (follow-ups): all assertions passed');
