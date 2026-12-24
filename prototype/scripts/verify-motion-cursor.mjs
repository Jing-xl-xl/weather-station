// T9 static contract for I2 semantic cursor + I4 operation motion timing.
// Run: node scripts/verify-motion-cursor.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(join(root, 'src/style.css'), 'utf8');
const main = readFileSync(join(root, 'src/main.js'), 'utf8');

// I2: native semantic cursors on the canvas, not one glowing ring for every state.
assert.ok(main.includes('const CANVAS_CURSOR = {'), 'semantic cursor map exists');
for (const [state, cursor] of [['idle', 'grab'], ['drag', 'grabbing'], ['hover', 'pointer'], ['zoom-in', 'zoom-in'], ['zoom-out', 'zoom-out']]) {
  assert.ok(main.includes(`${state}: '${cursor}'`) || main.includes(`'${state}': '${cursor}'`), `cursor state ${state} -> ${cursor}`);
}
assert.ok(!/cursorRing/.test(main), 'old ring-follow logic is gone');
assert.ok(!/cursor-ready #app canvas\s*\{\s*cursor:\s*none/.test(css), 'canvas cursor is no longer forcibly hidden');
assert.ok(main.includes('setCursor("drag")'), 'pointerdown immediately enters grabbing state');
assert.ok(main.includes('setCursor("adding", "拖到槽位")'), 'add-drag has its own semantics');
assert.ok(main.includes('const zoomDir = event.deltaY < 0 ? "in" : "out"'), 'wheel direction is semantic');
assert.ok(main.includes('setCursor("zoom", zoomDir === "in" ? "放大" : "缩小", zoomDir)'), 'zoom label follows direction');
assert.ok(main.includes('setCursor(hoveredInteraction.cursor || "hover", hoveredInteraction.label || "")'), 'hover is re-asserted after drag/zoom');
assert.ok(main.includes("document.body.classList.add('cursor-fallback')") || main.includes('document.body.classList.add("cursor-fallback")'), 'preference fallback class exists');
assert.ok(main.includes('!cursorChipDisabled) renderer.domElement.style.cursor = cursorValue'), 'fallback does not override native cursor');
for (const rule of [
  'body.is-canvas-dragging #app canvas { cursor: grabbing; }',
  'body.is-canvas-hovering #app canvas { cursor: pointer; }',
  'body.is-zooming-in #app canvas { cursor: zoom-in; }',
  'body.is-zooming-out #app canvas { cursor: zoom-out; }',
  'body.cursor-fallback #app canvas { cursor: auto; }',
]) assert.ok(css.includes(rule), `cursor CSS rule: ${rule}`);
assert.ok(css.includes('#cursor[data-state="adding"] .cursor-label'), 'add drag label is visible');
assert.ok(css.includes('@media (forced-colors: active)') && css.includes('@media (prefers-reduced-motion: reduce)'), 'accessibility cursor fallbacks exist');

// I4: operation motion is 120-200ms. Only the world/intro layers may stay slow.
const dur = (text) => [...text.matchAll(/([0-9.]+)(ms|s)\b/g)].map((m) => m[2] === 'ms' ? +m[1] : +m[1] * 1000);
let slowTrans = 0;
for (const m of css.matchAll(/transition:\s*([^;]+);/g)) {
  if (!dur(m[1]).some((d) => d > 200)) continue;
  slowTrans++;
  const context = css.slice(Math.max(0, m.index - 1500), m.index + m[1].length);
  assert.ok(/fog-layer|intro-veil|scene-grade|time-grade|#app::after/.test(context), `slow transition must be world/intro only: ${context.slice(-120)}`);
}
assert.equal(slowTrans, 5, 'exactly five world/intro slow transitions remain');
let slowAnim = 0;
for (const m of css.matchAll(/animation:\s*([^;]+);/g)) {
  if (!dur(m[1]).some((d) => d > 200)) continue;
  slowAnim++;
  const context = css.slice(Math.max(0, m.index - 500), m.index + m[1].length);
  assert.ok(/lightning|fog-bank|intro-veil/.test(context), `slow animation must be world/intro only: ${context.slice(-120)}`);
}
assert.equal(slowAnim, 5, 'exactly five world/intro slow animations remain');
assert.ok(/\.mood-sheet\s*\{[^}]*transition:\s*transform 180ms/.test(css), 'record sheet transitions in 180ms');
assert.ok(/\.archive-drawer\s*\{[^}]*transition:\s*transform 180ms/.test(css), 'archive drawer transitions in 180ms');
assert.ok(/\.settings-drawer\s*\{[^}]*transition:\s*transform 180ms/.test(css), 'settings drawer transitions in 180ms');
assert.ok(/\.scene-menu\s*\{[^}]*transition:[^;]*200ms/.test(css), 'scene menu transitions in <=200ms');
assert.ok(/\.entry-detail\s*\{[^}]*transition:\s*opacity 180ms/.test(css), 'entry detail transitions in 180ms');
assert.ok(/\.signed-card-panel\s*\{[^}]*transition:[^;]*180ms/.test(css), 'signed card transitions in 180ms');
assert.ok(/\.report-content\.is-animating \.report-chart-card\s*\{[^}]*animation:[^;]*\.18s/.test(css), 'report entrance no longer 300ms+');
assert.ok(/\.report-trend-card\s*\{[^}]*\}/.test(css) && !/\.report-trend-card\s*\{[^}]*animation-delay/.test(css), 'report staggering delay removed from old 300ms sequence');
assert.ok(css.includes('@keyframes home-panel-in') && /\.home-panel:not\(\[hidden\]\)\s*\{[^}]*animation:\s*home-panel-in 160ms/.test(css), 'home panel has a real 160ms entry');
assert.ok(css.includes('.home-panel { transform-origin: bottom right; }') && css.includes('.scene-menu { transform-origin: top left; }'), 'panel entry origins are set');
console.log('verify-motion-cursor: all assertions passed');
