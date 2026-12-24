const SESSION_KEY = 'weather-station.ai-session-v1';
const VAULT_KEY = 'weather-station.ai-vault-v1';
const DB_NAME = 'weather-station-secure';
const STORE_NAME = 'vault-keys';
const DEFAULT_CONFIG = {
  apiKey: '',
  model: 'deepseek-chat',
};
let memoryConfig = { ...DEFAULT_CONFIG };
let hydration = null;


const KEYWORDS = [
  { emotion: '开心', words: ['开心', '高兴', '快乐', '雀跃', '兴奋', '幸福', '顺利', '喜欢'], valence: 0.8, arousal: 0.5 },
  { emotion: '平静', words: ['平静', '还好', '安稳', '放松', '舒服', '安静'], valence: 0.4, arousal: 0.2 },
  { emotion: '累', words: ['累', '疲惫', '没力气', '困', '撑不住', '麻木', '耗尽'], valence: -0.4, arousal: -0.5 },
  { emotion: '烦', words: ['烦', '烦躁', '被打断', '受不了', '头大'], valence: -0.5, arousal: 0.6 },
  { emotion: '难过', words: ['难过', '伤心', '想哭', '失落', '低落', '不开心'], valence: -0.7, arousal: -0.2 },
  { emotion: '委屈', words: ['委屈', '被否定', '被误解', '不公平', '被忽略'], valence: -0.6, arousal: 0.3 },
  { emotion: '焦虑', words: ['焦虑', '紧张', '担心', '害怕', '慌', '压力'], valence: -0.6, arousal: 0.7 },
  { emotion: '孤独', words: ['孤独', '一个人', '没人', '空', '寂寞'], valence: -0.5, arousal: -0.3 },
  { emotion: '愤怒', words: ['愤怒', '生气', '气死', '火大', '被冒犯'], valence: -0.7, arousal: 0.9 },
  { emotion: '说不清', words: ['说不清', '不知道', '复杂', '乱', '糊'], valence: 0, arousal: 0.1 },
];

const WEATHER_BY_PRIMARY = {
  '开心': 'classic', '雀跃': 'classic', '平静': 'cloudy', '累': 'overcast', '麻木': 'overcast',
  '烦': 'storm', '愤怒': 'storm', '难过': 'rain', '委屈': 'rain', '焦虑': 'fog',
  '孤独': 'snow', '说不清': 'cloudy', '烦躁': 'wind',
};

const CRISIS_RE = /(自杀|不想活|结束生命|伤害自己|活不下去)/i;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

// T4: the five legal observatory stations. The remote model must return one of these.
const VALID_SCENE_IDS = ['cloud', 'canopy', 'dune', 'tundra', 'cliff'];

// T4: local phrase-level negation — a negated keyword may not enter primary/secondary
// nor leak into the scene-routing text.
const NEGATORS = ['一点也不', '没什么', '不见得', '谈不上', '说不上', '并不', '不太', '没有', '毫无', '从不', '绝不', '未', '没', '不'];
const NEG_SUFFIXES = ['不起来', '不上', '不了', '不住'];
const NEG_PARTICLES = /[也，都还就真太的了地么而]+$/;

function negatedAt(text, index, wordLength) {
  const after = text.slice(index + wordLength, index + wordLength + 3);
  if (NEG_SUFFIXES.some((suffix) => after.startsWith(suffix))) return true;
  const before = text.slice(Math.max(0, index - 5), index);
  for (const neg of NEGATORS) {
    if (before.endsWith(neg)) return true;
    if (NEG_PARTICLES.test(before) && before.replace(NEG_PARTICLES, '').endsWith(neg)) return true;
  }
  return false;
}

function keywordHits(text) {
  const hits = [];
  for (const entry of KEYWORDS) {
    for (const word of entry.words) {
      let from = 0;
      while (from < text.length) {
        const index = text.indexOf(word, from);
        if (index === -1) break;
        hits.push({
          emotion: entry.emotion, word, index,
          end: index + word.length,
          negated: negatedAt(text, index, word.length),
        });
        from = index + Math.max(1, word.length);
      }
    }
  }
  return hits;
}

function stripNegatedFragments(text, hits) {
  const positive = hits.filter((hit) => !hit.negated);
  const blanked = hits
    .filter((hit) => hit.negated)
    .filter((hit) => !positive.some((p) => hit.index < p.end && p.index < hit.end))
    .sort((a, b) => b.index - a.index);
  let out = text;
  for (const hit of blanked) {
    out = out.slice(0, hit.index) + out.slice(hit.end);
  }
  return out;
}

function openVaultDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function idbGet(db, key) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function idbPut(db, key, value) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
function bytesToBase64(bytes) {
  let binary = '';
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function base64ToBytes(value) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}
async function getVaultKey(db) {
  let key = await idbGet(db, 'ai-vault-key');
  if (!key) {
    key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await idbPut(db, 'ai-vault-key', key);
  }
  return key;
}
async function persistVault(config) {
  if (!('indexedDB' in window) || !crypto?.subtle) return;
  const db = await openVaultDB();
  try {
    const key = await getVaultKey(db);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plaintext = new TextEncoder().encode(JSON.stringify(config));
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
    localStorage.setItem(VAULT_KEY, JSON.stringify({
      v: 1,
      iv: bytesToBase64(iv),
      data: bytesToBase64(encrypted),
    }));
  } finally {
    db.close();
  }
}
async function readVault() {
  const raw = localStorage.getItem(VAULT_KEY);
  if (!raw) return null;
  const db = await openVaultDB();
  try {
    const key = await getVaultKey(db);
    const payload = JSON.parse(raw);
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(payload.iv) },
      key,
      base64ToBytes(payload.data)
    );
    return JSON.parse(new TextDecoder().decode(decrypted));
  } finally {
    db.close();
  }
}
export async function hydrateAIConfig() {
  if (hydration) return hydration;
  hydration = (async () => {
    try {
      const legacy = sessionStorage.getItem(SESSION_KEY);
      if (legacy) {
        const parsed = JSON.parse(legacy);
        memoryConfig = { ...DEFAULT_CONFIG, ...parsed };
        await persistVault(memoryConfig);
        sessionStorage.removeItem(SESSION_KEY);
        return memoryConfig;
      }
      const saved = await readVault();
      if (saved) memoryConfig = { ...DEFAULT_CONFIG, ...saved };
    } catch (error) {
      console.warn('AI vault restore failed', error);
    }
    return memoryConfig;
  })();
  return hydration;
}
export function getAIConfig() {
  return { ...memoryConfig };
}
export async function saveAIConfig(partial) {
  memoryConfig = { ...memoryConfig, ...partial };
  try {
    await persistVault(memoryConfig);
  } catch (error) {}
  return getAIConfig();
}
export function clearAIConfig() {
  memoryConfig = { ...DEFAULT_CONFIG };
  try { localStorage.removeItem(VAULT_KEY); } catch (e) {}
}
export function hasCloudConfig() {
  const cfg = getAIConfig();
  return Boolean(cfg.apiKey);
}
export function getAIMode() {
  const cfg = getAIConfig();
  if (cfg.apiKey) return 'remote';
  return 'local';
}

function localInterpret(text = '', selectedEmotion = '') {
  const hits = keywordHits(text);
  const positive = hits.filter((hit) => !hit.negated);
  const selectedEntry = selectedEmotion ? KEYWORDS.find((entry) => entry.emotion === selectedEmotion) : null;
  // Emotion-level match order follows KEYWORDS order (unchanged); negated words never hit.
  // A hand-picked emotion chip still counts as a match (selection is never "negated").
  const matches = KEYWORDS.filter((entry) => entry === selectedEntry || positive.some((hit) => hit.emotion === entry.emotion));
  let primary = selectedEmotion || (matches[0] && matches[0].emotion) || '说不清';
  if (selectedEmotion && !KEYWORDS.some((entry) => entry.emotion === selectedEmotion)) primary = '说不清';
  const secondary = matches.filter((entry) => entry.emotion !== primary).slice(0, 2).map((entry) => entry.emotion);
  const tone = matches.find((entry) => entry.emotion === primary) || { valence: 0, arousal: 0.1 };
  const punctuation = (text.match(/[!！]/g) || []).length;
  const intensity = clamp(2 + punctuation + (matches.length ? 1 : 0) + (text.length > 40 ? 1 : 0), 1, 5);
  const contexts = [];
  if (/工作|老板|同事|加班|项目/.test(text)) contexts.push('工作');
  if (/学习|考试|作业|论文/.test(text)) contexts.push('学习');
  if (/关系|对象|朋友|家人|父母|他|她/.test(text)) contexts.push('关系');
  if (/睡|失眠|熬夜/.test(text)) contexts.push('睡眠');
  if (!contexts.length) contexts.push('独处');
  return {
    primary, secondary, intensity,
    valence: tone.valence, arousal: tone.arousal,
    context: contexts.slice(0, 3), confidence: matches.length ? 0.78 : 0.54,
    source: 'local', crisis: CRISIS_RE.test(text),
    // Negation-aware text for the local scene fallback: negated fragments are removed.
    sceneText: stripNegatedFragments(text, hits),
  };
}

function validateAI(data) {
  if (!data || typeof data !== 'object') throw new Error('Invalid AI response');
  // T4: a missing or illegal sceneId must not be invented — fail into local-fallback.
  if (!VALID_SCENE_IDS.includes(data.sceneId)) throw new Error('Invalid sceneId');
  const intensity = Number(data.intensity);
  return {
    primary: typeof data.primary === 'string' ? data.primary : '说不清',
    secondary: Array.isArray(data.secondary) ? data.secondary.slice(0, 2) : [],
    intensity: Number.isFinite(intensity) ? clamp(Math.round(intensity), 1, 5) : 3,
    valence: Number.isFinite(Number(data.valence)) ? Number(data.valence) : 0,
    arousal: Number.isFinite(Number(data.arousal)) ? Number(data.arousal) : 0.1,
    context: Array.isArray(data.context) ? data.context.slice(0, 3) : [],
    confidence: Number.isFinite(Number(data.confidence)) ? Number(data.confidence) : 0.6,
    sceneId: data.sceneId,
    source: 'remote', crisis: Boolean(data.crisis),
  };
}

export async function interpretMood({ text = '', selectedEmotion = '', signal = null } = {}) {
  await hydrateAIConfig();
  if (signal?.aborted) return { source: 'aborted', aborted: true };
  const config = getAIConfig();
  if (!config.apiKey || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return localInterpret(text, selectedEmotion);
  }
  const endpoint = 'https://api.deepseek.com/chat/completions';
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${config.apiKey}`,
  };
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onExternalAbort, { once: true });
  }
  try {
    const timer = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: config.model || 'deepseek-chat',
        temperature: 0.2,
        max_tokens: 220,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: '你是情绪天气翻译器。只输出 JSON：primary(开心/雀跃/平静/累/烦/难过/委屈/焦虑/孤独/愤怒/麻木/说不清), secondary(0-2个), intensity(1-5整数), valence(-1..1), arousal(0..1), context(0-3个), confidence(0..1), sceneId(必填，只能取 cloud|canopy|dune|tundra|cliff 之一，按情绪与叙事选择观测站：cloud=云台，开阔释然；canopy=树冠，关系与陪伴；dune=沙丘，自由与旷野；tundra=苔原，疲惫与冷寂；cliff=海崖，边界与告别)。不要输出原文摘录，不要建议，不要诊断。' },
          { role: 'user', content: `用户选择的情绪：${selectedEmotion || '无'}\n用户的话：${text || '（没有文字）'}` },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok) throw new Error(`DeepSeek ${response.status}`);
    const payload = await response.json();
    const data = payload.choices?.[0]?.message?.content
      ? JSON.parse(payload.choices[0].message.content)
      : payload;
    const validated = validateAI(data);
    validated.crisis = validated.crisis || CRISIS_RE.test(text);
    return validated;
  } catch (error) {
    // An externally aborted request must never look like an analysis result.
    if (signal?.aborted) return { source: 'aborted', aborted: true };
    return { ...localInterpret(text, selectedEmotion), source: 'local-fallback', error: String(error) };
  } finally {
    if (signal) signal.removeEventListener('abort', onExternalAbort);
  }
}

// T3: binding + freshness helpers for analysis results (pure).
export function bindingMatches(binding, text, emotion) {
  return Boolean(binding) && binding.text === text && binding.emotion === emotion;
}

export function analysisTokenValid(record, live) {
  return Boolean(record)
    && record.epoch === live.epoch
    && record.seq === live.seq
    && record.token === live.token;
}

export async function testAIConnection() {
  const result = await interpretMood({ text: '今天有点累，但也还好。', selectedEmotion: '' });
  return { ...result, ok: result.source === 'remote' };
}

export function weatherForMood(primary) {
  return WEATHER_BY_PRIMARY[primary] || 'classic';
}

export const EMOTION_LIST = ['开心', '雀跃', '平静', '累', '烦', '难过', '委屈', '焦虑', '孤独', '愤怒', '麻木', '说不清'];

function localReportNarrative(stats = {}) {
  const topWeather = stats.topWeather || '天气';
  const parts = [
    `${stats.periodLabel || '这段时间'}，你留下了 ${stats.entries || 0} 条记录，覆盖 ${stats.days || 0} 天。`,
    stats.topEmotion
      ? `出现得比较多的是${topWeather}，情绪里最常出现的是${stats.topEmotion}。`
      : `出现得比较多的是${topWeather}。目前还没有可统计的情绪词。`,
    stats.unanalyzedCount ? `有 ${stats.unanalyzedCount} 条记录尚未分析。` : '',
    stats.newCards ? `这段时间新收集了 ${stats.newCards} 张卡。` : '',
  ].filter(Boolean);
  return {
    source: 'local',
    title: '这段时间的天气',
    summary: parts.join(' '),
    observation: '这些只是你留下的记录，不需要被解释成好坏。',
    closing: '下一次打开时，天气还会在这里。',
  };
}

// T6B: report narrative must never surface product/vendor names in the default UI.
const NARRATIVE_BANNED_RE = /\bAI\b|人工智能|DeepSeek|模型/i;
function narrativeClean(value) {
  return typeof value === 'string' && !NARRATIVE_BANNED_RE.test(value);
}

export async function generateReportNarrative({ periodLabel = '', stats = {} } = {}) {
  await hydrateAIConfig();
  const config = getAIConfig();
  const fallback = localReportNarrative({ ...stats, periodLabel });
  if (!config.apiKey || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return fallback;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
      body: JSON.stringify({
        model: config.model || 'deepseek-chat',
        temperature: 0.4,
        max_tokens: 520,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: '你是天气台的情绪天气编辑。只根据给定的聚合统计写一段温和、克制、不评判的中文总结。不要诊断，不要建议治疗，不要编造事件，不要使用“你应该”，不要评价好坏。不要出现 AI、人工智能、模型、DeepSeek 或任何技术/产品名。只输出 JSON：{"title":"...","summary":"...","observation":"...","closing":"..."}。' },
          { role: 'user', content: `周期：${periodLabel}\n聚合统计（不含日记原文）：${JSON.stringify(stats)}` },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok) throw new Error(`DeepSeek ${response.status}`);
    const payload = await response.json();
    const data = JSON.parse(payload.choices?.[0]?.message?.content || '{}');
    // T6B: if the narrative leaks a banned product/vendor name, fall back to the local template.
    const fields = ['title', 'summary', 'observation', 'closing'];
    if (fields.some((key) => typeof data[key] === 'string' && !narrativeClean(data[key]))) {
      return { ...fallback, source: 'local-fallback', error: 'narrative contained banned words' };
    }
    return {
      source: 'remote',
      title: typeof data.title === 'string' ? data.title.slice(0, 40) : fallback.title,
      summary: typeof data.summary === 'string' ? data.summary.slice(0, 500) : fallback.summary,
      observation: typeof data.observation === 'string' ? data.observation.slice(0, 300) : fallback.observation,
      closing: typeof data.closing === 'string' ? data.closing.slice(0, 120) : fallback.closing,
    };
  } catch (error) {
    return { ...fallback, source: 'local-fallback', error: String(error) };
  }
}

// Start restoring the local key vault as soon as the module loads.
 hydrateAIConfig();
