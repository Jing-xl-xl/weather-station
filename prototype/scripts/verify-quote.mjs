// T6B verify: quote coverage + de-branding contracts (not part of the release bundle).
// Run: node scripts/verify-quote.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const main = readFileSync(join(root, 'src', 'main.js'), 'utf8');
const aiClient = readFileSync(join(root, 'src', 'aiClient.js'), 'utf8');

// ---------- quotes ----------
const EMOTIONS = ['开心', '雀跃', '平静', '累', '烦', '难过', '委屈', '焦虑', '孤独', '愤怒', '麻木', '说不清'];

const quoteBlock = main.slice(main.indexOf('const QUOTE_BY_EMOTION = {'), main.indexOf('};', main.indexOf('const QUOTE_BY_EMOTION = {')) + 2);
assert.ok(quoteBlock.length > 100, 'QUOTE_BY_EMOTION found');
const objectLiteral = quoteBlock.slice('const QUOTE_BY_EMOTION = '.length).replace(/;\s*$/, '');
const QUOTE_BY_EMOTION = new Function(`return (${objectLiteral})`)();

for (const emotion of EMOTIONS) {
  const item = QUOTE_BY_EMOTION[emotion];
  assert.ok(item, `emotion ${emotion} has a direct entry (no fallback needed)`);
  assert.ok(typeof item.text === 'string' && item.text.trim().length >= 6, `${emotion} text non-empty`);
  assert.ok(typeof item.author === 'string' && item.author.trim().length > 0, `${emotion} author non-empty`);
  assert.ok(typeof item.source === 'string' && item.source.trim().length > 0, `${emotion} source non-empty`);
}
assert.equal(Object.keys(QUOTE_BY_EMOTION).length, EMOTIONS.length, 'exactly the 12 emotions, no extras');

const texts = EMOTIONS.map((e) => QUOTE_BY_EMOTION[e].text);
assert.equal(new Set(texts).size, texts.length, 'all 12 quotes are distinct');

// every entry carries a plausible attribution shape (author + work title)
for (const emotion of EMOTIONS) {
  const item = QUOTE_BY_EMOTION[emotion];
  assert.match(item.source, /《.+》/, `${emotion} source looks like a work title`);
  assert.ok(!/AI|DeepSeek|模型/i.test(`${item.text}${item.author}${item.source}`), `${emotion} quote is clean`);
}

// quoteForEntry covers everything and never needs the fallback for listed emotions
assert.ok(main.includes('function quoteForEntry'), 'quoteForEntry exists');
assert.ok(main.includes('function quoteMetaFor'), 'quoteMetaFor keeps text/author/source paired');
// saveMood recomputes the quote from the final emotion on every save
assert.ok(main.includes('entry.signatureQuote = finalQuote.text'), 'saveMood rewrites signatureQuote each save');
assert.ok(main.includes('entry.signatureQuoteAuthor = finalQuote.author'), 'author stored with quote');
assert.ok(main.includes('entry.signatureQuoteSource = finalQuote.source'), 'source stored with quote');
assert.ok(!main.includes('entry.signatureQuote = entry.signatureQuote ||'), 'old keep-forever quote logic removed');
assert.ok(main.includes('const quoteLines = wrapTextLines(ctx, quote, W - 128, 2)'), 'card quote uses measured wrapped lines');
assert.ok(main.includes('ART_H + (quoteLines.length > 1 ? 84 : 74)'), 'quote byline is placed clear of the parameter line');
assert.ok(main.includes('if (archiveOpen) renderArchive();'), 'open diary refreshes immediately after save/edit');

// ---------- de-branding (default UI) ----------
// forbidden in default-UI strings; allowed only in settings/privacy blocks
assert.ok(!main.includes("'AI 总结'") && !main.includes('AI 总结'), 'no AI 总结 in copy');
assert.ok(!main.includes('AI 不可用'), 'no AI 不可用 toast');
assert.ok(html.includes('type="button">生成总结</button>'), 'report button uses user language');

// main.js strings: scan only outside settings/privacy regions (those are allowed to name
// DeepSeek / 模型 per the product ruling — do not flag or rewrite that copy).
const mainOutside = main
  .replace(/function updateAIPrivacyNote[\s\S]*?\n}\n/, '')
  .replace(/if \(aiTestBtn\) aiTestBtn\.addEventListener[\s\S]*?\n\}\);\n/, '')
  .replace(/if \(aiClearBtn\) aiClearBtn\.addEventListener[\s\S]*?\n\}\);\n/, '');
const stringLits = [...mainOutside.matchAll(/'([^'\\]{2,120})'|"([^"\\]{2,120})"|`([^`]{2,200})`/g)]
  .map((m) => m[1] || m[2] || m[3] || '');
const offenders = stringLits.filter((s) => /\bAI\b|DeepSeek|人工智能|模型/.test(s))
  .filter((s) => !/DeepSeek (API|Chat|Reasoner|\$|\d)/.test(s));
assert.deepEqual(offenders, [], `main.js default-UI strings stay clean: ${offenders.join(' | ')}`);

// html: banned words only inside the settings drawer / local notice (privacy explanations)
const outsideBlocks = html
  .replace(/<aside[^>]*id="settings-drawer"[\s\S]*?<\/aside>/, '')
  .replace(/<div[^>]*id="local-notice"[\s\S]*?local-notice-dismiss"[^>]*>[^<]*<\/button>\s*<\/div>/, '');
assert.ok(!/AI 总结|AI ⚙|DeepSeek|模型/.test(outsideBlocks), 'index.html outside settings/privacy carries no AI/DeepSeek branding');
// and the stripped regions really did contain the allowed mentions (sanity: strip worked)
assert.ok(/DeepSeek/.test(html), 'settings/privacy copy still keeps its explanations');

// narrative prompt + scrubber
assert.ok(aiClient.includes('不要出现 AI、人工智能、模型、DeepSeek'), 'narrative prompt bans product/vendor names');
assert.ok(aiClient.includes('NARRATIVE_BANNED_RE'), 'narrative scrubber exists');
assert.ok(/fields\.some/.test(aiClient) && aiClient.includes('narrative contained banned words'), 'banned narrative falls back to the local template');
assert.ok(aiClient.includes('localReportNarrative'), 'local template still available as fallback');

console.log('verify-quote: all assertions passed');
