import dotenv from 'dotenv';

// Model lokal / 9router (OpenAI-compatible endpoint) lewat /v1/chat/completions.
// Dipakai bila MODEL_LEADER / MODEL_TEAM diawali "local:", atau saat ANTHROPIC_API_KEY kosong & LOCAL_LLM_URL terisi.
export const isLocal = (model = '') =>
  String(model).startsWith('local:') || (!process.env.ANTHROPIC_API_KEY && Boolean(process.env.LOCAL_LLM_URL));

const cfg = () => {
  dotenv.config({ override: true, quiet: true });
  return {
    base: (process.env.LOCAL_LLM_URL || 'http://localhost:20128/v1').replace(/\/$/, ''),
    key: process.env.LOCAL_LLM_KEY || '',
    noThink: process.env.LOCAL_NO_THINK === '1',
  };
};
export const localBase = () => cfg().base;

// Buang blok <think>...</think> (mode thinking Qwen3) dari stream, termasuk tag yang terpotong antar potongan.
function thinkFilter() {
  let inThink = false;
  let buf = '';
  const OPEN = '<think>';
  const CLOSE = '</think>';
  const partial = (s, tag) => {
    for (let n = Math.min(tag.length - 1, s.length); n > 0; n -= 1) if (tag.startsWith(s.slice(-n))) return n;
    return 0;
  };
  return {
    push(chunk) {
      buf += chunk;
      let out = '';
      for (;;) {
        if (inThink) {
          const i = buf.indexOf(CLOSE);
          if (i < 0) { buf = buf.slice(Math.max(0, buf.length - (CLOSE.length - 1))); return out; }
          buf = buf.slice(i + CLOSE.length).replace(/^\s+/, '');
          inThink = false;
        } else {
          const i = buf.indexOf(OPEN);
          if (i >= 0) { out += buf.slice(0, i); buf = buf.slice(i + OPEN.length); inThink = true; continue; }
          const keep = partial(buf, OPEN);
          out += buf.slice(0, buf.length - keep);
          buf = buf.slice(buf.length - keep);
          return out;
        }
      }
    },
    flush() { const r = inThink ? '' : buf; buf = ''; return r; },
  };
}

async function fetchModels(c, signal) {
  try {
    const r = await fetch(`${c.base}/models`, {
      headers: c.key ? { authorization: `Bearer ${c.key}` } : {},
      signal,
    });
    if (!r.ok) return [];
    const j = await r.json().catch(() => null);
    const list = Array.isArray(j?.data) ? j.data : Array.isArray(j) ? j : [];
    return list.map((m) => m?.id || m).filter((id) => typeof id === 'string');
  } catch {
    return [];
  }
}

function sendChat(c, modelName, msgs, maxTokens, signal) {
  return fetch(`${c.base}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(c.key ? { authorization: `Bearer ${c.key}` } : {}) },
    body: JSON.stringify({ model: modelName, messages: msgs, max_tokens: maxTokens, stream: true, stream_options: { include_usage: true }, temperature: 0.6 }),
    signal,
  });
}

const RETRY_STATUS = new Set([404, 429, 500, 502, 503, 529]);

// messages: [{role, content:string}] (format yang sama dengan server). Mengembalikan { input, output } token.
export async function streamLocal({ model, system, messages, maxTokens = 1500, signal, onText }) {
  const c = cfg();
  const msgs = [{ role: 'system', content: system }, ...messages];
  if (c.noThink) { // matikan mode thinking supaya cepat (khusus model Qwen3)
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      if (msgs[i].role === 'user') { msgs[i] = { ...msgs[i], content: `${msgs[i].content} /no_think` }; break; }
    }
  }
  const modelName = String(model || '').replace(/^local:/, '') || 'default';
  let res;
  try {
    res = await sendChat(c, modelName, msgs, maxTokens, signal);
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw Object.assign(new Error(`9router / server model lokal tidak bisa dihubungi di ${c.base}. Pastikan 9router atau server LLM sedang jalan.`), { local: true });
  }
  if (RETRY_STATUS.has(res.status)) {
    const firstStatus = res.status;
    const firstBody = (await res.text().catch(() => '')).slice(0, 200);
    const available = await fetchModels(c, signal);
    const preferFlash = /flash|mini|haiku/i.test(modelName);
    const preferred = preferFlash
      ? ['ag/gemini-3.8-flash', 'ag/gemini-3.7-flash-high', 'ag/claude-sonnet-5-5', 'ag/claude-sonnet-4-6', 'ag/gemini-4-carbon']
      : ['ag/claude-sonnet-5-5', 'ag/claude-sonnet-4-6', 'ag/gemini-3.8-flash', 'ag/gemini-4-carbon', 'ag/gemini-3.7-flash-high'];
    const pool = [
      ...preferred.filter((id) => !available.length || available.includes(id)),
      ...available.filter((id) => id.startsWith('ag/')),
      ...available,
    ];
    const candidates = [...new Set(pool)].filter((id) => id && id !== modelName).slice(0, 3);
    for (const candidate of candidates) {
      console.log(`[local] model "${modelName}" HTTP ${firstStatus}, auto-fallback ke "${candidate}"`);
      res = await sendChat(c, candidate, msgs, maxTokens, signal);
      if (res.ok) break;
      await res.text().catch(() => '');
    }
    if (!res.ok) {
      const hint = available.length ? ` Model tersedia di 9router: ${available.slice(0, 10).join(', ')}` : '';
      throw Object.assign(new Error(`9router / model lokal membalas HTTP ${firstStatus}: ${firstBody}${hint}`), { local: true });
    }
  }
  if (!res.ok) {
    const body = (await res.text().catch(() => '')).slice(0, 200);
    throw Object.assign(new Error(`9router / model lokal membalas HTTP ${res.status}: ${body}`), { local: true });
  }

  const usage = { input: 0, output: 0 };
  const f = thinkFilter();
  const dec = new TextDecoder();
  let buf = '';
  const reader = res.body.getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (!data || data === '[DONE]') continue;
      let j;
      try { j = JSON.parse(data); } catch { continue; }
      if (j.usage) { usage.input = j.usage.prompt_tokens || 0; usage.output = j.usage.completion_tokens || 0; }
      const t = j.choices?.[0]?.delta?.content;
      if (t) { const vis = f.push(t); if (vis) onText(vis); }
    }
  }
  const rest = f.flush();
  if (rest) onText(rest);
  return usage;
}
