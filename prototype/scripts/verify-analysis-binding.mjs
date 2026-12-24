// T3 verify: analysis version binding + abort semantics (not part of the release bundle).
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
  interpretMood, bindingMatches, analysisTokenValid,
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

// --- interpretMood: abort must really abort the fetch and never look like a result ---
let fetchCalls = [];
globalThis.fetch = (url, opts = {}) => new Promise((resolve, reject) => {
  const record = { url: String(url), signal: opts.signal, aborted: false };
  fetchCalls.push(record);
  const timer = setTimeout(() => {
    resolve({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({
          primary: '难过', secondary: [], intensity: 4, valence: -0.7, arousal: 0.2, context: [], confidence: 0.9,
        }) } }],
      }),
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

// a) abort mid-flight
{
  const controller = new AbortController();
  const pending = interpretMood({ text: '今天好开心', selectedEmotion: '', signal: controller.signal });
  setTimeout(() => controller.abort(), 20);
  const result = await pending;
  assert.equal(result.source, 'aborted', 'aborted request must not look like an analysis');
  assert.equal(fetchCalls.length, 1);
  assert.equal(fetchCalls[0].aborted, true, 'the fetch itself was really aborted');
}

// b) a late result for an old draft must fail the freshness guard
{
  fetchCalls = [];
  const started = interpretMood({ text: '旧输入', selectedEmotion: '' }); // slow (250ms)
  const tokenCtx = { epoch: 1, seq: 1, token: 1 };
  const result = await started;
  // simulate the draft moving on while the request was in flight
  const nowLive = { epoch: 1, seq: 2, token: 1 };
  assert.equal(analysisTokenValid(tokenCtx, nowLive), false, 'late result is stale and must be discarded');
  assert.equal(result.source, 'remote', 'the network call itself still resolved (token guard does the dropping)');
}

// c) a current-draft result passes the guard and is a usable remote result
{
  fetchCalls = [];
  const result = await interpretMood({ text: '难过', selectedEmotion: '' });
  const liveNow = { epoch: 3, seq: 7, token: 12 };
  assert.equal(analysisTokenValid({ ...liveNow }, liveNow), true);
  assert.equal(result.source, 'remote');
  assert.equal(result.primary, '难过');
}

// d) local fallback when no key (must not pretend to be remote)
{
  ss.clear();
  ls.clear();
  const fresh = await import('../src/aiClient.js?v=local'); // cache-bust to re-run module? not needed: clear config below
  // clear in-memory config via clearAIConfig
  fresh.clearAIConfig();
  const result = await fresh.interpretMood({ text: '有点开心', selectedEmotion: '' });
  assert.equal(result.source, 'local', 'no key -> local result, clearly labelled');
}

console.log('verify-analysis-binding: all assertions passed');
