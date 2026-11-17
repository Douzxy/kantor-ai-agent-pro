import './style.css';
import { AGENTS, DIVISIONS, agentById, divisionById } from '../shared/roster.js';
import { createStage } from './stage.js';
import { createTags } from './tags.js';
import { createPanel } from './panel.js';
import {
  fetchConfig, fetchWorkspace, setWorkspacePath, getCode, setCode, syncServerState, getOfficeState, saveOfficeState,
  getAllHistories, getPending, fetchGitStatus, fetchGitDiff, revertGitFileApi, saveProjectMemoryApi,
  fetchOpenClawResources, saveOpenClawConfig,
} from './chat.js';
import { KITCHEN_POS, MEETING_POS, MUSHOLA_POS, ROOFTOP_POS } from './office.js';
import { initMusic } from './music.js';
import { createBossMode } from './boss.js';

const $ = (id) => document.getElementById(id);
const mobile = matchMedia('(max-width: 760px)');

const config = { demo: false, needsCode: false, offline: false };

// ---------- scene ----------
const stage = createStage($('scene'));
const tags = createTags(stage, $('tags'));
const { byId, rooms } = stage.office;

// ---------- state tampilan ----------
let selectedId = null;
let view = { kind: 'overview', id: null };
const doneTimers = new Map();

// ---------- pemilih lantai gedung (Elevator UI) ----------
const floorsEl = $('floors');
const floorDefs = [
  { id: 'all', floor: null, icon: 'fa-building', label: 'Gedung', sub: 'Semua Lantai' },
  { id: 'f3', floor: 3, icon: 'fa-cloud-sun', label: 'Lt. 3', sub: 'AI, Meeting, Mushola & Rooftop' },
  { id: 'f2', floor: 2, icon: 'fa-code', label: 'Lt. 2', sub: 'Engineering' },
  { id: 'f1', floor: 1, icon: 'fa-sitemap', label: 'Lt. 1', sub: 'PM, Design, QA & Kitchen' },
];
for (const f of floorDefs) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'floor-btn';
  b.dataset.floor = f.floor === null ? 'all' : String(f.floor);
  b.innerHTML = `<strong><i class="fa-solid ${f.icon}" aria-hidden="true"></i> ${f.label}</strong><small>${f.sub}</small>`;
  b.addEventListener('click', () => goToFloor(f.floor));
  floorsEl.appendChild(b);
}

function markFloor(floor) {
  const key = floor === null ? 'all' : String(floor);
  for (const b of floorsEl.children) b.setAttribute('aria-pressed', String(b.dataset.floor === key));
}

function goToFloor(floor) {
  if (typeof boss !== 'undefined' && boss.active) return;
  if (floor === null) {
    goTo('overview');
    return;
  }
  if (selectedId) closeChat(false);
  stage.office.setFloor(floor);
  stage.focus('floor', 0, 0, stage.office.floorY(floor));
  view = { kind: 'floor', id: floor };
  markFloor(floor);
  syncTagsBtn();
  markChip('');
  history.replaceState(null, '', location.pathname + location.search);
  persistFullOfficeState(false);
}

// ---------- chips divisi ----------
const chipsEl = $('chips');
const chipDefs = [
  { id: 'overview', label: 'Seluruh gedung', color: '#1d2433' },
  ...DIVISIONS.map((d) => ({ id: d.id, label: d.name, color: d.color })),
  { id: 'kitchen', label: 'Kitchen & Dining', color: '#e07a47' },
  { id: 'meeting', label: 'Ruang Meeting', color: '#6366f1' },
  { id: 'mushola', label: 'Mushola', color: '#059669' },
  { id: 'rooftop', label: 'Rooftop', color: '#0ea5e9' },
];
for (const c of chipDefs) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'chip';
  b.dataset.id = c.id;
  b.style.setProperty('--c', c.color);
  b.innerHTML = c.id === 'overview' ? '' : '<span class="dot"></span>';
  b.append(c.label);
  b.addEventListener('click', () => goTo(c.id));
  chipsEl.appendChild(b);
}

chipsEl.addEventListener('wheel', (e) => {
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
    e.preventDefault();
    chipsEl.scrollLeft += e.deltaY;
  }
}, { passive: false });

function markChip(id) {
  for (const b of chipsEl.children) b.setAttribute('aria-pressed', String(b.dataset.id === id));
  const active = chipsEl.querySelector('[aria-pressed="true"]');
  if (active) {
    const left = active.offsetLeft - (chipsEl.clientWidth - active.offsetWidth) / 2;
    chipsEl.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }
  if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
  document.documentElement.scrollLeft = 0;
  document.body.scrollLeft = 0;
}

function goTo(id) {
  if (typeof boss !== 'undefined' && boss.active) return;
  if (selectedId) closeChat(false);
  if (id === 'overview') {
    stage.office.setFloor(null);
    markFloor(null);
    stage.focus('overview');
    view = { kind: 'overview', id: null };
  } else if (id === 'kitchen') {
    stage.office.setFloor(KITCHEN_POS.floor);
    markFloor(KITCHEN_POS.floor);
    stage.focus('room', KITCHEN_POS.x, KITCHEN_POS.z, stage.office.floorY(KITCHEN_POS.floor));
    view = { kind: 'kitchen', id };
  } else if (id === 'meeting') {
    stage.office.setFloor(MEETING_POS.floor);
    markFloor(MEETING_POS.floor);
    stage.focus('room', MEETING_POS.x, MEETING_POS.z, stage.office.floorY(MEETING_POS.floor));
    view = { kind: 'meeting', id };
  } else if (id === 'mushola') {
    stage.office.setFloor(MUSHOLA_POS.floor);
    markFloor(MUSHOLA_POS.floor);
    stage.focus('room', MUSHOLA_POS.x, MUSHOLA_POS.z, stage.office.floorY(MUSHOLA_POS.floor));
    view = { kind: 'mushola', id };
  } else if (id === 'rooftop') {
    stage.office.setFloor(ROOFTOP_POS.floor);
    markFloor(ROOFTOP_POS.floor);
    stage.focus('room', ROOFTOP_POS.x, ROOFTOP_POS.z, stage.office.floorY(ROOFTOP_POS.floor));
    view = { kind: 'rooftop', id };
  } else {
    const r = rooms.get(id);
    stage.office.setFloor(r.floor);
    markFloor(r.floor);
    stage.focus('room', r.center.x, r.center.z, r.center.y);
    view = { kind: 'room', id };
  }
  markFloor(stage.office.activeFloor);
  syncTagsBtn();
  markChip(id);
  history.replaceState(null, '', location.pathname + location.search);
  persistFullOfficeState(false);
}

// ---------- panel chat ----------
function setInset() {
  if (!selectedId) return stage.setInset(0, 0);
  const el = $('panel');
  if (mobile.matches) stage.setInset(0, el.offsetHeight);
  else stage.setInset(el.offsetWidth + 24, 0);
}

function setStatus(id, status) {
  const c = byId.get(id);
  if (!c) return;
  clearTimeout(doneTimers.get(id));
  c.status = status;
  stage.office.notifyWorking(id, status === 'working');
  if (status === 'done') {
    doneTimers.set(id, setTimeout(() => {
      if (c.status === 'done') {
        c.status = 'idle';
        refreshOpsBoard?.();
      }
    }, 5000));
  }
  refreshStaffFinder?.();
  refreshOpsBoard?.();
}

let chimeCtx = null;
function playDoneChime() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!chimeCtx) chimeCtx = new AC();
    if (chimeCtx.state === 'suspended') chimeCtx.resume().catch(() => {});
    const now = chimeCtx.currentTime;
    const notes = [587.33, 880.0]; // D5 -> A5 lembut
    notes.forEach((freq, idx) => {
      const osc = chimeCtx.createOscillator();
      const gain = chimeCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.06, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.28);
      osc.connect(gain);
      gain.connect(chimeCtx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.3);
    });
  } catch { /* abaikan */ }
}

function showTaskToast({ agentId, prompt, output, delegated, title: customTitle }) {
  const stack = $('toast-stack');
  const agent = agentById(agentId) || agentById('komando');
  if (!stack || !agent) return;
  playDoneChime();

  const div = divisionById(agent.division);
  const el = document.createElement('div');
  el.className = 'toast-item';
  el.style.setProperty('--c', div?.color || '#22b573');

  const body = document.createElement('div');
  body.className = 'toast-body';
  const title = document.createElement('div');
  title.className = 'toast-title';
  title.innerHTML = `<i class="fa-solid fa-circle-check" style="color:#22b573" aria-hidden="true"></i> <span></span>`;
  title.querySelector('span').textContent = customTitle || `${shortName(agent.name)} ${delegated ? '· Delegasi Selesai' : '· Tugas Selesai'}`;

  const sub = document.createElement('div');
  sub.className = 'toast-sub';
  sub.textContent = stripPreview(output || prompt || 'Hasil siap dilihat.');
  body.append(title, sub);

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'toast-close';
  close.setAttribute('aria-label', 'Tutup notifikasi');
  close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';

  let timer = setTimeout(() => el.remove(), 6500);
  close.addEventListener('click', (e) => {
    e.stopPropagation();
    clearTimeout(timer);
    el.remove();
  });
  el.addEventListener('click', () => {
    clearTimeout(timer);
    el.remove();
    selectAgent(agentId);
  });

  el.append(body, close);
  stack.prepend(el);
  while (stack.children.length > 4) stack.lastElementChild?.remove();
}

const panel = createPanel({
  onSelect: (id) => selectAgent(id),
  onClose: () => closeChat(true),
  onStatus: setStatus,
  onQueueChange: () => refreshOpsBoard?.(),
  onDelegateEvent: (evt) => {
    if (evt?.type === 'start' && evt.fromId && evt.toId) {
      stage.office.triggerDelegationWalk(evt.fromId, evt.toId, evt.brief || '');
    }
  },
  onToolDone: () => {
    refreshGitBadge?.();
  },
  onTaskDone: (info) => {
    refreshOpsBoard?.();
    refreshGitBadge?.();
    if (selectedId !== info.agentId || info.delegated) showTaskToast(info);
    stepAutoPilot?.();
  },
  onNeedCode: () => showGate('Kode akses salah atau belum diisi.'),
  isDemo: () => config.demo,
});

function selectAgent(id) {
  const agent = agentById(id);
  const c = byId.get(id);
  if (!agent || !c) return;
  if (selectedId && selectedId !== id) byId.get(selectedId).selected = false;

  selectedId = id;
  c.selected = true;
  c.wave();
  const div = divisionById(agent.division);

  document.body.classList.add('chatting');
  $('panel').setAttribute('aria-hidden', 'false');
  panel.open(id);
  const curFloor = c.floor || div.floor;
  if (!boss.active) {
    stage.office.setFloor(curFloor);
    markFloor(curFloor);
    syncTagsBtn();
    stage.focus('agent', c.root.position.x, c.root.position.z + 0.9, stage.office.floorY(curFloor));
  }
  stage.setRing(c, div.color);
  tags.setSelected(id);
  view = { kind: 'room', id: agent.division };
  markChip(agent.division);
  requestAnimationFrame(setInset);
  history.replaceState(null, '', `#${id}`);
  refreshStaffFinder();
}

function peekAgent(id) {
  const agent = agentById(id);
  const c = byId.get(id);
  if (!agent || !c) return;
  if (selectedId) {
    selectAgent(id);
    return;
  }
  const div = divisionById(agent.division);
  const curFloor = c.floor || div.floor;
  if (!boss.active) {
    stage.office.setFloor(curFloor);
    markFloor(curFloor);
    syncTagsBtn();
    stage.focus('agent', c.root.position.x, c.root.position.z + 0.6, stage.office.floorY(curFloor));
  }
  stage.setRing(c, div.color);
  tags.setHovered(id);
  c.wave();
  view = { kind: 'floor', id: curFloor };
  markChip('');
  refreshStaffFinder();
}

function closeChat(refocus) {
  if (!selectedId) return;
  const c = byId.get(selectedId);
  const div = divisionById(c.agent.division);
  const curFloor = c.floor || div.floor;
  c.selected = false;
  selectedId = null;
  panel.close();
  document.body.classList.remove('chatting');
  $('panel').setAttribute('aria-hidden', 'true');
  $('banner').hidden = true;
  stage.setRing(null);
  tags.setSelected(null);
  stage.setInset(0, 0);
  if (refocus) {
    if (boss.active) {
      boss.restoreCamera();
    } else if (curFloor === div.floor) {
      const r = rooms.get(div.id);
      stage.focus('room', r.center.x, r.center.z, r.center.y);
    } else {
      stage.focus('floor', 0, 0, stage.office.floorY(curFloor));
    }
    history.replaceState(null, '', location.pathname + location.search);
  }
  refreshStaffFinder();
}

// ---------- input scene ----------
stage.onClick((id, e) => {
  if (boss.active) {
    if (id) selectAgent(id);
    else if (e) boss.walkTo(e.clientX, e.clientY);
    return;
  }
  if (id) selectAgent(id);
  else if (selectedId && mobile.matches) closeChat(true);
});
stage.onHover((id) => tags.setHovered(id));

// ---------- Mode Jalan: karakter Bos ----------
const bossBtn = $('btn-boss-mode');
const bossHud = $('boss-hud');
const bossNearBtn = $('boss-near');
const bossActBtn = $('boss-act');
const bossLift = $('boss-lift');
const boss = createBossMode(stage, {
  onFloor: (f) => {
    markFloor(f);
    syncTagsBtn();
    for (const b of bossLift?.querySelectorAll('[data-lift]') || []) {
      b.setAttribute('aria-current', String(Number(b.dataset.lift) === f));
    }
  },
  onRoom: (roomId) => markChip(roomId),
  onNear: (agent) => {
    if (!bossNearBtn) return;
    bossNearBtn.hidden = !agent;
    if (agent) {
      bossNearBtn.dataset.id = agent.id;
      bossNearBtn.textContent = `E · Sapa & Buka Chat ${shortName(agent.name)}`;
    }
  },
  onSpot: (spot) => {
    if (!bossActBtn) return;
    bossActBtn.hidden = !spot;
    if (spot) {
      bossActBtn.textContent = spot.doing ? 'F · Berdiri' : `F · ${spot.label}`;
    }
  },
  onLift: (inLift) => { if (bossLift) bossLift.hidden = !inLift; },
  onInteract: (id) => selectAgent(id),
});
bossNearBtn?.addEventListener('click', () => { if (bossNearBtn.dataset.id) selectAgent(bossNearBtn.dataset.id); });
bossActBtn?.addEventListener('click', () => boss.toggleSpot());
bossLift?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-lift]');
  if (b) boss.gotoFloor(Number(b.dataset.lift));
});
bossBtn?.addEventListener('click', () => {
  if (!boss.active && selectedId) closeChat(false);
  const on = boss.toggle();
  document.body.classList.toggle('boss-mode', on);
  bossBtn.setAttribute('aria-pressed', String(on));
  if (bossHud) bossHud.hidden = !on;
  if (!on) goTo('overview');
});

// ---------- kontrol bawah (-, +, Rotate 360) & musik ----------
$('btn-zoom-out')?.addEventListener('click', () => stage.zoomBy(0.8));
$('btn-zoom-in')?.addEventListener('click', () => stage.zoomBy(1.25));
$('btn-rotate-l')?.addEventListener('click', () => {
  stage.rotateBy(-Math.PI / 2);
  $('btn-spin-360')?.setAttribute('aria-pressed', 'false');
});
$('btn-rotate-r')?.addEventListener('click', () => {
  stage.rotateBy(Math.PI / 2);
  $('btn-spin-360')?.setAttribute('aria-pressed', 'false');
});
$('btn-spin-360')?.addEventListener('click', (e) => {
  const on = stage.toggleSpin();
  e.currentTarget.setAttribute('aria-pressed', String(on));
});
function syncTagsBtn() {
  const btn = $('btn-toggle-tags');
  if (!btn) return;
  const isAllFloors = stage.office.activeFloor === null;
  if (isAllFloors && tags.isShowingAll()) tags.setShowAll(false);
  const on = !isAllFloors && tags.isShowingAll();
  btn.disabled = isAllFloors;
  btn.setAttribute('aria-pressed', String(on));
  btn.title = isAllFloors
    ? 'Nama disembunyikan di tampilan Semua Lantai agar tidak penuh (pilih Lt. 1/2/3 untuk tampilkan semua)'
    : 'Tampilkan / Sembunyikan Semua Nama';
  btn.innerHTML = `<i class="fa-solid ${on ? 'fa-eye' : 'fa-eye-slash'}" aria-hidden="true"></i> Nama`;
}

$('btn-toggle-tags')?.addEventListener('click', () => {
  if (stage.office.activeFloor === null) return;
  tags.toggleAll();
  syncTagsBtn();
  persistFullOfficeState(true);
});
syncTagsBtn();
initMusic({
  onChange: ({ playing, title }) => stage.office.setMusic(playing, title),
});

// ---------- kontrol mode kantor, rapat interaktif & jadwal waktu nyata (real-time) ----------
const modeDrawer = $('mode-drawer');
const modeBtn = $('btn-office-mode');
const quickTimeBtn = $('btn-quick-time');
const clockBadge = $('clock-badge');
const autoScheduleBtn = $('btn-auto-schedule');
const townhallInput = $('townhall-input');

const MODE_SHORT = {
  normal: 'Kerja',
  break: 'Istirahat & Dzuhur',
  prayer: 'Sholat Ashar',
  meeting: 'Rapat',
  focus: 'Fokus',
  afterhours: 'Jam Pulang',
};
const TIME_ICONS = { day: 'fa-sun', sunset: 'fa-cloud-sun', night: 'fa-moon' };
const TIME_ORDER = ['day', 'sunset', 'night'];

let currentMode = 'normal';
let currentTime = 'day';
let autoSchedule = true;
let townhallBusy = false;
let lastScheduleSlot = '';
let restoringState = false;

function getRealClock() {
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return { minutes, hhmm: `${hh}:${mm}` };
}

function getScheduleForMinutes(mins) {
  if (mins >= 7 * 60 + 15 && mins < 12 * 60) {
    return { slot: 'work_morning', wantTime: 'day', wantMode: 'normal', label: 'Jam Kerja (07:15–12:00)' };
  }
  if (mins >= 12 * 60 && mins < 13 * 60) {
    return { slot: 'lunch_dhuhr', wantTime: 'day', wantMode: 'break', label: 'Istirahat Makan & Sholat Dzuhur (12:00–13:00)' };
  }
  if (mins >= 13 * 60 && mins < 14 * 60 + 45) {
    return { slot: 'work_afternoon', wantTime: 'day', wantMode: 'normal', label: 'Jam Kerja Siang (13:00–14:45)' };
  }
  if (mins >= 14 * 60 + 45 && mins < 15 * 60 + 5) {
    return { slot: 'asr_prayer', wantTime: 'day', wantMode: 'prayer', label: 'Waktu Sholat Ashar (14:45)' };
  }
  if (mins >= 15 * 60 + 5 && mins < 15 * 60 + 45) {
    return { slot: 'work_late', wantTime: 'day', wantMode: 'normal', label: 'Jam Kerja Sore (menjelang pulang 15:45)' };
  }
  const wantTime = (mins >= 15 * 60 + 45 && mins < 18 * 60 + 15)
    ? 'sunset'
    : (mins >= 18 * 60 + 15 || mins < 6 * 60) ? 'night' : 'day';
  return { slot: 'afterhours', wantTime, wantMode: 'afterhours', label: 'Jam Pulang Kantor (15:45–07:15)' };
}

function syncAutoScheduleUI() {
  if (!autoScheduleBtn) return;
  autoScheduleBtn.setAttribute('aria-pressed', String(autoSchedule));
  autoScheduleBtn.innerHTML = `<i class="fa-solid fa-arrows-rotate" aria-hidden="true"></i> Jadwal Otomatis (Ikuti Jam Sekarang): ${autoSchedule ? 'ON' : 'OFF'}`;
}

function disableAutoSchedule() {
  if (!autoSchedule) return;
  autoSchedule = false;
  syncAutoScheduleUI();
}

function syncModeClockUI() {
  const { hhmm } = getRealClock();
  if (clockBadge) clockBadge.textContent = `${hhmm} · ${MODE_SHORT[currentMode] || 'Kerja'}`;
  if (quickTimeBtn) {
    quickTimeBtn.innerHTML = `<i class="fa-solid ${TIME_ICONS[currentTime] || 'fa-sun'}" aria-hidden="true"></i>`;
  }
  stage.office.updateScreen({ clock: hhmm });
}

let todoList = []; // { id, agentId, prompt, done, createdAt }
let dismissedDoneKeys = new Set();

function persistFullOfficeState(immediate = false) {
  if (restoringState) return;
  saveOfficeState({
    mode: currentMode,
    timeOfDay: currentTime,
    autoSchedule,
    showAllNames: tags.isShowingAll(),
    view: { kind: view?.kind || 'overview', id: view?.id ?? null },
    todos: todoList,
    dismissedDone: [...dismissedDoneKeys],
    ...stage.office.exportState(),
  }, { immediate });
}

function setOfficeMode(mode, shouldFocus = false, { resetChars = true } = {}) {
  currentMode = mode;
  for (const b of $('mode-list')?.querySelectorAll('[data-mode]') || []) {
    b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
  }
  stage.office.setMode(mode, { resetChars });
  if (shouldFocus) {
    if (mode === 'break') goTo('rooftop');
    else if (mode === 'prayer') goTo('mushola');
    else if (mode === 'meeting') goTo('meeting');
  }
  syncModeClockUI();
  persistFullOfficeState(true);
}

function setTimeMode(time) {
  currentTime = time;
  for (const b of $('time-list')?.querySelectorAll('[data-time]') || []) {
    b.setAttribute('aria-pressed', String(b.dataset.time === time));
  }
  stage.setTimeOfDay(time);
  syncModeClockUI();
  persistFullOfficeState(true);
}

function applyAutoSchedule({ resetChars = true } = {}) {
  if (!autoSchedule) return;
  const { minutes } = getRealClock();
  const { slot, wantTime, wantMode } = getScheduleForMinutes(minutes);
  lastScheduleSlot = slot;
  if (!townhallBusy) {
    if (wantTime !== currentTime) setTimeMode(wantTime);
    if (wantMode !== currentMode) setOfficeMode(wantMode, false, { resetChars });
  }
}

function applySavedOfficeState(saved, { restoreView = true } = {}) {
  if (!saved || typeof saved !== 'object' || !Object.keys(saved).length) return false;
  restoringState = true;
  try {
    if (typeof saved.autoSchedule === 'boolean') {
      autoSchedule = saved.autoSchedule;
      syncAutoScheduleUI();
    }
    if (typeof saved.timeOfDay === 'string' && TIME_ORDER.includes(saved.timeOfDay)) {
      setTimeMode(saved.timeOfDay);
    }
    if (typeof saved.mode === 'string' && MODE_SHORT[saved.mode]) {
      setOfficeMode(saved.mode, false, { resetChars: false });
    }
    if (Array.isArray(saved.todos)) {
      todoList = saved.todos.filter((t) => t && typeof t.prompt === 'string' && typeof t.agentId === 'string');
    }
    if (Array.isArray(saved.dismissedDone)) {
      dismissedDoneKeys = new Set(saved.dismissedDone.filter((k) => typeof k === 'string'));
    }
    stage.office.restoreState(saved);
    if (restoreView && saved.view && !location.hash.slice(1)) {
      const sv = saved.view;
      if (sv.kind === 'floor' && Number.isFinite(sv.id)) {
        goToFloor(sv.id);
      } else if (sv.kind === 'room' && sv.id && rooms.has(sv.id)) {
        goTo(sv.id);
      } else if (sv.kind === 'kitchen' || sv.kind === 'meeting' || sv.kind === 'mushola' || sv.kind === 'rooftop') {
        goTo(sv.kind);
      } else {
        goTo('overview');
      }
    }
    if (typeof saved.showAllNames === 'boolean' && stage.office.activeFloor !== null) {
      tags.setShowAll(saved.showAllNames);
      syncTagsBtn();
    }
    if (autoSchedule) {
      applyAutoSchedule({ resetChars: false });
    }
    syncModeClockUI();
    return true;
  } finally {
    restoringState = false;
  }
}

const closeModeDrawer = () => {
  if (!modeDrawer) return;
  modeDrawer.hidden = true;
  modeBtn?.setAttribute('aria-pressed', 'false');
};
modeBtn?.addEventListener('click', () => {
  if (!modeDrawer) return;
  const open = modeDrawer.hidden;
  modeDrawer.hidden = !open;
  modeBtn.setAttribute('aria-pressed', String(open));
  if (open) {
    $('music-drawer').hidden = true;
    $('btn-playlist')?.setAttribute('aria-pressed', 'false');
  }
});
$('mode-close')?.addEventListener('click', closeModeDrawer);
$('btn-playlist')?.addEventListener('click', closeModeDrawer);

quickTimeBtn?.addEventListener('click', () => {
  disableAutoSchedule();
  const next = TIME_ORDER[(TIME_ORDER.indexOf(currentTime) + 1) % TIME_ORDER.length];
  setTimeMode(next);
});

autoScheduleBtn?.addEventListener('click', () => {
  autoSchedule = !autoSchedule;
  syncAutoScheduleUI();
  if (autoSchedule) applyAutoSchedule({ resetChars: true });
  persistFullOfficeState(true);
});

$('mode-list')?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-mode]');
  if (!btn) return;
  townhallBusy = false;
  disableAutoSchedule();
  setOfficeMode(btn.dataset.mode, true);
  closeModeDrawer();
});

$('time-list')?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-time]');
  if (!btn) return;
  disableAutoSchedule();
  setTimeMode(btn.dataset.time);
});

function launchTownhall(agenda) {
  const topic = String(agenda || townhallInput?.value || '').trim() || 'Sync All-Hands Tim IT';
  townhallBusy = true;
  currentMode = 'meeting';
  for (const b of $('mode-list')?.querySelectorAll('[data-mode]') || []) {
    b.setAttribute('aria-pressed', String(b.dataset.mode === 'meeting'));
  }
  syncModeClockUI();
  goTo('meeting');
  closeModeDrawer();
  stage.office.startTownhall(topic, () => {
    townhallBusy = false;
    setOfficeMode('normal', false);
  });
  persistFullOfficeState(true);
}

$('btn-townhall-start')?.addEventListener('click', () => launchTownhall(townhallInput?.value));
townhallInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    launchTownhall(townhallInput.value);
  }
});
document.querySelectorAll('.townhall-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    if (townhallInput) townhallInput.value = chip.dataset.agenda || chip.textContent;
    launchTownhall(chip.dataset.agenda || chip.textContent);
  });
});

// ---------- daftar lokasi langsung (live locator) karyawan di bawah panel lantai ----------
const staffFinder = $('staff-finder');
const staffToggle = $('staff-toggle');
const staffSearch = $('staff-search');
const staffListEl = $('staff-list');
const staffCountEl = $('staff-count');
const staffRows = new Map();

const shortName = (full) => {
  const clean = String(full || '').split(',')[0].trim();
  if (clean === 'Meja Komando PM') return 'Komando PM';
  return clean.split(/\s+/).slice(0, 2).join(' ');
};
const initialsOf = (full) => {
  const parts = String(full || '').split(',')[0].trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase();
};

function buildStaffFinder() {
  if (!staffListEl) return;
  staffListEl.innerHTML = '';
  for (const a of AGENTS) {
    const div = divisionById(a.division);
    const row = document.createElement('div');
    row.className = 'staff-item';
    row.setAttribute('role', 'listitem');
    row.style.setProperty('--c', div?.color || '#4f7cff');

    const mainBtn = document.createElement('button');
    mainBtn.type = 'button';
    mainBtn.className = 'staff-main';
    mainBtn.title = `Buka chat & arahkan kamera ke ${a.name}`;

    const dotWrap = document.createElement('span');
    dotWrap.className = 'staff-dot-wrap';
    const av = document.createElement('span');
    av.className = 'staff-av';
    av.textContent = initialsOf(a.name);
    const st = document.createElement('span');
    st.className = 'staff-st';
    dotWrap.append(av, st);

    const info = document.createElement('span');
    info.className = 'staff-info';
    const nm = document.createElement('span');
    nm.className = 'staff-name';
    nm.textContent = shortName(a.name);
    const loc = document.createElement('span');
    loc.className = 'staff-loc';
    const locIcon = document.createElement('i');
    locIcon.className = 'fa-solid fa-location-dot';
    locIcon.setAttribute('aria-hidden', 'true');
    const locText = document.createElement('span');
    locText.textContent = `Meja · Lt. ${div?.floor || 1}`;
    loc.append(locIcon, locText);
    info.append(nm, loc);

    mainBtn.append(dotWrap, info);
    mainBtn.addEventListener('click', () => selectAgent(a.id));

    const peekBtn = document.createElement('button');
    peekBtn.type = 'button';
    peekBtn.className = 'staff-peek';
    peekBtn.title = `Arahkan kamera ke posisi ${shortName(a.name)}`;
    peekBtn.setAttribute('aria-label', `Lihat lokasi ${shortName(a.name)}`);
    peekBtn.innerHTML = '<i class="fa-solid fa-crosshairs" aria-hidden="true"></i>';
    peekBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      peekAgent(a.id);
    });

    row.append(mainBtn, peekBtn);
    staffListEl.appendChild(row);
    staffRows.set(a.id, { agent: a, div, row, locIcon, locText, mainBtn });
  }
  if (staffCountEl) staffCountEl.textContent = `(${AGENTS.length})`;
}

let staffEmptyEl = null;
function refreshStaffFinder() {
  if (!staffListEl) return;
  const q = String(staffSearch?.value || '').trim().toLowerCase();
  let visibleCount = 0;

  for (const [id, entry] of staffRows) {
    const loc = stage.office.describeLocation(id);
    entry.locIcon.className = `fa-solid ${loc.icon}`;
    entry.locText.textContent = loc.label;
    entry.mainBtn.title = `${entry.agent.name} (${entry.agent.role})\nLokasi: ${loc.label}\nAktivitas: ${loc.activity}`;

    const isOut = loc.routine !== 'seated' && loc.routine !== 'sitting';
    entry.row.classList.toggle('working', loc.status === 'working');
    entry.row.classList.toggle('done', loc.status === 'done');
    entry.row.classList.toggle('out', loc.status === 'idle' && isOut);
    entry.row.setAttribute('aria-current', String(selectedId === id));

    const match = !q
      || entry.agent.name.toLowerCase().includes(q)
      || entry.agent.role.toLowerCase().includes(q)
      || (entry.div?.name || '').toLowerCase().includes(q)
      || loc.label.toLowerCase().includes(q)
      || loc.activity.toLowerCase().includes(q);
    entry.row.hidden = !match;
    if (match) visibleCount++;
  }

  if (staffCountEl) {
    staffCountEl.textContent = q ? `(${visibleCount}/${AGENTS.length})` : `(${AGENTS.length})`;
  }
  if (!staffEmptyEl) {
    staffEmptyEl = document.createElement('div');
    staffEmptyEl.className = 'staff-empty';
    staffEmptyEl.textContent = 'Tidak ada karyawan cocok.';
    staffListEl.appendChild(staffEmptyEl);
  }
  staffEmptyEl.hidden = visibleCount > 0;
}

staffToggle?.addEventListener('click', () => {
  if (!staffFinder) return;
  const collapsed = staffFinder.classList.toggle('collapsed');
  staffToggle.setAttribute('aria-expanded', String(!collapsed));
});
staffSearch?.addEventListener('input', refreshStaffFinder);
buildStaffFinder();
refreshStaffFinder();

// ---------- Panel kanan: To-Do List & Monitor Tugas ----------
const opsBoard = $('ops-board');
const opsToggle = $('ops-toggle');
const opsListEl = $('ops-list');
const opsCntTodo = $('ops-cnt-todo');
const opsCntWorking = $('ops-cnt-working');
const opsCntDone = $('ops-cnt-done');
const opsTodoForm = $('ops-todo-form');
const opsTodoInput = $('ops-todo-input');
const opsTodoAgent = $('ops-todo-agent');
const opsTodoRun = $('ops-todo-run');
const opsAutopilotBtn = $('ops-autopilot-btn');
const opsQuickDelegate = $('ops-quick-delegate');
let opsTab = 'all';
let lastOpsSig = '';
let autoPilotRunning = false;

if (opsTodoAgent) {
  for (const a of AGENTS) {
    const opt = document.createElement('option');
    opt.value = a.id;
    opt.textContent = `${shortName(a.name)} · ${a.role.split(' ')[0]}`;
    if (a.id === 'komando') opt.selected = true;
    opsTodoAgent.appendChild(opt);
  }
}

const stripPreview = (raw) => String(raw || '')
  .replace(/```[\s\S]*?```/g, '[kode]')
  .replace(/[*_`#>]/g, '')
  .replace(/\s+/g, ' ')
  .trim();

function collectOpsData() {
  const todoItems = [];
  for (const t of todoList) {
    if (!t.done) {
      todoItems.push({
        kind: 'todo',
        source: 'manual',
        todoId: t.id,
        agentId: t.agentId,
        prompt: t.prompt,
        preview: 'Siap dikerjakan (klik Kerjakan untuk kirim perintah)',
        ts: t.createdAt || 0,
      });
    }
  }
  for (const q of panel.getQueuedTasks()) {
    todoItems.push({
      kind: 'todo',
      source: 'queue',
      agentId: q.agentId,
      prompt: stripPreview(q.prompt),
      preview: `Dalam antrean karyawan (#${q.queueIndex + 1})`,
      ts: Date.now() - q.queueIndex,
    });
  }

  const workingItems = [];
  const workingAgentIds = new Set();
  for (const t of panel.getLiveTasks()) {
    workingAgentIds.add(t.agentId);
    const defaultPrev = t.status === 'queued'
      ? 'Dalam antrean delegasi PM…'
      : (t.delegated ? 'Mengerjakan delegasi dari PM…' : 'Sedang menyusun respons…');
    const queueNote = t.queuedCount > 0 ? ` (Antrean +${t.queuedCount})` : '';
    const livePreview = t.activeTool ? `🔧 ${t.activeTool}` : (stripPreview(t.text) || defaultPrev);
    workingItems.push({
      kind: 'working',
      agentId: t.agentId,
      prompt: `${t.delegated ? '[Delegasi] ' : ''}${stripPreview(t.prompt) || 'Memproses perintah…'}${queueNote}`,
      preview: livePreview,
      ts: t.startedAt || Date.now(),
    });
  }
  const pendingMap = getPending();
  for (const [id, item] of Object.entries(pendingMap)) {
    if (workingAgentIds.has(id) || !item?.messages?.length) continue;
    const lastUser = [...item.messages].reverse().find((m) => m.role === 'user');
    workingAgentIds.add(id);
    workingItems.push({
      kind: 'working',
      agentId: id,
      prompt: stripPreview(lastUser?.content) || 'Tugas tertunda',
      preview: 'Menunggu proses / koneksi server…',
      ts: item.updatedAt || 0,
    });
  }

  const doneItems = [];
  for (const t of todoList) {
    if (t.done) {
      doneItems.push({
        kind: 'done',
        source: 'manual',
        todoId: t.id,
        agentId: t.agentId,
        prompt: t.prompt,
        preview: 'Ditandai selesai dari daftar To-Do',
        ts: t.doneAt || t.createdAt || 0,
      });
    }
  }
  const allHist = getAllHistories();
  for (const [id, list] of Object.entries(allHist)) {
    if (!Array.isArray(list) || !list.length) continue;
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].role === 'assistant') {
        const userMsg = i > 0 && list[i - 1]?.role === 'user' ? list[i - 1] : null;
        if (!userMsg) break;
        const doneKey = `${id}:${userMsg.ts || userMsg.content.slice(0, 48)}`;
        if (dismissedDoneKeys.has(doneKey)) break;
        doneItems.push({
          kind: 'done',
          source: 'history',
          doneKey,
          agentId: id,
          prompt: stripPreview(userMsg.content) || 'Tugas selesai',
          preview: stripPreview(list[i].content),
          ts: list[i].ts || userMsg.ts || i,
        });
        break;
      }
    }
  }
  doneItems.sort((a, b) => (b.ts || 0) - (a.ts || 0));

  return { todoItems, workingItems, doneItems };
}

function refreshOpsBoard() {
  if (!opsListEl) return;
  syncAutopilotBtn();
  const { todoItems, workingItems, doneItems } = collectOpsData();

  if (opsCntTodo) opsCntTodo.textContent = String(todoItems.length);
  if (opsCntWorking) opsCntWorking.textContent = String(workingItems.length);
  if (opsCntDone) opsCntDone.textContent = String(doneItems.length);

  let items = [];
  if (opsTab === 'todo') items = todoItems;
  else if (opsTab === 'working') items = workingItems;
  else if (opsTab === 'done') items = doneItems;
  else items = [...workingItems, ...todoItems, ...doneItems.slice(0, 8)];

  const sig = `${opsTab}|${todoItems.length}|${workingItems.length}|${doneItems.length}|` + items
    .map((it) => `${it.kind}:${it.todoId || ''}:${it.doneKey || ''}:${it.agentId}:${it.prompt.slice(0, 32)}:${it.preview.slice(0, 40)}`)
    .join('||');
  if (sig === lastOpsSig) return;
  lastOpsSig = sig;

  opsListEl.innerHTML = '';
  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'ops-empty';
    empty.innerHTML = opsTab === 'working'
      ? 'Belum ada tugas yang sedang diproses.'
      : opsTab === 'done'
        ? 'Belum ada tugas yang selesai.'
        : 'Belum ada tugas.<br/>Ketik di atas untuk membuat daftar To-Do atau klik <b>Kerjakan</b> untuk langsung memerintahkan tim.';
    opsListEl.appendChild(empty);
    return;
  }

  for (const it of items) {
    const a = agentById(it.agentId);
    const div = a ? divisionById(a.division) : null;
    if (!a) continue;

    const card = document.createElement('div');
    card.className = 'ops-card';
    card.setAttribute('role', 'listitem');
    card.style.setProperty('--c', div?.color || '#4f7cff');

    const top = document.createElement('div');
    top.className = 'ops-card-top';
    const who = document.createElement('span');
    who.className = 'ops-who';
    const av = document.createElement('span');
    av.className = 'ops-av';
    av.textContent = initialsOf(a.name);
    const nm = document.createElement('span');
    nm.textContent = shortName(a.name);
    who.append(av, nm);

    const badge = document.createElement('span');
    badge.className = `ops-badge ${it.kind}`;
    badge.textContent = it.kind === 'working' ? 'Proses' : it.kind === 'done' ? 'Selesai' : 'To-Do';
    top.append(who, badge);

    const promptEl = document.createElement('div');
    promptEl.className = 'ops-prompt';
    promptEl.textContent = it.prompt;

    const previewEl = document.createElement('div');
    previewEl.className = 'ops-preview';
    previewEl.textContent = it.preview;

    card.append(top, promptEl, previewEl);

    if (it.kind === 'todo' && it.source === 'manual') {
      const actions = document.createElement('div');
      actions.className = 'ops-card-actions';

      const runBtn = document.createElement('button');
      runBtn.type = 'button';
      runBtn.className = 'ops-act-btn run';
      runBtn.innerHTML = '<i class="fa-solid fa-play" aria-hidden="true"></i> Kerjakan';
      runBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        todoList = todoList.filter((t) => t.id !== it.todoId);
        persistFullOfficeState(false);
        panel.dispatchTask(it.agentId, it.prompt);
        lastOpsSig = '';
        refreshOpsBoard();
      });

      const doneBtn = document.createElement('button');
      doneBtn.type = 'button';
      doneBtn.className = 'ops-act-btn check';
      doneBtn.title = 'Tandai selesai';
      doneBtn.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i>';
      doneBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const found = todoList.find((t) => t.id === it.todoId);
        if (found) {
          found.done = true;
          found.doneAt = Date.now();
          persistFullOfficeState(false);
          lastOpsSig = '';
          refreshOpsBoard();
        }
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'ops-act-btn del';
      delBtn.title = 'Hapus dari To-Do';
      delBtn.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        todoList = todoList.filter((t) => t.id !== it.todoId);
        persistFullOfficeState(false);
        lastOpsSig = '';
        refreshOpsBoard();
      });

      actions.append(runBtn, doneBtn, delBtn);
      card.appendChild(actions);
    } else if (it.kind === 'working') {
      const actions = document.createElement('div');
      actions.className = 'ops-card-actions';
      const stopBtn = document.createElement('button');
      stopBtn.type = 'button';
      stopBtn.className = 'ops-act-btn stop';
      stopBtn.title = 'Hentikan eksekusi agen ini';
      stopBtn.innerHTML = '<i class="fa-solid fa-stop" aria-hidden="true"></i> Stop';
      stopBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        panel.stopTask(it.agentId);
      });
      actions.appendChild(stopBtn);
      card.appendChild(actions);
    } else if (it.kind === 'done') {
      const actions = document.createElement('div');
      actions.className = 'ops-card-actions';
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'ops-act-btn del';
      delBtn.title = 'Bersihkan dari daftar';
      delBtn.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i> Hapus';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (it.source === 'manual') todoList = todoList.filter((t) => t.id !== it.todoId);
        else if (it.doneKey) dismissedDoneKeys.add(it.doneKey);
        persistFullOfficeState(false);
        lastOpsSig = '';
        refreshOpsBoard();
      });
      actions.appendChild(delBtn);
      card.appendChild(actions);
    }

    card.addEventListener('click', () => selectAgent(it.agentId));
    opsListEl.appendChild(card);
  }
}

opsTodoForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const prompt = (opsTodoInput?.value || '').trim();
  const agentId = opsTodoAgent?.value || 'komando';
  if (!prompt) return;
  todoList.unshift({
    id: `td_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    agentId,
    prompt,
    done: false,
    createdAt: Date.now(),
  });
  if (opsTodoInput) opsTodoInput.value = '';
  persistFullOfficeState(false);
  lastOpsSig = '';
  refreshOpsBoard();
});

opsTodoRun?.addEventListener('click', () => {
  const prompt = (opsTodoInput?.value || '').trim();
  const agentId = opsTodoAgent?.value || 'komando';
  if (!prompt) return;
  if (opsTodoInput) opsTodoInput.value = '';
  panel.dispatchTask(agentId, prompt);
  lastOpsSig = '';
  refreshOpsBoard();
});

function syncAutopilotBtn() {
  if (!opsAutopilotBtn) return;
  const pendingTodos = todoList.filter((t) => !t.done).length;
  const shouldShow = autoPilotRunning || pendingTodos > 0;
  opsAutopilotBtn.hidden = !shouldShow;
  opsAutopilotBtn.classList.toggle('running', autoPilotRunning);
  if (autoPilotRunning) {
    opsAutopilotBtn.innerHTML = `<i class="fa-solid fa-gear" aria-hidden="true"></i><span>Auto-Pilot Aktif · Sisa ${pendingTodos} To-Do (Klik Stop)</span>`;
  } else {
    opsAutopilotBtn.innerHTML = `<i class="fa-solid fa-robot" aria-hidden="true"></i><span>Auto-Run Semua To-Do (${pendingTodos})</span>`;
  }
}

function stepAutoPilot() {
  if (!autoPilotRunning) return;
  if (panel.getLiveTasks().length > 0) return;
  const next = [...todoList].reverse().find((t) => !t.done);
  if (!next) {
    autoPilotRunning = false;
    syncAutopilotBtn();
    showTaskToast({
      agentId: 'komando',
      title: 'Auto-Pilot To-Do Selesai',
      output: 'Seluruh daftar To-Do selesai dikerjakan oleh tim AI.',
    });
    return;
  }
  todoList = todoList.filter((t) => t.id !== next.id);
  persistFullOfficeState(false);
  panel.dispatchTask(next.agentId, next.prompt);
  lastOpsSig = '';
  refreshOpsBoard();
}

opsAutopilotBtn?.addEventListener('click', () => {
  if (autoPilotRunning) {
    autoPilotRunning = false;
    syncAutopilotBtn();
    return;
  }
  if (!todoList.some((t) => !t.done)) return;
  autoPilotRunning = true;
  syncAutopilotBtn();
  stepAutoPilot();
});

opsToggle?.addEventListener('click', () => {
  if (!opsBoard) return;
  const collapsed = opsBoard.classList.toggle('collapsed');
  opsToggle.setAttribute('aria-expanded', String(!collapsed));
});
for (const tabBtn of document.querySelectorAll('.ops-tab')) {
  tabBtn.addEventListener('click', () => {
    opsTab = tabBtn.dataset.tab || 'all';
    for (const b of document.querySelectorAll('.ops-tab')) {
      b.setAttribute('aria-selected', String(b === tabBtn));
    }
    lastOpsSig = '';
    refreshOpsBoard();
  });
}
opsQuickDelegate?.addEventListener('click', () => selectAgent('komando'));
refreshOpsBoard();

// Sinkronkan jam real-time setiap detik, update lokasi & monitor tugas karyawan, serta simpan state kantor berkala ke DB + localStorage
syncAutoScheduleUI();
syncModeClockUI();
setInterval(() => {
  const { minutes } = getRealClock();
  if (autoSchedule) {
    const { slot, wantTime, wantMode } = getScheduleForMinutes(minutes);
    if (slot !== lastScheduleSlot && !townhallBusy) {
      lastScheduleSlot = slot;
      if (wantTime !== currentTime) setTimeMode(wantTime);
      if (wantMode !== currentMode) setOfficeMode(wantMode, false);
    }
  }
  syncModeClockUI();
  refreshStaffFinder();
  refreshOpsBoard();
  syncAutopilotBtn();
  stepAutoPilot();
}, 1000);

setInterval(() => persistFullOfficeState(false), 3000);
addEventListener('beforeunload', () => persistFullOfficeState(true));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') persistFullOfficeState(true);
});
const controlsModal = $('controls-modal');
$('btn-controls')?.addEventListener('click', () => { if (controlsModal) controlsModal.hidden = !controlsModal.hidden; });
$('btn-controls-close')?.addEventListener('click', () => { if (controlsModal) controlsModal.hidden = true; });
controlsModal?.addEventListener('click', (e) => { if (e.target === controlsModal) controlsModal.hidden = true; });

addEventListener('keydown', (e) => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') || e.target?.isContentEditable;
  if (e.key === 'Escape') {
    if (controlsModal && !controlsModal.hidden) controlsModal.hidden = true;
    else if (gitModal && !gitModal.hidden) gitModal.hidden = true;
    else if (wsModal && !wsModal.hidden) wsModal.hidden = true;
    else if (selectedId) closeChat(true);
    return;
  }
  if (typing) return;
  const k = e.key.toLowerCase();
  if (k === 'q' && selectedId) {
    e.preventDefault();
    closeChat(true);
  } else if (e.key === '?' || k === 'h') {
    if (controlsModal) controlsModal.hidden = !controlsModal.hidden;
  } else if (k === 'm') {
    staffToggle?.click();
  } else if (k === 'b') {
    opsToggle?.click();
  } else if (k === 'v') {
    $('music-play')?.click();
  } else if (k === 'c') {
    selectAgent(selectedId || 'komando');
  }
});
addEventListener('resize', () => requestAnimationFrame(setInset));
mobile.addEventListener?.('change', () => requestAnimationFrame(setInset));

// ---------- pemilih workspace & OpenClaw 2.0 AI Resource Hub ----------
const wsBtn = $('btn-workspace');
const wsLabel = $('ws-label');
const wsModal = $('workspace-modal');
const wsClose = $('btn-ws-close');
const wsCurPath = $('ws-current-path');
const wsManualForm = $('ws-manual-form');
const wsPathInput = $('ws-path-input');
const wsUpBtn = $('btn-ws-up');
const wsBrowsePathEl = $('ws-browse-path');
const wsUseBrowsedBtn = $('btn-ws-use-browsed');
const wsDirListEl = $('ws-dir-list');
const wsErrEl = $('ws-error');
const ocScanBtn = $('oc-scan-btn');
const ocProvidersEl = $('oc-providers');
const ocConfigForm = $('oc-config-form');
const ocLocalUrl = $('oc-local-url');
const ocModelLeader = $('oc-model-leader');
const ocModelTeam = $('oc-model-team');
const ocModelsDatalist = $('oc-models-datalist');
const ocSaveMsg = $('oc-save-msg');
let currentBrowsedDir = '';
let currentParentDir = null;

function syncWorkspaceBadge(wsPath) {
  if (!wsPath) return;
  const parts = String(wsPath).replace(/\/+$/, '').split('/').filter(Boolean);
  const name = parts[parts.length - 1] || wsPath;
  if (wsLabel) wsLabel.textContent = `Project: ${name}`;
  if (wsBtn) wsBtn.title = `Workspace OpenClaw 2.0 aktif: ${wsPath}`;
  if (wsCurPath) wsCurPath.textContent = wsPath;
}

function renderBrowseResult(data) {
  if (!data) return;
  if (data.workspace) syncWorkspaceBadge(data.workspace);
  const b = data.browse;
  if (!b) return;
  currentBrowsedDir = b.current;
  currentParentDir = b.parent || null;
  if (wsBrowsePathEl) wsBrowsePathEl.textContent = b.current;
  if (wsPathInput) wsPathInput.value = b.current;
  if (wsUpBtn) wsUpBtn.disabled = !currentParentDir;
  if (!wsDirListEl) return;
  wsDirListEl.innerHTML = '';
  if (!b.dirs?.length) {
    wsDirListEl.innerHTML = '<div class="ops-empty">Tidak ada sub-folder di sini.</div>';
    return;
  }
  for (const d of b.dirs) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'ws-dir-item';
    item.innerHTML = `<i class="fa-solid fa-folder" aria-hidden="true"></i><span class="ws-dir-name"></span>${d.isProject ? '<span class="ws-badge">Project</span>' : ''}`;
    item.querySelector('.ws-dir-name').textContent = d.name;
    item.addEventListener('click', () => loadWorkspaceBrowser(d.path));
    wsDirListEl.appendChild(item);
  }
}

async function loadWorkspaceBrowser(browsePath = '') {
  if (wsErrEl) wsErrEl.hidden = true;
  try {
    const data = await fetchWorkspace(browsePath);
    renderBrowseResult(data);
  } catch (err) {
    if (wsErrEl) {
      wsErrEl.hidden = false;
      wsErrEl.textContent = err?.message || 'Gagal membaca folder.';
    }
  }
}

async function applyWorkspaceChoice(targetPath) {
  if (wsErrEl) wsErrEl.hidden = true;
  try {
    const data = await setWorkspacePath(targetPath);
    renderBrowseResult(data);
    if (wsModal) wsModal.hidden = true;
    refreshGitBadge();
    showTaskToast({
      agentId: 'komando',
      title: 'Workspace OpenClaw 2.0 diperbarui',
      output: data.workspace,
    });
  } catch (err) {
    if (wsErrEl) {
      wsErrEl.hidden = false;
      wsErrEl.textContent = err?.message || 'Folder tidak valid.';
    }
  }
}

async function loadOpenClawResources() {
  if (!ocProvidersEl) return;
  ocProvidersEl.innerHTML = '<span class="ws-sub">Memindai 9router / Ollama / LM Studio…</span>';
  if (ocSaveMsg) ocSaveMsg.textContent = '';
  try {
    const data = await fetchOpenClawResources();
    if (data?.config) {
      if (ocLocalUrl && !ocLocalUrl.value) ocLocalUrl.value = data.config.localUrl || '';
      else if (ocLocalUrl && data.config.localUrl) ocLocalUrl.value = data.config.localUrl;
      if (ocModelLeader && data.config.leaderModel) ocModelLeader.value = data.config.leaderModel;
      if (ocModelTeam && data.config.teamModel) ocModelTeam.value = data.config.teamModel;
    }
    const allModels = [];
    ocProvidersEl.innerHTML = '';
    for (const p of data?.providers || []) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `oc-chip${p.online ? ' online' : ''}`;
      chip.innerHTML = `<span class="dot"></span><span></span>`;
      chip.querySelector('span:last-child').textContent = p.online
        ? `${p.label} ON (${p.models?.length || 0} model)`
        : `${p.label} offline`;
      chip.title = p.url;
      chip.addEventListener('click', () => {
        if (ocLocalUrl) ocLocalUrl.value = p.url;
        if (p.online && p.models?.length) {
          const firstLocal = `local:${p.models[0]}`;
          if (ocModelLeader) ocModelLeader.value = firstLocal;
          if (ocModelTeam) ocModelTeam.value = `local:${p.models[Math.min(1, p.models.length - 1)]}`;
        }
        if (ocSaveMsg) ocSaveMsg.textContent = `Siap pakai ${p.label} — klik Terapkan`;
      });
      ocProvidersEl.appendChild(chip);
      if (p.online && Array.isArray(p.models)) {
        for (const m of p.models) allModels.push(`local:${m}`);
      }
    }
    if (ocModelsDatalist) {
      ocModelsDatalist.innerHTML = '';
      for (const m of [...new Set(allModels)].slice(0, 60)) {
        const opt = document.createElement('option');
        opt.value = m;
        ocModelsDatalist.appendChild(opt);
      }
    }
  } catch (err) {
    ocProvidersEl.innerHTML = `<span class="ws-sub">${err?.message || 'Gagal memindai provider lokal.'}</span>`;
  }
}

wsBtn?.addEventListener('click', () => {
  if (!wsModal) return;
  wsModal.hidden = false;
  loadWorkspaceBrowser();
  loadOpenClawResources();
});
ocScanBtn?.addEventListener('click', () => loadOpenClawResources());
ocConfigForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (wsErrEl) wsErrEl.hidden = true;
  if (ocSaveMsg) ocSaveMsg.textContent = 'Menyimpan…';
  try {
    const res = await saveOpenClawConfig({
      localUrl: ocLocalUrl?.value || '',
      modelLeader: ocModelLeader?.value || '',
      modelTeam: ocModelTeam?.value || '',
    });
    if (res?.config) {
      config.demo = Boolean(res.config.demo);
      const banner = $('banner');
      if (banner) banner.hidden = !(config.offline || (config.demo && selectedId));
    }
    if (ocSaveMsg) ocSaveMsg.textContent = 'Tersimpan ke .env & aktif!';
    showTaskToast({
      agentId: 'komando',
      title: 'Konfigurasi OpenClaw 2.0 Aktif',
      output: `${res?.config?.localUrl || ''} · ${res?.config?.leaderModel || ''}`,
    });
  } catch (err) {
    if (ocSaveMsg) ocSaveMsg.textContent = '';
    if (wsErrEl) {
      wsErrEl.hidden = false;
      wsErrEl.textContent = err?.message || 'Gagal menyimpan konfigurasi OpenClaw 2.0.';
    }
  }
});
wsClose?.addEventListener('click', () => { if (wsModal) wsModal.hidden = true; });
wsModal?.addEventListener('click', (e) => { if (e.target === wsModal) wsModal.hidden = true; });
wsUpBtn?.addEventListener('click', () => { if (currentParentDir) loadWorkspaceBrowser(currentParentDir); });
wsUseBrowsedBtn?.addEventListener('click', () => { if (currentBrowsedDir) applyWorkspaceChoice(currentBrowsedDir); });
wsManualForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const val = wsPathInput?.value.trim();
  if (val) applyWorkspaceChoice(val);
});

// ---------- Panel Git Status, Diff Viewer, Undo 1-Klik & Memori Proyek ----------
const gitBtn = $('btn-git-status');
const gitDirtyBadge = $('git-dirty-badge');
const gitModal = $('git-modal');
const gitClose = $('btn-git-close');
const gitRefreshBtn = $('btn-git-refresh');
const gitBranchSub = $('git-branch-sub');
const gitModalCount = $('git-modal-count');
const gitFileListEl = $('git-file-list');
const gitDiffTitle = $('git-diff-title');
const gitDiffViewer = $('git-diff-viewer');
const gitPanelDiff = $('git-panel-diff');
const gitPanelMem = $('git-panel-memory');
const gitMemoryText = $('git-memory-text');
const gitMemSave = $('btn-mem-save');
const gitMemClear = $('btn-mem-clear');
const gitErrEl = $('git-error');
let activeGitFile = '';

function renderDiffViewer(diffText, title = '') {
  if (gitDiffTitle) gitDiffTitle.textContent = title || 'Pilih file untuk melihat diff';
  if (!gitDiffViewer) return;
  gitDiffViewer.innerHTML = '';
  const raw = String(diffText || '').trimEnd();
  if (!raw) {
    const empty = document.createElement('div');
    empty.className = 'diff-line meta';
    empty.textContent = 'Belum ada diff untuk ditampilkan.';
    gitDiffViewer.appendChild(empty);
    return;
  }
  for (const line of raw.split('\n')) {
    const row = document.createElement('div');
    let cls = 'diff-line';
    if (line.startsWith('@@')) cls += ' hunk';
    else if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('diff ') || line.startsWith('index ')) cls += ' meta';
    else if (line.startsWith('+')) cls += ' add';
    else if (line.startsWith('-')) cls += ' del';
    row.className = cls;
    row.textContent = line || ' ';
    gitDiffViewer.appendChild(row);
  }
}

async function loadGitDiff(filePath) {
  activeGitFile = filePath || '';
  if (gitFileListEl) {
    for (const row of gitFileListEl.querySelectorAll('.git-file-row')) {
      row.setAttribute('aria-current', String(row.dataset.file === activeGitFile));
    }
  }
  renderDiffViewer('', activeGitFile ? `Memuat diff ${activeGitFile}…` : 'Memuat diff…');
  try {
    const res = await fetchGitDiff(activeGitFile);
    renderDiffViewer(res.diff, activeGitFile ? `Diff: ${activeGitFile}` : 'Diff seluruh perubahan');
  } catch (err) {
    if (gitErrEl) {
      gitErrEl.hidden = false;
      gitErrEl.textContent = err?.message || 'Gagal memuat Git diff.';
    }
  }
}

function renderGitFiles(data) {
  const files = Array.isArray(data?.files) ? data.files : [];
  if (gitDirtyBadge) {
    gitDirtyBadge.textContent = String(files.length);
    gitDirtyBadge.hidden = files.length === 0;
  }
  if (gitModalCount) gitModalCount.textContent = String(files.length);
  if (gitBranchSub) {
    gitBranchSub.textContent = data?.isRepo
      ? `Branch: ${data.branch || 'HEAD'} · ${files.length} file berubah di workspace aktif`
      : 'Folder workspace belum memakai Git repository (hanya Memori Proyek yang aktif).';
  }
  if (gitMemoryText && typeof data?.memory === 'string' && document.activeElement !== gitMemoryText) {
    gitMemoryText.value = data.memory;
  }
  if (!gitFileListEl) return;
  gitFileListEl.innerHTML = '';

  if (!data?.isRepo) {
    gitFileListEl.innerHTML = '<div class="ops-empty">Workspace ini belum memiliki <code>.git</code>. Anda tetap dapat mengelola Memori Proyek di tab sebelahnya.</div>';
    renderDiffViewer('', 'Bukan repo Git');
    return;
  }
  if (!files.length) {
    gitFileListEl.innerHTML = '<div class="ops-empty">Bersih! Belum ada file yang diubah oleh AI.</div>';
    renderDiffViewer('', 'Working tree bersih');
    return;
  }

  for (const f of files) {
    const row = document.createElement('div');
    row.className = 'git-file-row';
    row.dataset.file = f.path;
    row.setAttribute('aria-current', String(f.path === activeGitFile));

    const pill = document.createElement('span');
    const isNew = f.code === '??' || f.code.includes('A');
    const isDel = f.code.includes('D');
    pill.className = `git-status-pill${isNew ? ' new' : isDel ? ' del' : ''}`;
    pill.textContent = f.status;

    const pEl = document.createElement('span');
    pEl.className = 'git-file-path';
    pEl.textContent = f.path;
    pEl.title = f.path;

    const btns = document.createElement('span');
    btns.className = 'git-row-btns';

    const diffBtn = document.createElement('button');
    diffBtn.type = 'button';
    diffBtn.className = 'mini-btn';
    diffBtn.textContent = 'Diff';
    diffBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      loadGitDiff(f.path);
    });

    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'mini-btn git-undo-btn';
    undoBtn.innerHTML = '<i class="fa-solid fa-rotate-left" aria-hidden="true"></i> Undo';
    undoBtn.title = `Batalkan editan AI pada ${f.path}`;
    undoBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      undoBtn.disabled = true;
      try {
        const res = await revertGitFileApi(f.path);
        if (activeGitFile === f.path) activeGitFile = '';
        renderGitFiles(res);
        showTaskToast({
          agentId: 'komando',
          title: 'Perubahan Dibatalkan (Undo)',
          output: res.message || `File ${f.path} dikembalikan.`,
        });
      } catch (err) {
        if (gitErrEl) {
          gitErrEl.hidden = false;
          gitErrEl.textContent = err?.message || 'Gagal membatalkan perubahan file.';
        }
      } finally {
        undoBtn.disabled = false;
      }
    });

    btns.append(diffBtn, undoBtn);
    row.append(pill, pEl, btns);
    row.addEventListener('click', () => loadGitDiff(f.path));
    gitFileListEl.appendChild(row);
  }
}

async function refreshGitBadge() {
  if (config.offline || (config.needsCode && !getCode())) return;
  try {
    const data = await fetchGitStatus();
    if (gitDirtyBadge) {
      const n = Array.isArray(data?.files) ? data.files.length : 0;
      gitDirtyBadge.textContent = String(n);
      gitDirtyBadge.hidden = n === 0;
    }
    return data;
  } catch {
    return null;
  }
}

async function loadGitModal() {
  if (gitErrEl) gitErrEl.hidden = true;
  try {
    const data = await fetchGitStatus();
    renderGitFiles(data);
    const files = Array.isArray(data?.files) ? data.files : [];
    const target = files.find((f) => f.path === activeGitFile)?.path || files[0]?.path || '';
    if (target) await loadGitDiff(target);
  } catch (err) {
    if (gitErrEl) {
      gitErrEl.hidden = false;
      gitErrEl.textContent = err?.message || 'Gagal memuat Git status.';
    }
  }
}

function setGitTab(tabName) {
  for (const btn of document.querySelectorAll('.git-tab')) {
    btn.setAttribute('aria-selected', String(btn.dataset.gitTab === tabName));
  }
  if (gitPanelDiff) gitPanelDiff.hidden = tabName !== 'diff';
  if (gitPanelMem) gitPanelMem.hidden = tabName !== 'memory';
}

gitBtn?.addEventListener('click', () => {
  if (!gitModal) return;
  gitModal.hidden = false;
  setGitTab('diff');
  loadGitModal();
});
gitClose?.addEventListener('click', () => { if (gitModal) gitModal.hidden = true; });
gitModal?.addEventListener('click', (e) => { if (e.target === gitModal) gitModal.hidden = true; });
gitRefreshBtn?.addEventListener('click', () => loadGitModal());
for (const btn of document.querySelectorAll('.git-tab')) {
  btn.addEventListener('click', () => setGitTab(btn.dataset.gitTab || 'diff'));
}

gitMemSave?.addEventListener('click', async () => {
  if (!gitMemoryText) return;
  if (gitErrEl) gitErrEl.hidden = true;
  gitMemSave.disabled = true;
  try {
    await saveProjectMemoryApi({ content: gitMemoryText.value, mode: 'replace' });
    showTaskToast({
      agentId: 'komando',
      title: 'Memori Proyek Disimpan',
      output: 'Semua karyawan AI kini otomatis membaca pembaruan .kantor-memory.md.',
    });
  } catch (err) {
    if (gitErrEl) {
      gitErrEl.hidden = false;
      gitErrEl.textContent = err?.message || 'Gagal menyimpan memori proyek.';
    }
  } finally {
    gitMemSave.disabled = false;
  }
});

gitMemClear?.addEventListener('click', async () => {
  if (!gitMemoryText) return;
  gitMemoryText.value = '';
  try {
    await saveProjectMemoryApi({ content: '', mode: 'replace' });
    showTaskToast({
      agentId: 'komando',
      title: 'Memori Proyek Dikosongkan',
      output: '.kantor-memory.md telah dibersihkan.',
    });
  } catch (err) {
    if (gitErrEl) {
      gitErrEl.hidden = false;
      gitErrEl.textContent = err?.message || 'Gagal mengosongkan memori proyek.';
    }
  }
});

// ---------- gate kode akses ----------
function showGate(msg) {
  $('gate').hidden = false;
  const err = $('gate-error');
  err.hidden = !msg;
  err.textContent = msg || '';
  setTimeout(() => $('gate-input').focus(), 50);
}

$('gate-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const code = $('gate-input').value.trim();
  if (!code) return;
  try {
    const r = await fetch('/api/verify', { headers: { 'x-access-code': code } });
    if (r.ok) {
      setCode(code);
      $('gate').hidden = true;
      $('gate-input').value = '';
      await syncServerState();
      panel.resumePending();
      return;
    }
    showGate(r.status === 401 ? 'Kode salah.' : 'Server menolak. Coba lagi.');
  } catch {
    showGate('Tidak bisa menghubungi server.');
  }
});

// Tampilkan UI & #bottom-bar segera begitu frame 3D siap tanpa menunggu panggilan jaringan
const revealApp = () => {
  if (stage.frames < 2) return requestAnimationFrame(revealApp);
  document.body.classList.add('ready');
  $('loading')?.classList.add('gone');
  setTimeout(() => $('loading')?.remove(), 900);
};
revealApp();

// ---------- start ----------
(async function start() {
  const localSaved = getOfficeState();
  const hasLocal = applySavedOfficeState(localSaved, { restoreView: true });
  if (!hasLocal) {
    applyAutoSchedule({ resetChars: true });
    goTo('overview');
  }
  refreshStaffFinder();

  const cfg = await fetchConfig();
  Object.assign(config, cfg);
  if (cfg.workspace) syncWorkspaceBadge(cfg.workspace);

  const banner = $('banner');
  if (config.offline) {
    banner.hidden = false;
    banner.textContent = 'Backend belum jalan. Jalankan "npm run dev" atau "npm start" agar chat bisa dipakai.';
  } else if (config.demo) {
    banner.textContent = 'Mode demo: hubungkan 9router / LOCAL_LLM_URL di .env agar tim IT bisa menjawab sungguhan.';
  }
  banner.hidden = !(config.offline || (config.demo && selectedId));
  if (config.needsCode && !getCode()) showGate('');

  if (!config.offline && (!config.needsCode || getCode())) {
    const syncedOffice = await syncServerState();
    refreshOpsBoard();
    if (syncedOffice && (syncedOffice.updatedAt || 0) > (localSaved?.updatedAt || 0)) {
      applySavedOfficeState(syncedOffice, { restoreView: true });
      refreshStaffFinder();
    }
  }

  // buka karyawan dari URL, mis. http://localhost:5173/#komando
  const hash = decodeURIComponent(location.hash.slice(1));
  if (hash && byId.has(hash)) selectAgent(hash);

  if (!config.offline && (!config.needsCode || getCode())) {
    panel.resumePending();
    refreshGitBadge();
  }
})();

window.__kantor = { stage, selectAgent, goTo };
