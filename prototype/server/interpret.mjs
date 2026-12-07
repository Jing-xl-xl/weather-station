import http from 'node:http';

const PORT = Number(process.env.AI_PORT || 8787);
const API_KEY = process.env.AI_API_KEY || '';
const BASE_URL = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
const MODEL = process.env.AI_MODEL || 'gpt-4o-mini';

const SYSTEM_PROMPT = `你是情绪天气翻译器。只输出 JSON，不解释、不建议、不诊断。
字段：primary（开心/雀跃/平静/累/烦/难过/委屈/焦虑/孤独/愤怒/麻木/说不清）、secondary（0-2 个）、intensity（1-5 整数）、valence（-1..1）、arousal（0..1）、context（0-3 个）、confidence（0..1）。
不要输出原文摘录。`;

function json(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-AI-Key',
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return json(res, 204, {});
  if (req.method !== 'POST' || req.url !== '/api/interpret') return json(res, 404, { error: 'not found' });
  const authHeader = req.headers.authorization || '';
  const clientKey = req.headers['x-ai-key'] || (authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '');
  const key = clientKey || API_KEY;
  if (!key) return json(res, 503, { error: 'AI key missing' });

  let body = '';
  for await (const chunk of req) body += chunk;
  let input;
  try { input = JSON.parse(body || '{}'); } catch { return json(res, 400, { error: 'invalid json' }); }
  const text = String(input.text || '').slice(0, 240);
  const emotion = String(input.selectedEmotion || '');

  try {
    const upstream = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: String(input.model || MODEL).slice(0, 80),
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: `用户选择的情绪：${emotion || '无'}\n用户的话：${text || '（没有文字）'}` },
        ],
      }),
    });
    if (!upstream.ok) return json(res, 502, { error: `upstream ${upstream.status}` });
    const payload = await upstream.json();
    const content = payload.choices?.[0]?.message?.content || '{}';
    const parsed = JSON.parse(content);
    return json(res, 200, parsed);
  } catch (error) {
    return json(res, 502, { error: 'upstream failed' });
  }
});
server.listen(PORT, () => console.log(`AI proxy on http://127.0.0.1:${PORT}`));
