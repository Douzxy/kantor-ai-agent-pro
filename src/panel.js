import { agentById, agentsOf, divisionById } from '../shared/roster.js';
import { renderMarkdown } from './md.js';
import {
  getHistory, setHistory, clearHistory, streamChat,
  getPending, setPending, clearPending, clearServerAgent,
} from './chat.js';

const $ = (id) => document.getElementById(id);
const initials = (name) => name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

export function createPanel({ onSelect, onClose, onStatus, onTaskDone, onQueueChange, onDelegateEvent, onToolDone, onNeedCode, isDemo }) {
  const els = {
    avatar: $('avatar'),
    name: $('who-name'),
    role: $('who-role'),
    mates: $('mates'),
    messages: $('messages'),
    quick: $('quick'),
    form: $('composer'),
    input: $('input'),
    send: $('btn-send'),
    stop: $('btn-stop'),
    reset: $('btn-reset'),
    close: $('btn-close'),
  };

  let currentId = null;
  const live = new Map(); // agentId -> { text, prompt, startedAt, el, abort }
  const subLive = new Map(); // subAgentId -> { prompt, text, startedAt, parentId, status }
  const queues = new Map(); // agentId -> string[] antrean perintah berikutnya

  const scrollDown = (force = false) => {
    const m = els.messages;
    const near = m.scrollHeight - m.scrollTop - m.clientHeight < 140;
    if (force || near) m.scrollTop = m.scrollHeight;
  };

  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function toolIcon(name) {
    if (name === 'run_command') return 'fa-terminal';
    if (name === 'edit_file' || name === 'write_file') return 'fa-pen-to-square';
    if (name === 'web_search' || name === 'fetch_url') return 'fa-globe';
    if (name === 'save_memory' || name === 'read_memory') return 'fa-brain';
    if (name === 'system_info') return 'fa-microchip';
    return 'fa-magnifying-glass';
  }

  function renderToolsHtml(tools = []) {
    if (!tools.length) return '';
    return tools.map((t) => {
      const statusText = t.phase === 'start' ? 'Berjalan…' : t.phase === 'error' ? 'Error' : 'Selesai';
      const cls = `hermes-tool ${t.phase || 'done'}`;
      const body = t.output ? `<pre class="hermes-out">${escHtml(t.output)}</pre>` : '<div class="hermes-out muted">Menjalankan di workspace lokal…</div>';
      return `<details class="${cls}"${t.phase === 'error' ? ' open' : ''}>`
        + `<summary><i class="fa-solid ${toolIcon(t.name)}" aria-hidden="true"></i>`
        + `<span class="ht-title">${escHtml(t.summary || t.name)}</span>`
        + `<span class="ht-badge">${statusText}</span></summary>${body}</details>`;
    }).join('');
  }

  function bubble(role, html, { text, tools } = {}) {
    const wrap = document.createElement('div');
    wrap.className = `msg ${role}`;
    const b = document.createElement('div');
    b.className = 'bubble';
    if (role === 'user') b.textContent = text;
    else {
      if (tools?.length) {
        b.innerHTML = `<div class="hermes-tools">${renderToolsHtml(tools)}</div><div class="hermes-answer">${html}</div>`;
      } else {
        b.innerHTML = html;
      }
    }
    wrap.appendChild(b);
    if (role === 'assistant') {
      const toolsBar = document.createElement('div');
      toolsBar.className = 'tools';
      toolsBar.innerHTML = '<button type="button" data-copy>Salin</button>';
      wrap.appendChild(toolsBar);
    }
    return wrap;
  }

  const typingHtml = '<span class="typing" aria-label="Sedang mengetik"><i></i><i></i><i></i></span>';

  function syncToolsDom(b, tools) {
    let toolsEl = b.querySelector('.hermes-tools');
    let ansEl = b.querySelector('.hermes-answer');
    if (!ansEl) {
      b.innerHTML = '<div class="hermes-tools"></div><div class="hermes-answer"></div>';
      toolsEl = b.querySelector('.hermes-tools');
      ansEl = b.querySelector('.hermes-answer');
    }
    const sig = tools.map((t) => `${t.phase}:${t.name}:${t.summary}`).join('|');
    if (toolsEl.dataset.sig !== sig) {
      toolsEl.dataset.sig = sig;
      toolsEl.innerHTML = renderToolsHtml(tools);
      toolsEl.hidden = !tools.length;
    }
    return ansEl;
  }

  function paint(l) {
    if (!l.el) return;
    const b = l.el.querySelector('.bubble');
    if (l.tools?.length) {
      const ansEl = syncToolsDom(b, l.tools);
      ansEl.innerHTML = l.text ? renderMarkdown(l.text) : typingHtml;
    } else {
      b.innerHTML = l.text ? renderMarkdown(l.text) : typingHtml;
    }
    scrollDown();
  }

  function renderEmpty(agent) {
    const first = agent.name.split(' ')[0].replace(/,$/, '');
    const e = document.createElement('div');
    e.className = 'empty';
    const canDelegate = agent.crossDivision || (agent.leader && agentsOf(agent.division).length > 1);
    const hint = canDelegate
      ? ' Ketik <code>"delegasikan"</code> atau <code>"/tim"</code> untuk membagi tugas ke tim.'
      : '';
    e.innerHTML = agent.crossDivision
      ? `<b>Siap Pak/Bu PM &amp; Head of IT</b>Pusat komando lintas divisi. Ketik <code>"delegasikan"</code> atau <code>"/tim"</code> untuk memerintahkan tim IT langsung.`
      : `<b>Siap Pak/Bu PM, saya ${first}</b>${agent.role}. Siap bantu soal ${agent.focus}.${hint}`;
    els.messages.appendChild(e);
    els.quick.innerHTML = '';
    for (const q of agent.quick) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'q';
      btn.textContent = q;
      btn.addEventListener('click', () => submit(q));
      els.quick.appendChild(btn);
    }
  }

  function render(agentId) {
    const agent = agentById(agentId);
    const div = divisionById(agent.division);
    document.body.style.setProperty('--c', div.color);
    els.avatar.style.setProperty('--c', div.color);
    els.avatar.textContent = initials(agent.name);
    els.name.textContent = agent.name;
    els.role.textContent = `${agent.role} · ${div.name}`;

    // rekan satu divisi
    els.mates.innerHTML = '';
    const team = agentsOf(agent.division);
    if (team.length > 1) {
      for (const m of team) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mate';
        b.style.setProperty('--c', div.color);
        b.setAttribute('aria-current', String(m.id === agentId));
        b.innerHTML = `<i>${initials(m.name)}</i>${m.name.split(' ')[0]}`;
        b.addEventListener('click', () => onSelect(m.id));
        els.mates.appendChild(b);
      }
    }

    els.messages.innerHTML = '';
    els.quick.innerHTML = '';
    const history = getHistory(agentId);
    const l = live.get(agentId);
    if (!history.length && !l) renderEmpty(agent);
    for (const m of history) {
      els.messages.appendChild(m.role === 'user'
        ? bubble('user', '', { text: m.content })
        : bubble('assistant', renderMarkdown(m.content), { tools: m.tools }));
    }
    if (l) {
      l.el = bubble('assistant', typingHtml);
      els.messages.appendChild(l.el);
      paint(l);
    }
    scrollDown(true);
    syncSend();
  }

  function syncSend() {
    const busy = live.has(currentId);
    const agent = currentId ? agentById(currentId) : null;
    els.send.disabled = !els.input.value.trim();
    if (els.stop) els.stop.hidden = !busy;
    const first = agent ? agent.name.split(' ')[0].replace(/,$/, '') : 'Karyawan';
    els.input.placeholder = busy
      ? `${first} lagi kerja… ketik untuk antrean atau klik Stop`
      : 'Tulis pesan…';
  }

  async function runTask(id, sent) {
    if (!id || !sent?.length || live.has(id)) return;
    setPending(id, sent);

    const l = { text: '', prompt: sent[sent.length - 1]?.content || '', startedAt: Date.now(), el: null, tools: [], activeTool: null, abort: new AbortController() };
    let prevSubId = id;
    live.set(id, l);
    if (currentId === id) {
      els.messages.querySelector('.empty')?.remove();
      els.messages.querySelector('.msg.error')?.remove();
      l.el = bubble('assistant', typingHtml);
      els.messages.appendChild(l.el);
      scrollDown(true);
    }
    onStatus(id, 'working');
    if (currentId === id) syncSend();

    try {
      const full = await streamChat(id, sent, {
        signal: l.abort.signal,
        onEvent: (evt) => {
          if (evt.tool) {
            const t = evt.tool;
            if (t.phase === 'start') {
              l.tools.push({ name: t.name, phase: 'start', summary: t.summary, output: '' });
              l.activeTool = t.summary || t.name;
            } else {
              let idx = -1;
              for (let i = l.tools.length - 1; i >= 0; i -= 1) {
                if (l.tools[i].phase === 'start' && l.tools[i].name === t.name) {
                  idx = i;
                  break;
                }
              }
              if (idx >= 0) {
                l.tools[idx] = { ...l.tools[idx], phase: t.phase || 'done', summary: t.summary || l.tools[idx].summary, output: t.output || '' };
              } else {
                l.tools.push({ name: t.name, phase: t.phase || 'done', summary: t.summary, output: t.output || '' });
              }
              l.activeTool = null;
              if (t.phase === 'done' && (t.name === 'edit_file' || t.name === 'write_file' || t.name === 'run_command' || t.name === 'save_memory')) {
                onToolDone?.(t);
              }
            }
            if (currentId === id) paint(l);
            onQueueChange?.();
          }
          if (evt.subTool?.agentId && evt.subTool.tool) {
            const st = evt.subTool.tool;
            const cur = subLive.get(evt.subTool.agentId);
            if (cur) {
              cur.activeTool = st.phase === 'start' ? (st.summary || st.name) : null;
              onQueueChange?.();
            }
            if (st.phase === 'done' && (st.name === 'edit_file' || st.name === 'write_file' || st.name === 'run_command' || st.name === 'save_memory')) {
              onToolDone?.(st);
            }
          }
          if (Array.isArray(evt.subPlan)) {
            prevSubId = id;
            onDelegateEvent?.({ type: 'plan', leaderId: id, plan: evt.subPlan });
            for (const item of evt.subPlan) {
              if (!item?.agentId) continue;
              subLive.set(item.agentId, {
                prompt: item.brief || 'Tugas delegasi',
                text: 'Menunggu giliran di antrean delegasi…',
                startedAt: Date.now(),
                parentId: id,
                status: 'queued',
              });
              onStatus(item.agentId, 'working');
            }
          }
          if (evt.subStart?.agentId) {
            const sid = evt.subStart.agentId;
            const fromId = prevSubId || id;
            prevSubId = sid;
            subLive.set(sid, {
              prompt: evt.subStart.brief || 'Tugas delegasi',
              text: '',
              startedAt: Date.now(),
              parentId: id,
              status: 'working',
            });
            onStatus(sid, 'working');
            onDelegateEvent?.({ type: 'start', leaderId: id, fromId, toId: sid, brief: evt.subStart.brief || '' });
          }
          if (evt.subText?.agentId && evt.subText.t) {
            const cur = subLive.get(evt.subText.agentId);
            if (cur) cur.text += evt.subText.t;
          }
          if (evt.subDone?.agentId) {
            const sid = evt.subDone.agentId;
            subLive.delete(sid);
            const prev = getHistory(sid);
            const nowTs = Date.now();
            const leaderName = agentById(id)?.name || 'Komando PM';
            setHistory(sid, [
              ...prev,
              { role: 'user', content: `[Delegasi ${leaderName}] ${evt.subDone.brief || ''}`, ts: nowTs },
              { role: 'assistant', content: evt.subDone.out || '', ts: nowTs },
            ]);
            if (currentId === sid) render(sid);
            onStatus(sid, 'done');
            onTaskDone?.({ agentId: sid, prompt: evt.subDone.brief || '', output: evt.subDone.out || '', delegated: true });
          }
        },
        onText: (_t, all) => {
          l.text = all;
          if (!l.raf) {
            l.raf = requestAnimationFrame(() => {
              l.raf = 0;
              paint(l);
            });
          }
        },
      });
      setHistory(id, [...sent, { role: 'assistant', content: full, ts: Date.now(), tools: l.tools.length ? l.tools : undefined }]);
      clearPending(id);
      live.delete(id);
      for (const [sid, sub] of subLive.entries()) {
        if (sub.parentId === id) {
          subLive.delete(sid);
          onStatus(sid, 'idle');
        }
      }
      if (l.el && currentId === id) {
        l.el.querySelector('.bubble').innerHTML = l.tools.length
          ? `<div class="hermes-tools">${renderToolsHtml(l.tools)}</div><div class="hermes-answer">${renderMarkdown(full)}</div>`
          : renderMarkdown(full);
      }
      onStatus(id, 'done');
      onTaskDone?.({ agentId: id, prompt: l.prompt, output: full, delegated: false });
    } catch (err) {
      live.delete(id);
      for (const [sid, sub] of subLive.entries()) {
        if (sub.parentId === id) {
          subLive.delete(sid);
          onStatus(sid, 'idle');
        }
      }
      onStatus(id, 'idle');
      if (err.name === 'AbortError') {
        clearPending(id);
        setHistory(id, sent.slice(0, -1));
      } else {
        // Simpan pesan user & tugas tertunda agar tidak hilang dan bisa dilanjutkan saat server aktif
        setHistory(id, sent);
        setPending(id, sent);
        if (currentId === id) {
          l.el?.remove();
          const e = bubble('assistant', '');
          e.classList.add('error');
          e.querySelector('.bubble').textContent = `${err.message} Tugas ini tersimpan dan akan dilanjutkan otomatis saat server aktif.`;
          const tools = e.querySelector('.tools');
          if (tools) {
            tools.innerHTML = '<button type="button" class="retry-btn">Lanjutkan Sekarang</button>';
            tools.querySelector('.retry-btn').addEventListener('click', () => {
              e.remove();
              runTask(id, sent);
            });
          }
          els.messages.appendChild(e);
          scrollDown(true);
        }
        if (err.code === 401) onNeedCode();
      }
    } finally {
      if (currentId === id) syncSend();
      onQueueChange?.();
      const q = queues.get(id);
      if (q?.length && !live.has(id)) {
        const nextText = q.shift();
        if (!q.length) queues.delete(id);
        const nextSent = [...getHistory(id), { role: 'user', content: nextText, ts: Date.now() }];
        setHistory(id, nextSent);
        onQueueChange?.();
        runTask(id, nextSent);
      }
    }
  }

  async function submit(text) {
    const id = currentId;
    text = (text || '').trim();
    if (!id || !text) return;

    if (live.has(id)) {
      const q = queues.get(id) || [];
      q.push(text);
      queues.set(id, q);
      els.messages.querySelector('.empty')?.remove();
      els.quick.innerHTML = '';
      els.messages.appendChild(bubble('user', '', { text: `[Antrean #${q.length}] ${text}` }));
      scrollDown(true);
      els.input.value = '';
      autosize();
      syncSend();
      onQueueChange?.();
      return;
    }

    const history = getHistory(id);
    const sent = [...history, { role: 'user', content: text, ts: Date.now() }];
    setHistory(id, sent);

    els.messages.querySelector('.empty')?.remove();
    els.quick.innerHTML = '';
    els.messages.appendChild(bubble('user', '', { text }));
    els.input.value = '';
    autosize();

    await runTask(id, sent);
  }

  function autosize() {
    els.input.style.height = 'auto';
    els.input.style.height = `${Math.min(els.input.scrollHeight, 140)}px`;
  }

  // ---------- event ----------
  els.form.addEventListener('submit', (e) => {
    e.preventDefault();
    submit(els.input.value);
  });
  els.input.addEventListener('input', () => {
    autosize();
    syncSend();
  });
  els.input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      submit(els.input.value);
    }
  });
  els.close.addEventListener('click', () => onClose());
  els.stop?.addEventListener('click', () => {
    if (currentId) live.get(currentId)?.abort.abort();
  });
  els.reset.addEventListener('click', () => {
    if (!currentId) return;
    queues.delete(currentId);
    live.get(currentId)?.abort.abort();
    clearHistory(currentId);
    clearServerAgent(currentId);
    render(currentId);
    onQueueChange?.();
  });
  els.messages.addEventListener('click', (e) => {
    const copyCode = e.target.closest('.copy');
    const copyMsg = e.target.closest('[data-copy]');
    const flash = (btn, t) => {
      const old = btn.textContent;
      btn.textContent = t;
      setTimeout(() => { btn.textContent = old; }, 1200);
    };
    const write = async (text, btn) => {
      try {
        await navigator.clipboard.writeText(text);
        flash(btn, 'Tersalin');
      } catch {
        flash(btn, 'Gagal');
      }
    };
    if (copyCode) write(copyCode.parentElement.querySelector('code').textContent, copyCode);
    else if (copyMsg) write(copyMsg.closest('.msg').querySelector('.bubble').innerText, copyMsg);
  });

  return {
    open(agentId) {
      currentId = agentId;
      render(agentId);
      if (isDemo()) document.getElementById('banner').hidden = false;
      setTimeout(() => {
        if (matchMedia('(hover: hover)').matches) els.input.focus({ preventScroll: true });
      }, 350);
    },
    close() {
      currentId = null;
    },
    resumePending() {
      const all = getPending();
      for (const [id, item] of Object.entries(all)) {
        if (!agentById(id) || live.has(id) || !item?.messages?.length) continue;
        setHistory(id, item.messages);
        if (currentId === id) render(id);
        runTask(id, item.messages);
      }
    },
    getLiveTasks() {
      const out = [];
      for (const [agentId, l] of live.entries()) {
        out.push({
          agentId,
          prompt: l.prompt || '',
          text: l.text || '',
          activeTool: l.activeTool || '',
          startedAt: l.startedAt || 0,
          delegated: false,
          queuedCount: (queues.get(agentId) || []).length,
        });
      }
      for (const [agentId, sub] of subLive.entries()) {
        if (live.has(agentId)) continue;
        out.push({
          agentId,
          prompt: sub.prompt || '',
          text: sub.text || '',
          activeTool: sub.activeTool || '',
          startedAt: sub.startedAt || 0,
          delegated: true,
          status: sub.status,
          queuedCount: (queues.get(agentId) || []).length,
        });
      }
      return out;
    },
    getQueuedTasks() {
      const out = [];
      for (const [agentId, list] of queues.entries()) {
        if (!Array.isArray(list)) continue;
        list.forEach((prompt, idx) => {
          out.push({ agentId, prompt, queueIndex: idx });
        });
      }
      return out;
    },
    dispatchTask(agentId, text) {
      const clean = String(text || '').trim();
      if (!agentId || !clean || !agentById(agentId)) return;
      if (currentId === agentId) {
        submit(clean);
        return;
      }
      if (live.has(agentId)) {
        const q = queues.get(agentId) || [];
        q.push(clean);
        queues.set(agentId, q);
        onQueueChange?.();
        return;
      }
      const sent = [...getHistory(agentId), { role: 'user', content: clean, ts: Date.now() }];
      setHistory(agentId, sent);
      runTask(agentId, sent);
    },
    stopTask(agentId) {
      const target = live.get(agentId);
      if (!target) return false;
      queues.delete(agentId);
      target.abort.abort();
      onQueueChange?.();
      return true;
    },
    get current() {
      return currentId;
    },
  };
}
