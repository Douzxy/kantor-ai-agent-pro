// Mode Jalan: karakter Bos (user) dikendalikan langsung dengan WASD / panah / klik lantai.
import * as THREE from 'three';
import { createCharacter } from './character.js';
import { ROOM_W, ROOM_D, floorY, KITCHEN_POS, MEETING_POS, MUSHOLA_POS } from './office.js';

const R = 0.25; // radius badan untuk tabrakan
const WALK_SPEED = 3.2;
const RUN_SPEED = 5.4;
const TOWER_X = 12.2;
const TOWER_Z = 10.2;
const LIFT = { x: 0, z: -7.2 };
const NEAR_DIST = 1.8;
const SPOT_DIST = 1.45;
const MOVE_KEYS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);

export function createBossMode(stage, { onNear, onSpot, onLift, onFloor, onRoom, onInteract } = {}) {
  const { office } = stage;
  const walled = [
    ...[...office.rooms.values()].map((r) => ({ cx: r.cx, cz: r.cz, floor: r.floor, col: r.col })),
    { cx: KITCHEN_POS.x, cz: KITCHEN_POS.z, floor: 1, col: 1 },
    { cx: MEETING_POS.x, cz: MEETING_POS.z, floor: 3, col: 1 },
    { cx: MUSHOLA_POS.x, cz: MUSHOLA_POS.z, floor: 3, col: 0 },
  ];

  function walkable(x, z, f) {
    if (Math.abs(x) > TOWER_X || Math.abs(z) > TOWER_Z) return false;
    if (Math.abs(x) < 1.1 + R && z > -9.6 - R && z < -8.0 + R) return false; // inti lift
    for (const o of office.obstacles || []) {
      if (o.floor !== f) continue;
      if (x > o.minX - R && x < o.maxX + R && z > o.minZ - R && z < o.maxZ + R) return false;
    }
    const hx = ROOM_W / 2;
    const hz = ROOM_D / 2;
    for (const r of walled) {
      if (r.floor !== f) continue;
      const lx = x - r.cx;
      const lz = z - r.cz;
      if (Math.abs(lx) >= hx + 0.3 + R || Math.abs(lz) >= hz + 0.3 + R) continue; // di luar ruangan ini
      if (Math.abs(lx) <= hx - R && Math.abs(lz) <= hz - R) return true; // di dalam ruangan
      const doorSide = r.col === 0 ? 1 : -1; // pintu di sisi koridor tengah, z lokal 1..3
      return lx * doorSide > 0 && lz >= 1 + R && lz <= 3 - R;
    }
    return true;
  }

  const agent = {
    id: 'boss',
    name: 'Bos PM (Anda)',
    role: 'PM & Head of IT',
    leader: true,
    look: { skin: 1, hair: '#111827', style: 'short', glasses: true },
  };
  const c = createCharacter(agent, '#f59e0b', 0);
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.58, 32),
    new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
  );
  marker.rotation.x = -Math.PI / 2;
  marker.position.y = 0.03;
  c.root.add(marker);

  let active = false;
  let floor = null;
  let target = null;
  let near = null;
  let nearSpot = null;
  let activeSpot = null;
  let prevPos = null;
  let inLift = false;
  let curRoom = null;
  const keys = new Set();
  const pos = c.root.position;

  function detectRoom(x, z, f) {
    const hx = ROOM_W / 2;
    const hz = ROOM_D / 2;
    for (const [id, r] of office.rooms) {
      if (r.floor === f && Math.abs(x - r.cx) <= hx && Math.abs(z - r.cz) <= hz) return id;
    }
    if (f === 1 && Math.abs(x - KITCHEN_POS.x) <= hx && Math.abs(z - KITCHEN_POS.z) <= hz) return 'kitchen';
    if (f === 3 && Math.abs(x - MEETING_POS.x) <= hx && Math.abs(z - MEETING_POS.z) <= hz) return 'meeting';
    if (f === 3 && Math.abs(x - MUSHOLA_POS.x) <= hx && Math.abs(z - MUSHOLA_POS.z) <= hz) return 'mushola';
    if (f === 3 && x > 0.8 && z > 0.2) return 'rooftop';
    return '';
  }

  function emitSpot() {
    onSpot?.(activeSpot ? { ...activeSpot, doing: true } : nearSpot ? { ...nearSpot, doing: false } : null);
  }

  function standUp() {
    if (!activeSpot && !c.sitTarget && !c.activityIcon && !c.prop) return;
    if (prevPos && !walkable(pos.x, pos.z, floor)) {
      pos.set(prevPos.x, 0.1, prevPos.z);
    }
    office.bossOccupied = null;
    prevPos = null;
    activeSpot = null;
    c.sitTarget = 0;
    c.prop = null;
    c.activityIcon = '';
    c.activityText = '';
    emitSpot();
  }

  function toggleSpot() {
    if (!active) return;
    if (activeSpot) {
      standUp();
      return;
    }
    if (!nearSpot) return;
    prevPos = { x: pos.x, z: pos.z };
    activeSpot = nearSpot;
    office.bossOccupied = { floor, x: activeSpot.x, z: activeSpot.z };
    target = null;
    pos.set(activeSpot.x, 0.1, activeSpot.z);
    c.heading = Math.atan2(activeSpot.lookX - activeSpot.x, activeSpot.lookZ - activeSpot.z);
    c.walk = 0;
    c.routine = 'pause';
    c.sitTarget = activeSpot.kind === 'sit' ? 1 : 0;
    c.prop = activeSpot.prop || null;
    c.activityIcon = activeSpot.icon || '';
    c.activityText = activeSpot.label || '';
    emitSpot();
  }

  function placeOn(f, x, z) {
    standUp();
    floor = f;
    office.floorGroups.get(f).add(c.root);
    pos.set(x, 0.1, z);
    target = null;
    office.setFloor(f);
    onFloor?.(f);
  }

  function setNear(next) {
    if (next === near) return;
    if (near && near.listenTarget === pos) near.listenTarget = null;
    near = next;
    onNear?.(near?.agent || null);
  }

  function enter() {
    if (active) return;
    active = true;
    c.sit = 0;
    c.sitTarget = 0;
    c.routine = 'pause';
    c.holdInPlace = true;
    if (floor === null) placeOn(office.activeFloor || 1, LIFT.x, LIFT.z);
    else placeOn(floor, pos.x, pos.z);
    office.setLowWalls?.(true);
    stage.follow(c.root, 'boss');
  }

  function exit() {
    if (!active) return;
    active = false;
    keys.clear();
    standUp();
    setNear(null);
    nearSpot = null;
    curRoom = null;
    emitSpot();
    if (inLift) { inLift = false; onLift?.(false); }
    c.root.removeFromParent();
    office.setLowWalls?.(false);
    stage.follow(null);
  }

  const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') || e.target?.isContentEditable;
  let running = false;
  addEventListener('keydown', (e) => {
    running = e.shiftKey;
    if (!active || typing(e)) return;
    const key = e.key.toLowerCase();
    if (MOVE_KEYS.has(key)) {
      keys.add(key);
      e.preventDefault();
    } else if ((key === 'e' || key === 'enter') && near) {
      e.preventDefault();
      onInteract?.(near.agent.id);
    } else if (key === 'f' && (activeSpot || nearSpot)) {
      e.preventDefault();
      toggleSpot();
    } else if (key === 'r') {
      e.preventDefault();
      stage.setYaw?.(c.heading + Math.PI);
      stage.follow(c.root, 'boss');
    } else if (key === 'z') {
      e.preventDefault();
      stage.rotateBy(Math.PI / 4);
    } else if (key === 'q' && !document.body.classList.contains('chatting')) {
      e.preventDefault();
      stage.rotateBy(-Math.PI / 4);
    } else if (inLift && (key === '1' || key === '2' || key === '3')) {
      e.preventDefault();
      const targetFloor = Number(key);
      if (office.floorGroups.has(targetFloor)) placeOn(targetFloor, LIFT.x, LIFT.z);
    }
  });
  addEventListener('keyup', (e) => {
    running = e.shiftKey;
    keys.delete(e.key.toLowerCase());
  });
  addEventListener('blur', () => { keys.clear(); running = false; });

  function update(dt, t) {
    if (!active) return;
    const has = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
    const fwd = has('w', 'arrowup') - has('s', 'arrowdown');
    const rt = has('d', 'arrowright') - has('a', 'arrowleft');
    let mx = 0;
    let mz = 0;
    if (fwd || rt) {
      standUp();
      target = null;
      const y = stage.yaw; // arah relatif kamera: maju = menjauh dari kamera
      mx = -Math.sin(y) * fwd + Math.cos(y) * rt;
      mz = -Math.cos(y) * fwd - Math.sin(y) * rt;
    } else if (target) {
      standUp();
      mx = target.x - pos.x;
      mz = target.z - pos.z;
      if (Math.hypot(mx, mz) < 0.12) { target = null; mx = 0; mz = 0; }
    }
    const len = Math.hypot(mx, mz);
    if (len > 0 && c.sit <= 0.12) {
      const spd = running ? RUN_SPEED : WALK_SPEED;
      const step = Math.min(spd * dt, target ? len : Infinity);
      const dx = (mx / len) * step;
      const dz = (mz / len) * step;
      let moved = false;
      if (walkable(pos.x + dx, pos.z, floor)) { pos.x += dx; moved = true; }
      if (walkable(pos.x, pos.z + dz, floor)) { pos.z += dz; moved = true; }
      if (!moved) target = null;
      c.heading = Math.atan2(mx, mz);
      c.walk = 1;
    }
    c.update(dt, t, stage.yaw);

    let best = null;
    let bestD = NEAR_DIST;
    for (const ch of office.chars) {
      if (ch.floor !== floor) continue;
      const d = Math.hypot(ch.root.position.x - pos.x, ch.root.position.z - pos.z);
      if (d < bestD) { bestD = d; best = ch; }
    }
    setNear(best);
    if (near && near.routine === 'seated' && !near.listenTarget) near.listenTarget = pos; // karyawan menoleh ke Bos

    let bestSpot = null;
    let bestSD = SPOT_DIST;
    for (const sp of office.bossSpots || []) {
      if (sp.floor !== floor) continue;
      if (office.isSpotTaken?.(sp.floor, sp.x, sp.z)) continue;
      const d = Math.hypot(sp.x - pos.x, sp.z - pos.z);
      if (d < bestSD) { bestSD = d; bestSpot = sp; }
    }
    if (bestSpot !== nearSpot) {
      nearSpot = bestSpot;
      if (!activeSpot) emitSpot();
    }

    const liftNow = Math.abs(pos.x) < 1.4 && pos.z > -8.0 - R - 0.1 && pos.z < -6.3;
    if (liftNow !== inLift) { inLift = liftNow; onLift?.(inLift, floor); }

    const roomNow = detectRoom(pos.x, pos.z, floor);
    if (roomNow !== curRoom) { curRoom = roomNow; onRoom?.(curRoom); }
  }
  stage.onFrame(update);

  return {
    get active() { return active; },
    get floor() { return floor; },
    enter,
    exit,
    toggle() { if (active) exit(); else enter(); return active; },
    toggleSpot,
    restoreCamera() { if (active) stage.follow(c.root, 'boss'); },
    walkTo(clientX, clientY) {
      if (!active) return;
      const p = stage.pickGround(clientX, clientY, floorY(floor) + 0.1);
      if (p) { standUp(); target = { x: p.x, z: p.z }; }
    },
    gotoFloor(f) {
      if (!active || !office.floorGroups.has(f)) return;
      placeOn(f, LIFT.x, LIFT.z);
    },
  };
}

