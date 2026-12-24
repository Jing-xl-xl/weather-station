// T8 verify: UI language + shape/state contracts (not part of the release bundle).
// Run: node scripts/verify-ui-language.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const main = readFileSync(join(root, 'src', 'main.js'), 'utf8');
const css = readFileSync(join(root, 'src', 'style.css'), 'utf8');

// ---------- U3: no English operation titles outside the brand positions ----------
const banned = [
  'MOOD LOG', 'WEATHER MEMORY', 'CARD COLLECTION', 'LOCAL AI SETUP',
  'WEATHER REPORT', 'EMOTIONAL WEATHER', 'WEATHER MIX', 'INTENSITY 1', 'WEATHER STATION NOTE',
  'A WEATHER FOR A FEELING', 'MOOD OBSERVATORY',
  'SUNNY', 'CLOUDY', 'OVERCAST', 'STORM', 'FOG', 'SNOW', 'WIND',
  'AUTO ON', 'AUTO OFF', 'STABLE', 'STRIKE', 'CONTROLS', 'Trigger lightning', 'Reset view',
  'TREE', 'CACTUS', 'ROCK', 'MANUAL', 'DAWN', 'DUSK', 'NIGHT', 'DAY ·',
];
// Check copy with whole-token boundaries, not substrings of identifiers such as
// WEATHER_CONTROLS or WINDOWS. The browser-level visible-text check covers dynamic copy.
const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
for (const word of banned) {
  assert.ok(!html.includes(word), `index.html must not show "${word}"`);
  assert.ok(!new RegExp(`(?<![A-Z_])${escapeRe(word)}(?![A-Z_])`).test(main), `main.js must not show "${word}"`);
}
// WEATHER STATION only on the intro brand line (and nowhere else in these two files' visible copy)
const wsHits = [...html.matchAll(/WEATHER STATION/g)].length;
assert.equal(wsHits, 1, 'exactly one WEATHER STATION brand line in index.html');
assert.ok(!main.includes('WEATHER STATION'), 'main.js keeps no English brand copies');
// Chinese functional titles are in place
for (const word of ['记录今天', '记忆库', '卡册', '分析设置', '天气报告', '来自已分析记录', '按天气统计', '强度 1–5']) {
  assert.ok(html.includes(word) || main.includes(word), `functional title ${word} present`);
}

// ---------- U5: shape hierarchy — no capsule pills ----------
assert.ok(!/border-radius:\s*999px/.test(css), 'no 999px capsules');
assert.ok(!/border-radius:\s*99px/.test(css), 'no 99px capsules');
assert.ok(/\.record-btn[^}]*border-radius:\s*8px/.test(css.replace(/\n/g, ' ')) || css.includes('border-radius: 8px'), 'main buttons use 8px radius');
assert.ok(/border-radius: 50%/.test(css), 'circular status/icon exceptions exist');

// ---------- U5: unified line icons ----------
assert.ok(css.includes('.ui-icon'), 'ui-icon base style exists');
assert.ok(main.includes('function uiIcon'), 'uiIcon helper exists');
assert.ok(!/⌄|⌂|♪|＋/.test(html), 'no mixed Unicode glyphs in index.html');
assert.ok(!/['"]★['"]|['"]→['"]|['"]⌄['"]|['"]⌂['"]|['"]♪['"]/.test(main), 'no Unicode glyph strings in main.js');

// ---------- I1: hover media + press states ----------
const ruleRe = /([^{}]+)\{([^{}]*)\}/g;
const hoverSpans = [];
const mediaRe = /@media \(hover: hover\)/g;
let mm;
while ((mm = mediaRe.exec(css))) {
  let i = css.indexOf('{', mm.index);
  let depth = 0, j = i;
  while (j < css.length) {
    if (css[j] === '{') depth += 1;
    else if (css[j] === '}') { depth -= 1; if (depth === 0) break; }
    j += 1;
  }
  hoverSpans.push([mm.index, j + 1]);
}
let unwrapped = 0;
for (const m of css.matchAll(ruleRe)) {
  if (m[1].includes(':hover') && !hoverSpans.some(([a, b]) => a <= m.index && m.index < b)) unwrapped += 1;
}
assert.equal(unwrapped, 0, 'every :hover rule lives inside @media (hover: hover)');
assert.ok(css.includes(':active'), ':active press states exist');
assert.ok(/:not\(:disabled\):active/.test(css), 'press states skip disabled controls');
assert.ok(/scale\(0\.97\)/.test(css), 'main actions compress on press');

console.log('verify-ui-language: all assertions passed');
