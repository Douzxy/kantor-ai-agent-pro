// Klien chat: simpan riwayat per karyawan (localStorage, opsional) dan baca stream SSE dari /api/chat.

const KEY_HISTORY = 'kantorai.history.v1';
const KEY_PENDING = 'kantorai.pending.v1';
const KEY_OFFICE = 'kantorai.office.v1';
const KEY_CODE = 'kantorai.code';

const safe = {
  get(k) {
    try { return localStorage.getItem(k); } catch { return null; }
  },
  set(k, v) {
    try { localStorage.setItem(k, v); } catch { /* abaikan */ }
  },
  del(k) {
    try { localStorage.removeItem(k); } catch { /* abaikan */ }
  },
};

let histories = {};
try { histories = JSON.parse(safe.get(KEY_HISTORY) || '{}') || {}; } catch { histories = {}; }

let pending = {};
try { pending = JSON.parse(safe.get(KEY_PENDING) || '{}') || {}; } catch { pending = {}; }

let officeState = {};
try { officeState = JSON.parse(safe.get(KEY_OFFICE) || '{}') || {}; } catch { officeState = {}; }

const persist = () => safe.set(KEY_HISTORY, JSON.stringify(histories));
const persistPending = () => safe.set(KEY_PENDING, JSON.stringify(pending));
const persistOffice = () => safe.set(KEY_OFFICE, JSON.stringify(officeState));

export const getHistory = (id) => histories[id] || [];
export const getAllHistories = () => histories;
export function setHistory(id, list) {
  histories[id] = list.slice(-40);
  persist();
}
export function clearHistory(id) {
  delete histories[id];
  delete pending[id];
  persist();
  persistPending();
}

export const getPending = () => ({ ...pending });
export function setPending(id, messages) {
  pending[id] = { messages: messages.slice(-40), updatedAt: Date.now() };
  persistPending();
}
export function clearPending(id) {
  if (!pending[id]) return;
  delete pending[id];
  persistPending();
}

export const getCode = () => safe.get(KEY_CODE) || '';
export const setCode = (c) => (c ? safe.set(KEY_CODE, c) : safe.del(KEY_CODE));

export const getOfficeState = () => officeState;

let officeSaveTimer = null;
function pushOfficeToServer(immediate = false) {
  const payload = JSON.stringify(officeState);
  fetch('/api/state/office', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-access-code': getCode() },
    body: payload,
    keepalive: Boolean(immediate),
  }).catch(() => { /* abaikan bila offline */ });
}

export function saveOfficeState(patch, { immediate = false } = {}) {
  if (!patch || typeof patch !== 'object') return;
  officeState = { ...officeState, ...patch, updatedAt: Date.now() };
  persistOffice();
  clearTimeout(officeSaveTimer);
  if (immediate) {
    pushOfficeToServer(true);
  } else {
    officeSaveTimer = setTimeout(() => pushOfficeToServer(false), 800);
  }
}

export async function syncServerState() {
  try {
    const r = await fetch('/api/state', { headers: { 'x-access-code': getCode() } });
    if (!r.ok) return null;
    const data = await r.json();
    if (data?.histories && typeof data.histories === 'object') {
      for (const [id, list] of Object.entries(data.histories)) {
        if (Array.isArray(list) && list.length >= (histories[id]?.length || 0)) {
          histories[id] = list.slice(-40);
        }
      }
      persist();
    }
    if (data?.pending && typeof data.pending === 'object') {
      for (const [id, item] of Object.entries(data.pending)) {
        if (item?.messages?.length && (!pending[id] || (item.updatedAt || 0) >= (pending[id].updatedAt || 0))) {
          pending[id] = item;
        }
      }
      persistPending();
    }
    if (data?.office && typeof data.office === 'object') {
      if ((data.office.updatedAt || 0) >= (officeState.updatedAt || 0)) {
        officeState = data.office;
        persistOffice();
      } else if ((officeState.updatedAt || 0) > (data.office.updatedAt || 0)) {
        pushOfficeToServer(false);
      }
    }
    return officeState;
  } catch {
    return null;
  }
}

export async function clearServerAgent(agentId) {
  try {
    await fetch('/api/state/clear', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-access-code': getCode() },
      body: JSON.stringify({ agentId }),
    });
  } catch { /* abaikan */ }
}

export async function fetchConfig() {
  try {
    const r = await fetch('/api/config');
    if (!r.ok) throw new Error('config');
    return await r.json();
  } catch {
    return { demo: false, needsCode: false, offline: true };
  }
}

export async function fetchWorkspace(browsePath = '') {
  const qs = browsePath ? `?browse=${encodeURIComponent(browsePath)}` : '';
  const r = await fetch(`/api/workspace${qs}`, { headers: { 'x-access-code': getCode() } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Gagal membuka daftar folder.');
  return data;
}

export async function setWorkspacePath(targetPath) {
  const r = await fetch('/api/workspace', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-access-code': getCode() },
    body: JSON.stringify({ path: targetPath }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Gagal menyimpan workspace.');
  return data;
}

export async function fetchGitStatus() {
  const r = await fetch('/api/git/status', { headers: { 'x-access-code': getCode() } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Gagal membaca Git status.');
  return data;
}

export async function fetchGitDiff(file = '') {
  const qs = file ? `?file=${encodeURIComponent(file)}` : '';
  const r = await fetch(`/api/git/diff${qs}`, { headers: { 'x-access-code': getCode() } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Gagal membaca Git diff.');
  return data;
}

export async function revertGitFileApi(file) {
  const r = await fetch('/api/git/revert', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-access-code': getCode() },
    body: JSON.stringify({ file }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Gagal mengembalikan file.');
  return data;
}

export async function saveProjectMemoryApi({ section = 'Catatan PM', content = '', mode = 'replace' } = {}) {
  const r = await fetch('/api/memory', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-access-code': getCode() },
    body: JSON.stringify({ section, content, mode }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Gagal menyimpan memori proyek.');
  return data;
}

export async function fetchOpenClawResources() {
  const r = await fetch('/api/openclaw/resources', { headers: { 'x-access-code': getCode() } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Gagal memindai AI resource lokal.');
  return data;
}

export async function saveOpenClawConfig(cfg) {
  const r = await fetch('/api/openclaw/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-access-code': getCode() },
    body: JSON.stringify(cfg),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Gagal menyimpan konfigurasi OpenClaw 2.0.');
  return data;
}

// Mengirim riwayat + pesan baru. Memanggil onText(potongan) saat streaming.
// Melempar Error dengan .code === 401 bila kode akses salah.
export async function streamChat(agentId, messages, { onText, onEvent, signal }) {
  let res;
  try {
    res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-access-code': getCode() },
      body: JSON.stringify({ agentId, messages }),
      signal,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Error('Tidak bisa menghubungi server. Cek koneksi atau pastikan backend jalan.');
  }

  if (!res.ok) {
    let msg = 'Terjadi kesalahan.';
    try { msg = (await res.json()).error || msg; } catch { /* abaikan */ }
    const err = new Error(msg);
    err.code = res.status;
    throw err;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buffer.indexOf('\n\n')) >= 0) {
      const raw = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 2);
      if (!raw.startsWith('data:')) continue;
      let evt;
      try { evt = JSON.parse(raw.slice(5).trim()); } catch { continue; }
      if (evt.error) throw new Error(evt.error);
      if (evt.tool || evt.subTool || evt.subPlan || evt.subStart || evt.subText || evt.subDone) {
        onEvent?.(evt);
      }
      if (evt.t) {
        full += evt.t;
        onText(evt.t, full);
      }
    }
  }
  return full;
}
