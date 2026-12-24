// T7 static report/entry-form contract. Run: node scripts/verify-report.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const main = readFileSync(new URL('src/main.js', root), 'utf8');
const ai = readFileSync(new URL('src/aiClient.js', root), 'utf8');
const html = readFileSync(new URL('index.html', root), 'utf8');

assert.ok(main.includes("const UNANALYZED_LABEL = '未分析'"), 'unanalysed has its own label');
assert.ok(/emotionAnalyzed\s*=\s*emotion\.filter/.test(main), 'unanalysed is excluded from top-emotion counts');
assert.ok(main.includes('avgIntensity: analyzedCount ?'), 'average intensity needs an analysed value');
assert.ok(main.includes('`${stats.analyzedCount}/${stats.entries} 条有分析`'), 'report shows analysed coverage count');
assert.ok(main.includes('reportSummaryText(stats)'), 'DOM and export summary share the honest text');
assert.ok(!main.includes('stats.emotion[0]?.[0]'), 'old fallback top-emotion path removed');

const radarStart = main.indexOf('function reportRadarMetrics');
const radarEnd = main.indexOf('function radarSourceNote', radarStart);
const radar = main.slice(radarStart, radarEnd);
assert.ok(radarStart > 0 && radarEnd > radarStart && radar.includes('entry.ai.valence'), 'radar reads real ai fields');
assert.ok(!/entry\.weather|entry\.text|entry\.note|entry\.tags/.test(radar), 'radar cannot infer mood from weather or text');
assert.ok(main.includes('记录里有分析后才能生成'), 'no-analysis radar empty state exists');
assert.ok(main.includes('function donutRowsFor'), 'donut collapses only overflow to 其他');
assert.ok(main.includes('const exportDonutRows = donutRowsFor(stats.weather)'), 'export uses the same top5+其他 split');
assert.ok(main.includes('radarSourceNote(exportRadarMetrics)'), 'export shows explainable dimension sources');

const narrativeStart = ai.indexOf('function localReportNarrative');
const narrativeEnd = ai.indexOf('export async function generateReportNarrative', narrativeStart);
const narrative = ai.slice(narrativeStart, narrativeEnd);
assert.ok(narrative.includes('stats.topEmotion') && narrative.includes('尚未分析'), 'local narrative handles missing emotion without 说不清');
assert.ok(!/topEmotion \|\| '说不清'/.test(narrative), 'local narrative no longer falls back to 说不清');

assert.ok(!main.includes('之后可以恢复'), 'demo replace no longer promises a restore entry');
assert.ok(main.includes('old?.favorite') && main.includes('old.favorite'), 'favourite marks survive unlock rebuild/demo merge');
assert.ok(main.includes('closeHomePanels();') && main.includes('function openMoodSheet'), 'opening record closes home panels');
assert.ok(!html.includes('id="sheet-date"'), 'duplicate date display removed from record form');
assert.ok((html.match(/id="mood-date"/g) || []).length === 1, 'one actionable record date remains');
console.log('verify-report: all assertions passed');
