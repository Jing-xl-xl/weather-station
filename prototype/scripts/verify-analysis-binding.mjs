// T3/T4 verify: analysis version binding, abort semantics, model sceneId, local negation.
// Run: node scripts/verify-analysis-binding.mjs
import assert from 'node:assert/strict';

const ls = new Map();
const ss = new Map();
globalThis.localStorage = {
  getItem: (k) => (ls.has(k) ? ls.get(k) : null),
  setItem: (k, v) => { ls.set(k, String(v)); },
  removeItem: (k) => { ls.delete(k); },
};
globalThis.sessionStorage = {
  getItem: (k) => (ss.has(k) ? ss.get(k) : null),
  setItem: (k, v) => { ss.set(k, String(v)); },
  removeItem: (k) => { ss.delete(k); },
};

// Seed a key BEFORE the module loads: hydrateAIConfig() runs at import time.
ss.set('weather-station.ai-session-v1', JSON.stringify({ apiKey: 'sk-test', model: 'deepseek-chat' }));

const {
  interpretMood, bindingMatches, analysisTokenValid, clearAIConfig,
} = await import('../src/aiClient.js');

// --- bindingMatches (save gate) ---
assert.equal(bindingMatches({ text: 'abc', emotion: '开心' }, 'abc', '开心'), true);
assert.equal(bindingMatches({ text: 'abc', emotion: '' }, 'abc', ''), true);
assert.equal(bindingMatches({ text: 'abc', emotion: '开心' }, 'abcd', '开心'), false, 'text mismatch');
assert.equal(bindingMatches({ text: 'abc', emotion: '开心' }, 'abc', '难过'), false, 'emotion mismatch');
assert.equal(bindingMatches(null, 'abc', ''), false, 'no binding');
assert.equal(bindingMatches(undefined, '', ''), false);

// --- analysisTokenValid (stale-result guard) ---
const live = { epoch: 2, seq: 5, token: 9 };
assert.equal(analysisTokenValid({ ...live }, live), true);
assert.equal(analysisTokenValid({ ...live, seq: 4 }, live), false, 'stale draft seq');
assert.equal(analysisTokenValid({ ...live, epoch: 1 }, live), false, 'stale sheet epoch');
assert.equal(analysisTokenValid({ ...live, token: 8 }, live), false, 'stale request token');
assert.equal(analysisTokenValid(null, live), false);

// --- controllable fetch stub (returns the given chat.completions content JSON) ---
let fetchCalls = [];
let nextContent = null; // plain object serialized into choices[0].message.content
globalThis.fetch = (url, opts = {}) => new Promise((resolve, reject) => {
  const record = { url: String(url), signal: opts.signal, aborted: false, body: null };
  fetchCalls.push(record);
  try { record.body = JSON.parse(opts.body || 'null'); } catch (e) { record.body = null; }
  const timer = setTimeout(() => {
    const content = JSON.stringify(nextContent ?? {
      primary: '难过', secondary: [], intensity: 4, valence: -0.7, arousal: 0.2, context: [], confidence: 0.9, sceneId: 'cliff',
    });
    resolve({
      ok: true,
      json: async () => ({ choices: [{ message: { content } }] }),
    });
  }, 250);
  if (opts.signal) {
    opts.signal.addEventListener('abort', () => {
      record.aborted = true;
      clearTimeout(timer);
      reject(Object.assign(new Error('The user aborted a request.'), { name: 'AbortError' }));
    }, { once: true });
  }
});

await import('../src/aiClient.js').then((m) => m.hydrateAIConfig());

// --- interpretMood: abort must really abort the fetch and never look like a result ---
{
  const controller = new AbortController();
  const pending = interpretMood({ text: '今天好开心', selectedEmotion: '', signal: controller.signal });
  setTimeout(() => controller.abort(), 20);
  const result = await pending;
  assert.equal(result.source, 'aborted', 'aborted request must not look like an analysis');
  assert.equal(fetchCalls.length, 1);
  assert.equal(fetchCalls[0].aborted, true, 'the fetch itself was really aborted');
}

// --- a late result for an old draft must fail the freshness guard ---
{
  fetchCalls = [];
  const started = interpretMood({ text: '旧输入', selectedEmotion: '' }); // slow (250ms)
  const tokenCtx = { epoch: 1, seq: 1, token: 1 };
  const result = await started;
  const nowLive = { epoch: 1, seq: 2, token: 1 };
  assert.equal(analysisTokenValid(tokenCtx, nowLive), false, 'late result is stale and must be discarded');
  assert.equal(result.source, 'remote', 'the network call itself still resolved (token guard does the dropping)');
}

// --- T4: remote result keeps the MODEL sceneId even when it conflicts with local regex ---
{
  fetchCalls = [];
  nextContent = {
    primary: '累', secondary: [], intensity: 4, valence: -0.4, arousal: -0.5,
    context: ['工作'], confidence: 0.9, sceneId: 'cliff',
  };
  const result = await interpretMood({ text: '今天工作特别累，项目让我很疲惫。', selectedEmotion: '' });
  assert.equal(result.source, 'remote');
  assert.equal(result.primary, '累');
  assert.equal(result.sceneId, 'cliff', 'model sceneId must be preserved (local regex would say tundra)');
  // local regex contrast (sceneForMood lives in main; assert the raw text matches the tundra route)
  assert.match('今天工作特别累，项目让我很疲惫。', /工作|累|疲惫/, 'local regex would route tundra — conflict is real');
}

// --- T4: missing sceneId must not pretend remote success ---
{
  nextContent = {
    primary: '难过', secondary: [], intensity: 3, valence: -0.7, arousal: 0.2, context: [], confidence: 0.9,
    // no sceneId
  };
  const result = await interpretMood({ text: '有点难过', selectedEmotion: '' });
  assert.equal(result.source, 'local-fallback', 'missing sceneId -> local-fallback');
  assert.ok(result.sceneId === undefined, 'no guessed sceneId on fallback');
  assert.notEqual(result.source, 'remote');
}

// --- T4: illegal sceneId must not be adopted ---
{
  nextContent = {
    primary: '难过', secondary: [], intensity: 3, valence: -0.7, arousal: 0.2, context: [], confidence: 0.9,
    sceneId: 'lava',
  };
  const result = await interpretMood({ text: '有点难过', selectedEmotion: '' });
  assert.equal(result.source, 'local-fallback', 'illegal sceneId -> local-fallback');
  assert.ok(result.sceneId === undefined, 'illegal sceneId is not adopted');
}

// --- T4: every legal sceneId is accepted ---
for (const sceneId of ['cloud', 'canopy', 'dune', 'tundra', 'cliff']) {
  nextContent = {
    primary: '平静', secondary: [], intensity: 2, valence: 0.4, arousal: 0.2, context: [], confidence: 0.9, sceneId,
  };
  const result = await interpretMood({ text: '还好', selectedEmotion: '' });
  assert.equal(result.source, 'remote', `${sceneId} accepted`);
  assert.equal(result.sceneId, sceneId);
}

// --- T4: local negation (no key) ---
clearAIConfig();
{
  const result = await interpretMood({ text: '今天一点也不开心，也不累，没有压力。', selectedEmotion: '' });
  assert.equal(result.source, 'local');
  assert.ok(!['开心', '累', '焦虑'].includes(result.primary), `negated words must not win, got ${result.primary}`);
  assert.ok(!result.secondary.includes('开心') && !result.secondary.includes('累') && !result.secondary.includes('焦虑'), 'negated words must not enter secondary');
  assert.ok(!/累|疲惫|重复|消耗/.test(result.sceneText), 'negated 累 must not route the scene to tundra');
}
{
  const result = await interpretMood({ text: '今天不累，只想在海边吹风。', selectedEmotion: '' });
  assert.equal(result.source, 'local');
  assert.notEqual(result.primary, '累', '不累 must not read as 累');
  assert.match(result.sceneText, /海/, 'affirmative 海边 survives for the cliff route');
}
{
  const result = await interpretMood({ text: '今天没有压力，只是有点难过。', selectedEmotion: '' });
  assert.equal(result.primary, '难过', '难过 wins over negated 压力');
}
{
  const result = await interpretMood({ text: '今天很开心', selectedEmotion: '' });
  assert.equal(result.primary, '开心', 'affirmative sentence unchanged');
}
{
  const result = await interpretMood({ text: '开心不起来', selectedEmotion: '' });
  assert.notEqual(result.primary, '开心', '开心不起来 is negated');
}
{
  // selectedEmotion chip wins and is never treated as a negated keyword
  const result = await interpretMood({ text: '今天一点也不开心', selectedEmotion: '累' });
  assert.equal(result.primary, '累', 'hand-picked emotion still has priority');
}
{
  // 不开心 stays a positive 难过 keyword (normal behaviour preserved)
  const result = await interpretMood({ text: '今天很不开心', selectedEmotion: '' });
  assert.equal(result.primary, '难过', '不开心 keyword still reads as 难过');
}

console.log('verify-analysis-binding: all assertions passed');
