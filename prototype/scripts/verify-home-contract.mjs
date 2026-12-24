// T5 verify: homepage subtraction + note isolation contracts (not part of the release bundle).
// Run: node scripts/verify-home-contract.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const main = readFileSync(join(root, 'src', 'main.js'), 'utf8');
const aiClient = readFileSync(join(root, 'src', 'aiClient.js'), 'utf8');
const css = readFileSync(join(root, 'src', 'style.css'), 'utf8');

// --- index.html: keep-list still on the home screen ---
for (const id of ['#app', 'id="today-date"', 'id="scene-current"', 'id="scene-menu"', 'id="time-pill"', 'id="today-mood"', 'id="record-btn"', 'id="archive-entry"']) {
  assert.ok(html.includes(id.replace('#', 'id="').replace('id="id="', 'id="') ) || html.includes(id), `keep-list node ${id} present`);
}
assert.match(html, /今天，你是什么天气？/, 'question sentence present');

// --- index.html: secondary groups moved into panels ---
assert.ok(html.includes('id="weather-panel-btn"') && html.includes('id="weather-panel"'), 'weather entry + panel exist');
assert.ok(html.includes('id="decor-panel-btn"') && html.includes('id="decor-panel"'), 'decor entry + panel exist');
assert.ok(html.includes('id="more-panel-btn"') && html.includes('id="more-panel"'), 'more entry + panel exist');
const weatherPanel = html.slice(html.indexOf('id="weather-panel"'), html.indexOf('id="decor-panel"'));
assert.ok((weatherPanel.match(/class="variant-link"/g) || []).length === 8, '8 presets live in the weather panel');
assert.ok(weatherPanel.includes('id="weather-controls"') && weatherPanel.includes('weather-strike') && weatherPanel.includes('weather-auto-toggle'), 'sliders + STRIKE/AUTO live in the weather panel');
const decorPanel = html.slice(html.indexOf('id="decor-panel"'), html.indexOf('id="more-panel"'));
assert.ok(decorPanel.includes('class="add-btn"') && decorPanel.includes('id="scene-module-tray"'), 'ADD + module tray live in the decor panel');
const morePanel = html.slice(html.indexOf('id="more-panel"'), html.indexOf('class="toast"') > 0 ? html.indexOf('class="toast"') : html.length);
assert.ok(morePanel.includes('class="sound-btn"') && morePanel.includes('class="rotate-btn"') && morePanel.includes('id="settings-btn"'), 'sound/reset/settings live in the more panel');
assert.ok(morePanel.includes('拖拽旋转'), 'drag hint lives in the more panel, not on the home screen');
assert.ok(!html.includes('AI ⚙'), 'entry/labels carry no AI badge');
assert.ok(!html.includes('mobile-weather-toggle'), 'legacy mobile weather toggle removed (T5 three-entry home)');

// Panels are hidden by default.
for (const id of ['weather-panel', 'decor-panel', 'more-panel']) {
  const openTag = html.match(new RegExp(`<aside class="home-panel" id="${id}"[^>]*>`, 'u'));
  assert.ok(openTag, `${id} is an aside.home-panel`);
  assert.match(openTag[0], /hidden/, `${id} is hidden by default`);
}

// --- index.html: note sits after the analysis result and is clearly labelled ---
const noteLabel = html.indexOf('补充备注（仅自己可见，不参与分析）');
const aiResult = html.indexOf('id="ai-result"');
const moodNote = html.indexOf('id="mood-note"');
const moodText = html.indexOf('id="mood-text"');
assert.ok(noteLabel > 0, 'note label text present');
assert.ok(moodText > 0 && moodNote > moodText, 'mood-note after mood-text');
assert.ok(moodNote > aiResult, 'mood-note after the analysis result');
assert.ok(noteLabel < moodNote, 'label bound before the note textarea');

// --- main.js: today summary carries no raw percentages ---
const productUI = main.slice(main.indexOf('function updateProductUI'), main.indexOf('function renderSheetWeather'));
assert.ok(!productUI.includes('moodPrimaryValue'), 'summary no longer uses moodPrimaryValue');
assert.ok(!/%/.test(productUI), 'summary has no % signs');

// --- analysis requests never carry the note ---
const analyze = main.slice(main.indexOf('async function analyzeMood'), main.indexOf('function updateAIPrivacyNote'));
assert.ok(analyze.includes('moodTextEl'), 'analyze reads mood-text');
assert.ok(!analyze.includes('moodNoteEl') && !analyze.includes('note'), 'analyze never touches the note');
assert.match(analyze, /interpretMood\(\{ text, selectedEmotion: emotion, signal/, 'interpretMood gets only text + emotion + signal');
const requestRegion = aiClient.slice(aiClient.indexOf('export async function interpretMood'), aiClient.indexOf('export async function testAIConnection'));
assert.ok(requestRegion.includes('用户的话：${text') && requestRegion.includes('用户选择的情绪：${selectedEmotion'), 'prompt carries text + selectedEmotion');
assert.ok(!requestRegion.includes('note'), 'prompt/request body never mentions note');

// --- saveMood keeps entry.note ---
const saveMood = main.slice(main.indexOf('function saveMood()'), main.indexOf('function entryTimeLabel'));
assert.ok(saveMood.includes('entry.note = note'), 'saveMood persists entry.note');
assert.ok(saveMood.includes('moodNoteEl'), 'saveMood reads the note field');

// --- T2 edit restore keeps both fields ---
const openSheet = main.slice(main.indexOf('function openMoodSheet'), main.indexOf('function closeMoodSheet'));
assert.ok(openSheet.includes("moodTextEl.value = entry ? entry.text || '' : ''"), 'edit restores text to the main input');
assert.ok(openSheet.includes("moodNoteEl.value = entry ? entry.note || '' : ''"), 'edit restores note to the secondary field');

// --- style: panels hidden by default via CSS too ---
assert.ok(css.includes('.home-panel[hidden]'), 'CSS hides closed panels');

console.log('verify-home-contract: all assertions passed');
