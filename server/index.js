import dotenv from 'dotenv';
import 'dotenv/config';
import express from 'express';
import Anthropic from '@anthropic-ai/sdk';
import { timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';
import { agentById } from '../shared/roster.js';
import { buildSystemPrompt } from './prompts.js';
import { isLocal, streamLocal, localBase } from './local.js';
import { delegate, wantsDelegation } from './delegate.js';
import {
  browseWorkspace, executeTool, runHermesLoop,
  getGitStatus, getGitDiff, revertGitFile, readProjectMemory, saveProjectMemory,
} from './hermes.js';

// ---------- Konfigurasi (lihat .env.example) ----------
const PORT = Number(process.env.PORT || 3001);
const API_KEY = process.env.ANTHROPIC_API_KEY || '';
const ACCESS_CODE = process.env.ACCESS_CODE || '';
const MODEL_LEADER = process.env.MODEL_LEADER || 'claude-sonnet-5-5';
const MODEL_TEAM = process.env.MODEL_TEAM || 'claude-haiku-4-5-20251001';
const MAX_TOKENS = Number(process.env.MAX_TOKENS || 1500);
const RATE_PER_MINUTE = Number(process.env.RATE_PER_MINUTE || 15);
const DAILY_MAX_REQUESTS = Number(process.env.DAILY_MAX_REQUESTS || 300);
const MAX_HISTORY = 20;
const MAX_CHARS = 4000;

const USES_LOCAL = isLocal(MODEL_LEADER) || isLocal(MODEL_TEAM);
const DEMO = !API_KEY && !USES_LOCAL;
const client = API_KEY ? new Anthropic({ apiKey: API_KEY }) : null;
const ENV_FILE = fileURLToPath(new URL('../.env', import.meta.url));

function currentRuntimeConfig() {
  const leaderModel = process.env.MODEL_LEADER || MODEL_LEADER;
  const teamModel = process.env.MODEL_TEAM || MODEL_TEAM;
  const apiKey = process.env.ANTHROPIC_API_KEY || API_KEY || '';
  const usesLocal = isLocal(leaderModel) || isLocal(teamModel);
  return {
    leaderModel,
    teamModel,
    localUrl: localBase(),
    hasAnthropicKey: Boolean(apiKey),
    usesLocal,
    demo: !apiKey && !usesLocal,
  };
}

function upsertEnvFile(updates) {
  let raw = '';
  try {
    if (existsSync(ENV_FILE)) raw = readFileSync(ENV_FILE, 'utf8');
  } catch { raw = ''; }
  const lines = raw ? raw.split(/\r?\n/) : [];
  const seen = new Set();
  const nextLines = lines.map((line) => {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/);
    if (!m) return line;
    const key = m[1];
    if (Object.prototype.hasOwnProperty.call(updates, key)) {
      seen.add(key);
      return `${key}=${updates[key]}`;
    }
    return line;
  });
  for (const [key, val] of Object.entries(updates)) {
    if (!seen.has(key)) nextLines.push(`${key}=${val}`);
  }
  while (nextLines.length && nextLines[nextLines.length - 1] === '') nextLines.pop();
  writeFileSync(ENV_FILE, nextLines.join('\n') + '\n', 'utf8');
}

async function probeLocalProvider(id, label, baseUrl, key = '') {
  const cleanUrl = String(baseUrl || '').replace(/\/$/, '');
  if (!cleanUrl) return { id, label, url: cleanUrl, online: false, models: [] };
  try {
    const r = await fetch(`${cleanUrl}/models`, {
      headers: key ? { authorization: `Bearer ${key}` } : {},
      signal: AbortSignal.timeout(1800),
    });
    if (!r.ok) {
      return { id, label, url: cleanUrl, online: false, models: [], error: `HTTP ${r.status}` };
    }
    const j = await r.json().catch(() => null);
    const list = Array.isArray(j?.data) ? j.data : Array.isArray(j) ? j : [];
    const models = list.map((m) => m?.id || m).filter((x) => typeof x === 'string');
    return { id, label, url: cleanUrl, online: true, models };
  } catch (err) {
    return { id, label, url: cleanUrl, online: false, models: [], error: err?.name === 'TimeoutError' ? 'timeout' : 'offline' };
  }
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));

// ---------- Pembatas: akses, rate limit per IP, batas harian ----------
function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

function requireAccess(req, res, next) {
  if (!ACCESS_CODE) return next();
  if (safeEqual(req.get('x-access-code') || '', ACCESS_CODE)) return next();
  res.status(401).json({ error: 'Kode akses salah atau belum diisi.' });
}

const hits = new Map(); // ip -> [timestamp]
function rateLimit(req, res, next) {
  const now = Date.now();
  const list = (hits.get(req.ip) || []).filter((t) => now - t < 60_000);
  if (list.length >= RATE_PER_MINUTE) {
    return res.status(429).json({ error: 'Terlalu cepat. Tunggu sebentar lalu coba lagi.' });
  }
  list.push(now);
  hits.set(req.ip, list);
  next();
}
setInterval(() => {
  const now = Date.now();
  for (const [ip, list] of hits) {
    if (!list.some((t) => now - t < 60_000)) hits.delete(ip);
  }
}, 5 * 60_000).unref();

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
let daily = { day: today(), count: 0 };
function dailyCap(req, res, next) {
  if (daily.day !== today()) daily = { day: today(), count: 0 };
  if (daily.count >= DAILY_MAX_REQUESTS) {
    return res.status(429).json({ error: 'Batas pemakaian harian tercapai. Coba lagi besok.' });
  }
  daily.count += 1;
  next();
}

// ---------- Util ----------
function cleanMessages(raw) {
  if (!Array.isArray(raw)) return [];
  const out = raw
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, MAX_CHARS) }))
    .filter((m) => m.content)
    .slice(-MAX_HISTORY);
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function demoReply(agent, lastUser) {
  return (
    `Halo, gue ${agent.name.split(' ')[0]} (${agent.role}).\n\n` +
    `**Mode demo**: server belum punya ANTHROPIC_API_KEY, jadi ini jawaban contoh supaya tampilan chat bisa dites.\n\n` +
    `Lo bilang: "${lastUser.slice(0, 160)}"\n\n` +
    `Setelah API key dipasang, gue bakal jawab sungguhan sesuai keahlian gue: ${agent.focus}.\n\n` +
    `- Poin contoh pertama\n- Poin contoh kedua\n- Poin contoh ketiga`
  );
}

function friendlyError(err) {
  if (err?.local) return err.message;
  const status = err?.status;
  if (status === 401) return 'API key Anthropic ditolak. Cek ANTHROPIC_API_KEY di server.';
  if (status === 402 || status === 403) return 'Akun API tidak punya akses atau saldo. Cek Console Anthropic.';
  if (status === 429) return 'Kena rate limit dari Anthropic. Coba lagi sebentar lagi.';
  if (status === 529 || status >= 500) return 'Server Claude lagi sibuk. Coba lagi sebentar lagi.';
  return 'Terjadi kesalahan di server. Coba lagi.';
}

// ---------- Penyimpanan permanen riwayat & tugas tertunda ----------
const STATE_FILE = fileURLToPath(new URL('../data/office-state.json', import.meta.url));
function loadState() {
  try {
    if (!existsSync(STATE_FILE)) return { histories: {}, pending: {}, office: {}, workspace: process.cwd() };
    const parsed = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
    const ws = typeof parsed?.workspace === 'string' && existsSync(parsed.workspace) ? parsed.workspace : process.cwd();
    return {
      histories: parsed?.histories && typeof parsed.histories === 'object' ? parsed.histories : {},
      pending: parsed?.pending && typeof parsed.pending === 'object' ? parsed.pending : {},
      office: parsed?.office && typeof parsed.office === 'object' ? parsed.office : {},
      workspace: ws,
    };
  } catch {
    return { histories: {}, pending: {}, office: {}, workspace: process.cwd() };
  }
}
const state = loadState();
function saveState() {
  try {
    mkdirSync(dirname(STATE_FILE), { recursive: true });
    writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (e) {
    console.error('[state save error]', e?.message || e);
  }
}

// ---------- API ----------
app.get('/api/config', (req, res) => {
  const cfg = currentRuntimeConfig();
  res.json({ demo: cfg.demo, needsCode: Boolean(ACCESS_CODE), workspace: state.workspace || process.cwd() });
});

app.get('/api/openclaw/resources', requireAccess, async (_req, res) => {
  try {
    dotenv.config({ override: true, quiet: true });
    const cfg = currentRuntimeConfig();
    const targets = [
      { id: '9router', label: '9router', url: 'http://127.0.0.1:20128/v1' },
      { id: 'ollama', label: 'Ollama', url: 'http://127.0.0.1:11434/v1' },
      { id: 'lmstudio', label: 'LM Studio', url: 'http://127.0.0.1:1234/v1' },
    ];
    const norm = (u) => String(u || '').replace(/\/$/, '').replace('localhost', '127.0.0.1');
    if (cfg.localUrl && !targets.some((t) => norm(t.url) === norm(cfg.localUrl))) {
      targets.push({ id: 'custom', label: 'Custom Local LLM', url: cfg.localUrl });
    }
    const key = process.env.LOCAL_LLM_KEY || '';
    const providers = await Promise.all(targets.map((t) => probeLocalProvider(t.id, t.label, t.url, key)));
    res.json({
      engine: 'OpenClaw 2.0',
      config: cfg,
      providers,
      note: 'Kantor AI terhubung ke 9router/Ollama via API HTTP lokal tanpa perlu mengubah file /etc/hosts.',
    });
  } catch (err) {
    res.status(500).json({ error: err?.message || 'Gagal memindai AI resource lokal.' });
  }
});

app.post('/api/openclaw/config', requireAccess, (req, res) => {
  const sanitize = (v) => String(v ?? '').replace(/[\r\n]+/g, '').trim();
  const localUrl = sanitize(req.body?.localUrl);
  const modelLeader = sanitize(req.body?.modelLeader);
  const modelTeam = sanitize(req.body?.modelTeam);
  const updates = {};
  if (localUrl) {
    if (!/^https?:\/\//i.test(localUrl)) {
      return res.status(400).json({ error: 'LOCAL_LLM_URL harus diawali http:// atau https://' });
    }
    process.env.LOCAL_LLM_URL = localUrl.replace(/\/$/, '');
    updates.LOCAL_LLM_URL = process.env.LOCAL_LLM_URL;
  }
  if (modelLeader) {
    process.env.MODEL_LEADER = modelLeader;
    updates.MODEL_LEADER = modelLeader;
  }
  if (modelTeam) {
    process.env.MODEL_TEAM = modelTeam;
    updates.MODEL_TEAM = modelTeam;
  }
  if (!Object.keys(updates).length) {
    return res.status(400).json({ error: 'Minimal satu field konfigurasi harus diisi.' });
  }
  try {
    upsertEnvFile(updates);
    res.json({ ok: true, config: currentRuntimeConfig() });
  } catch (err) {
    res.status(500).json({ error: err?.message || 'Gagal menyimpan konfigurasi .env.' });
  }
});

app.get('/api/workspace', requireAccess, (req, res) => {
  try {
    const cur = state.workspace && existsSync(state.workspace) ? state.workspace : process.cwd();
    const browsePath = typeof req.query?.browse === 'string' && req.query.browse.trim() ? req.query.browse.trim() : cur;
    res.json({ workspace: cur, browse: browseWorkspace(browsePath) });
  } catch (err) {
    res.status(400).json({ error: err?.message || 'Gagal membuka direktori.' });
  }
});

app.post('/api/workspace', requireAccess, (req, res) => {
  const raw = typeof req.body?.path === 'string' ? req.body.path.trim() : '';
  if (!raw) return res.status(400).json({ error: 'Path folder wajib diisi.' });
  try {
    const resolved = resolvePath(raw);
    if (!existsSync(resolved) || !statSync(resolved).isDirectory()) {
      return res.status(400).json({ error: 'Folder tidak ditemukan atau bukan direktori.' });
    }
    state.workspace = resolved;
    saveState();
    res.json({ ok: true, workspace: resolved, browse: browseWorkspace(resolved) });
  } catch (err) {
    res.status(400).json({ error: err?.message || 'Gagal mengatur workspace.' });
  }
});

app.get('/api/verify', requireAccess, (req, res) => res.json({ ok: true }));

app.get('/api/git/status', requireAccess, async (_req, res) => {
  try {
    const ws = state.workspace && existsSync(state.workspace) ? state.workspace : process.cwd();
    const status = await getGitStatus(ws);
    res.json({ workspace: ws, ...status, memory: readProjectMemory(ws) });
  } catch (err) {
    res.status(400).json({ error: err?.message || 'Gagal membaca status Git.' });
  }
});

app.get('/api/git/diff', requireAccess, async (req, res) => {
  try {
    const ws = state.workspace && existsSync(state.workspace) ? state.workspace : process.cwd();
    const file = typeof req.query?.file === 'string' ? req.query.file : '';
    const diff = await getGitDiff(ws, file);
    res.json({ file, diff });
  } catch (err) {
    res.status(400).json({ error: err?.message || 'Gagal membaca Git diff.' });
  }
});

app.post('/api/git/revert', requireAccess, async (req, res) => {
  const file = typeof req.body?.file === 'string' ? req.body.file.trim() : '';
  if (!file) return res.status(400).json({ error: 'Parameter "file" wajib diisi.' });
  try {
    const ws = state.workspace && existsSync(state.workspace) ? state.workspace : process.cwd();
    const message = await revertGitFile(ws, file);
    const status = await getGitStatus(ws);
    res.json({ ok: true, message, workspace: ws, ...status });
  } catch (err) {
    res.status(400).json({ error: err?.message || 'Gagal mengembalikan perubahan file.' });
  }
});

app.post('/api/memory', requireAccess, (req, res) => {
  try {
    const ws = state.workspace && existsSync(state.workspace) ? state.workspace : process.cwd();
    const content = typeof req.body?.content === 'string' ? req.body.content : '';
    const section = typeof req.body?.section === 'string' ? req.body.section : 'Catatan PM';
    const mode = req.body?.mode === 'replace' ? 'replace' : 'append';
    const memory = saveProjectMemory(ws, { section, content, mode });
    res.json({ ok: true, memory });
  } catch (err) {
    res.status(400).json({ error: err?.message || 'Gagal menyimpan memori proyek.' });
  }
});

app.get('/api/state', requireAccess, (_req, res) => {
  res.json({ histories: state.histories, pending: state.pending, office: state.office });
});

app.post('/api/state/office', requireAccess, (req, res) => {
  if (req.body && typeof req.body === 'object') {
    state.office = { ...state.office, ...req.body, updatedAt: Date.now() };
    saveState();
  }
  res.json({ ok: true, updatedAt: state.office.updatedAt });
});

app.post('/api/state/clear', requireAccess, (req, res) => {
  const id = typeof req.body?.agentId === 'string' ? req.body.agentId : '';
  if (id) {
    delete state.histories[id];
    delete state.pending[id];
    saveState();
  }
  res.json({ ok: true });
});

app.post('/api/chat', requireAccess, rateLimit, dailyCap, async (req, res) => {
  const agent = agentById(req.body?.agentId);
  if (!agent) return res.status(400).json({ error: 'Karyawan tidak ditemukan.' });

  const messages = cleanMessages(req.body?.messages);
  if (!messages.length || messages[messages.length - 1].role !== 'user') {
    return res.status(400).json({ error: 'Pesan kosong.' });
  }

  state.histories[agent.id] = messages;
  state.pending[agent.id] = { messages, updatedAt: Date.now() };
  saveState();

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);

  let closed = false;
  let stream = null;
  res.on('close', () => {
    closed = true;
    if (stream && !res.writableFinished) stream.abort();
  });

  let fullReply = '';
  const emit = (o) => {
    if (o?.t) fullReply += o.t;
    if (o?.subDone?.agentId && o.subDone.out) {
      const sid = o.subDone.agentId;
      const prev = Array.isArray(state.histories[sid]) ? state.histories[sid] : [];
      const nowTs = Date.now();
      state.histories[sid] = [
        ...prev,
        { role: 'user', content: `[Delegasi ${agent.name}] ${o.subDone.brief || ''}`, ts: nowTs },
        { role: 'assistant', content: o.subDone.out, ts: nowTs },
      ].slice(-40);
      saveState();
    }
    if (!closed) send(o);
  };

  try {
    const last = messages[messages.length - 1].content;
    if (currentRuntimeConfig().demo) {
      if (agent.leader && (agent.crossDivision || wantsDelegation(last))) {
        const subPlan = [
          { agentId: 'arief', brief: `Siapkan arsitektur API & backend untuk: ${last.slice(0, 80)}` },
          { agentId: 'tari', brief: `Rancang komponen UI & integrasi frontend untuk: ${last.slice(0, 80)}` },
        ].filter((p) => p.agentId !== agent.id);
        emit({ subPlan });
        emit({ t: `🧭 **${agent.name.split(' ')[0]}** memecah perintah PM ke sub-divisi (Mode Demo)...\n\n` });
        for (const item of subPlan) {
          if (closed) return;
          const subAgent = agentById(item.agentId);
          emit({ subStart: item });
          emit({ t: `\n---\n### 👤 ${subAgent.name} (${subAgent.role})\n_Tugas: ${item.brief}_\n\n` });
          const demoOut = `Siap! Bagian ${subAgent.role} untuk "${last.slice(0, 60)}" sudah dirancang dan siap diintegrasikan (Mode Demo).`;
          for (const w of demoOut.split(/(\s+)/)) {
            if (closed) return;
            emit({ t: w, subText: { agentId: item.agentId, t: w } });
            await sleep(22);
          }
          emit({ subDone: { agentId: item.agentId, brief: item.brief, out: demoOut } });
        }
        emit({ t: `\n---\n### 🧑‍💼 Review ${agent.name.split(' ')[0]}\n\nSeluruh divisi sudah menyusun draf awal di Mode Demo. Pasang API key / 9router di .env untuk hasil penuh.` });
      } else {
        const ws = state.workspace && existsSync(state.workspace) ? state.workspace : process.cwd();
        if (/(project|workspace|folder|file|bug|kode|code|cek|periksa|baca|scan)/i.test(last)) {
          emit({ tool: { phase: 'start', name: 'list_dir', args: { path: '.' }, summary: 'Cek folder .' } });
          const scan = await executeTool(ws, 'list_dir', { path: '.' });
          emit({ tool: { phase: scan.ok ? 'done' : 'error', name: 'list_dir', args: { path: '.' }, summary: 'Cek folder .', output: scan.output.slice(0, 700) } });
        }
        const words = demoReply(agent, last).split(/(\s+)/);
        for (const w of words) {
          if (closed) return;
          emit({ t: w });
          await sleep(25);
        }
      }
    } else {
      dotenv.config({ override: true, quiet: true });
      const ac = new AbortController();
      res.on('close', () => { if (!res.writableFinished) ac.abort(); });
      const leaderModel = process.env.MODEL_LEADER || MODEL_LEADER;
      const teamModel = process.env.MODEL_TEAM || MODEL_TEAM;
      const maxTokens = Number(process.env.MAX_TOKENS || MAX_TOKENS);
      const workspace = state.workspace && existsSync(state.workspace) ? state.workspace : process.cwd();
      const modelFor = (a) =>
        process.env[`MODEL_${a.id.toUpperCase()}`] || a.model || (a.leader ? leaderModel : teamModel);

      const runRaw = async ({ model, system, messages: msgs, maxTokens: mt, onText }) => {
        if (isLocal(model)) {
          const u = await streamLocal({ model, system, messages: msgs, maxTokens: mt, signal: ac.signal, onText });
          console.log(`[chat] ${agent.id} model=${model} in=${u.input} out=${u.output}`);
          return;
        }
        if (!client) throw Object.assign(new Error('Model ini memakai Claude tapi ANTHROPIC_API_KEY belum diisi. Isi key, atau ubah MODEL_LEADER/MODEL_TEAM ke local:...'), { local: true });
        stream = client.messages.stream({ model, max_tokens: mt, system, messages: msgs }, { signal: ac.signal });
        stream.on('text', (t) => onText(t));
        const final = await stream.finalMessage();
        const u = final.usage || {};
        console.log(`[chat] ${agent.id} model=${final.model} in=${u.input_tokens} out=${u.output_tokens}`);
      };

      // Satu pintu untuk semua pemanggilan model + loop tools Hermes lokal
      const run = async ({ model, system, messages: msgs, maxTokens: mt, onText, onTool, tools = true }) => {
        if (!tools) {
          await runRaw({ model, system, messages: msgs, maxTokens: mt, onText });
          return;
        }
        await runHermesLoop({
          workspace,
          system,
          messages: msgs,
          runRaw: ({ system: s, messages: m, onText: ot }) => runRaw({ model, system: s, messages: m, maxTokens: mt, onText: ot }),
          onText,
          onTool,
          isClosed: () => closed,
        });
      };

      if (agent.leader && (agent.crossDivision || wantsDelegation(last))) {
        await delegate({ leader: agent, messages, run, modelFor, maxTokens, send: emit, isClosed: () => closed });
      } else {
        await run({
          model: modelFor(agent),
          system: buildSystemPrompt(agent),
          messages,
          maxTokens,
          onText: (t) => emit({ t }),
          onTool: (tool) => emit({ tool }),
        });
      }
    }
    if (!closed) {
      if (fullReply.trim()) {
        state.histories[agent.id] = [...messages, { role: 'assistant', content: fullReply }];
        delete state.pending[agent.id];
        saveState();
      }
      send({ done: true });
    }
  } catch (err) {
    if (!closed) {
      console.error('[chat error]', err?.status || '', err?.message || err);
      send({ error: friendlyError(err) });
    }
  } finally {
    res.end();
  }
});

// ---------- Frontend hasil build (produksi) ----------
const dist = fileURLToPath(new URL('../dist', import.meta.url));
if (existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
    res.sendFile(`${dist}/index.html`);
  });
}

app.listen(PORT, () => {
  console.log(`Kantor AI API jalan di http://localhost:${PORT}`);
  console.log(DEMO ? 'Mode: DEMO (tanpa ANTHROPIC_API_KEY)' : `Mode: LIVE  leader=${MODEL_LEADER}  tim=${MODEL_TEAM}${USES_LOCAL ? `  (model lokal: ${localBase()})` : ''}`);
  console.log(ACCESS_CODE ? 'Kode akses: aktif' : 'Kode akses: TIDAK aktif (isi ACCESS_CODE sebelum dipublikasi)');
});
