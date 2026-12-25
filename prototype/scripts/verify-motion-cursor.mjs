// T9 verify: semantic cursor + motion rhythm contracts (not part of the release bundle).
// Run: node scripts/verify-motion-cursor.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const main = readFileSync(join(root, 'src', 'main.js'), 'utf8');
const css = readFileSync(join(root, 'src', 'style.css'), 'utf8');

// ---------- I2: semantic cursor ----------
assert.ok(!/cursor:\s*none/.test(css), 'canvas is never cursor:none');
assert.ok(/#app canvas \{ cursor: grab; \}/.test(css.replace(/\n/g, ' ')), 'canvas idle is grab');
assert.ok(css.includes('is-canvas-dragging') && css.includes('grabbing'), 'dragging is grabbing');
assert.ok(css.includes('is-canvas-hovering') && css.includes('cursor: pointer'), 'hover is pointer');
assert.ok(css.includes('is-zooming-in') && css.includes('cursor: zoom-in'), 'zoom-in semantic');
assert.ok(css.includes('is-zooming-out') && css.includes('cursor: zoom-out'), 'zoom-out semantic');
assert.ok(main.includes("CANVAS_CURSOR"), 'one cursor state map');
assert.ok(main.includes("'zoom-in': 'zoom-in'") && main.includes("'zoom-out': 'zoom-out'"), 'zoom states are distinct');
assert.ok(main.includes('const zoomDir = event.deltaY < 0 ? "in" : "out";'), 'wheel distinguishes deltaY direction');
assert.ok(main.includes('cursorZoomTimer'), 'zoom hint has a timer');
assert.ok(/pointerup"[\s\S]{0,900}if \(hoveredInteraction\) setCursor/.test(main), 'pointerup restores hover/idle state');
assert.ok(main.includes('if (!pointerInside || dragging || cursorZoomTimer) return;'), 'hover highlight does not depend on the chip');
assert.ok(/prefers-reduced-motion[\s\S]{0,120}#cursor \{ display: none !important; \}/.test(css), 'reduced-motion hides the chip');
assert.ok(/forced-colors[\s\S]{0,120}#cursor \{ display: none !important; \}/.test(css), 'forced-colors hides the chip');
assert.ok(main.includes('cursorChipDisabled'), 'chip disabled for coarse/reduced/forced-colours');
assert.ok(css.includes('.cursor-ring, .cursor-dot { display: none; }'), 'old glowing ring is gone');

// ---------- I4: operation-layer rhythm ----------
const ruleRe = /([^{}]+)\{([^{}]*)\}/g;
const worldSel = /scene-grade|time-grade|intro-veil|fog-layer|fog-bank|scene-veil/;
const mid = [];
for (const m of css.matchAll(ruleRe)) {
  const sel = m[1];
  for (const tok of (m[2].match(/transition:[^;]+/g) || [])) {
    for (const d of tok.matchAll(/([\d.]+)(ms|s)/g)) {
      const ms = d[2] === 'ms' ? parseFloat(d[1]) : parseFloat(d[1]) * 1000;
      if (ms >= 210 && ms < 600 && !worldSel.test(sel)) mid.push(`${sel.trim().slice(0, 40)} -> ${d[0]}`);
    }
  }
}
assert.deepEqual(mid, [], `operation transitions must be <=200ms: ${mid.join(' | ')}`);
// world transitions survive
assert.ok(/#scene-grade[\s\S]{0,200}320ms/.test(css) || css.includes('background 320ms ease'), 'world colour grade keeps its slow fade');
assert.ok(css.includes('background 600ms ease'), 'time grade keeps 600ms');

// trigger-directed entrances
assert.ok(main.includes('sceneMenu.style.transformOrigin'), 'scene menu grows out of its button');
assert.ok(main.includes('panel.style.transformOrigin'), 'home panels grow out of their entry');
assert.ok(main.includes('animate('), 'entrances use short animations');

// selection/submit feedback
assert.ok(!main.includes('观测中'), 'no per-step toast on scene switch');
assert.ok(main.includes("sheetSave.textContent = '保存中…'"), 'commit button shows in-progress');
assert.ok(/function showToast\(text, anchor = null\)/.test(main), 'toasts can land near their trigger');

console.log('verify-motion-cursor: all assertions passed');
