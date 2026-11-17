import * as THREE from 'three';
import { SKIN } from '../shared/roster.js';

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshLambertMaterial({ color, ...opts }));
  return matCache.get(key);
}

const geoCache = new Map();
function geo(w, h, d) {
  const key = `${w}|${h}|${d}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.BoxGeometry(w, h, d));
  return geoCache.get(key);
}

export function box(w, h, d, color, x = 0, y = 0, z = 0, opts = {}) {
  const m = new THREE.Mesh(geo(w, h, d), typeof color === 'string' ? mat(color, opts) : color);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
const dampAngle = (cur, target, rate, dt) => {
  const diff = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
  return cur + diff * (1 - Math.exp(-rate * dt));
};
const lerp = (a, b, t) => a + (b - a) * t;

function shade(hex, amount) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amount);
  return `#${c.getHexString()}`;
}

const PANTS = ['#2f3a4a', '#3b3b4f', '#4a3f35', '#2a2f3a', '#454a57'];

function buildHair(head, look, hairColor) {
  const hair = new THREE.Group();
  hair.add(box(0.5, 0.14, 0.5, hairColor, 0, 0.47, 0));
  hair.add(box(0.5, 0.07, 0.07, hairColor, 0, 0.42, 0.235));
  hair.add(box(0.5, 0.3, 0.1, hairColor, 0, 0.32, -0.22));
  if (look.style === 'long') {
    hair.add(box(0.5, 0.6, 0.12, hairColor, 0, 0.14, -0.22));
    hair.add(box(0.07, 0.3, 0.3, hairColor, 0.245, 0.3, -0.05));
    hair.add(box(0.07, 0.3, 0.3, hairColor, -0.245, 0.3, -0.05));
  } else if (look.style === 'bun') {
    hair.add(box(0.2, 0.2, 0.2, hairColor, 0, 0.64, -0.12));
  } else {
    hair.add(box(0.07, 0.2, 0.3, hairColor, 0.245, 0.34, -0.05));
    hair.add(box(0.07, 0.2, 0.3, hairColor, -0.245, 0.34, -0.05));
  }
  head.add(hair);
}

function buildHijab(head, color) {
  const g = new THREE.Group();
  const dark = shade(color, -0.08);
  g.add(box(0.56, 0.16, 0.56, color, 0, 0.47, -0.01));
  g.add(box(0.56, 0.52, 0.16, color, 0, 0.2, -0.22));
  g.add(box(0.08, 0.46, 0.4, color, 0.255, 0.26, -0.02));
  g.add(box(0.08, 0.46, 0.4, color, -0.255, 0.26, -0.02));
  g.add(box(0.2, 0.06, 0.06, dark, 0, 0.44, 0.255));
  g.add(box(0.58, 0.2, 0.5, dark, 0, -0.04, -0.02));
  head.add(g);
}

export function createCharacter(agent, divisionColor, index = 0) {
  const look = agent.look;
  const skin = SKIN[look.skin ?? 1];
  const hairColor = look.hair || '#1c1c1c';
  const leader = agent.leader;

  const shirt = leader ? '#2d3748' : shade(divisionColor, [-0.06, 0.0, 0.08, -0.12][index % 4]);
  const pants = PANTS[(agent.name.length + index) % PANTS.length];

  const root = new THREE.Group();
  root.name = agent.id;
  const hips = new THREE.Group();
  root.add(hips);

  // torso
  hips.add(box(0.52, 0.6, 0.3, shirt, 0, 0.3, 0));
  if (leader) {
    hips.add(box(0.14, 0.34, 0.02, '#f5f5f5', 0, 0.38, 0.16));
    hips.add(box(0.07, 0.3, 0.02, divisionColor, 0, 0.36, 0.17));
  } else {
    hips.add(box(0.05, 0.3, 0.02, '#f4f4f4', 0.1, 0.36, 0.16));
    hips.add(box(0.12, 0.14, 0.02, '#ffffff', 0.1, 0.2, 0.16));
  }

  // head
  const head = new THREE.Group();
  head.position.set(0, 0.6, 0);
  hips.add(head);
  head.add(box(0.46, 0.46, 0.46, skin, 0, 0.25, 0));
  head.add(box(0.1, 0.1, 0.1, skin, 0, 0.02, 0));
  head.add(box(0.07, 0.08, 0.02, '#1b1b1b', 0.11, 0.28, 0.235));
  head.add(box(0.07, 0.08, 0.02, '#1b1b1b', -0.11, 0.28, 0.235));
  head.add(box(0.1, 0.03, 0.02, '#8a4545', 0, 0.12, 0.235));
  if (look.glasses) {
    const lens = mat('#9ec5ff', { transparent: true, opacity: 0.35 });
    head.add(box(0.16, 0.13, 0.02, lens, 0.11, 0.28, 0.245));
    head.add(box(0.16, 0.13, 0.02, lens, -0.11, 0.28, 0.245));
    head.add(box(0.4, 0.02, 0.02, '#202020', 0, 0.3, 0.255));
  }
  if (look.hijab) buildHijab(head, look.hijab);
  else buildHair(head, look, hairColor);

  // legs
  const legs = [];
  for (const side of [1, -1]) {
    const thigh = new THREE.Group();
    thigh.position.set(side * 0.13, 0, 0);
    thigh.add(box(0.2, 0.4, 0.2, pants, 0, -0.2, 0));
    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    knee.add(box(0.2, 0.4, 0.2, pants, 0, -0.2, 0));
    knee.add(box(0.22, 0.08, 0.3, '#1f1f24', 0, -0.42, 0.05));
    thigh.add(knee);
    hips.add(thigh);
    legs.push({ thigh, knee });
  }

  // arms
  const arms = [];
  for (const side of [1, -1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.35, 0.53, 0);
    pivot.add(box(0.17, 0.34, 0.17, shirt, 0, -0.17, 0));
    pivot.add(box(0.14, 0.14, 0.14, skin, 0, -0.41, 0));
    hips.add(pivot);
    arms.push(pivot);
  }

  // properti tangan 3D: bawa laptop, laptop terbuka, rokok + asap, mug kopi, & smartphone
  const propLaptopCarry = new THREE.Group();
  propLaptopCarry.position.set(0.09, -0.38, 0.04);
  propLaptopCarry.add(box(0.05, 0.38, 0.50, '#94a3b8', 0, 0, 0));
  propLaptopCarry.add(box(0.06, 0.05, 0.1, '#38bdf8', 0, 0.08, 0));
  propLaptopCarry.visible = false;
  arms[0].add(propLaptopCarry);

  const propLaptopOpen = new THREE.Group();
  propLaptopOpen.position.set(0, 0.18, 0.42);
  propLaptopOpen.add(box(0.56, 0.03, 0.38, '#94a3b8', 0, 0, 0));
  const scrPivot = new THREE.Group();
  scrPivot.position.set(0, 0.015, 0.18);
  scrPivot.rotation.x = 0.26;
  scrPivot.add(box(0.56, 0.36, 0.025, '#475569', 0, 0.18, 0));
  scrPivot.add(new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.30, 0.01), new THREE.MeshBasicMaterial({ color: '#bae6fd' })));
  scrPivot.children[1].position.set(0, 0.18, -0.014);
  propLaptopOpen.add(scrPivot);
  propLaptopOpen.visible = false;
  hips.add(propLaptopOpen);

  const propCig = new THREE.Group();
  propCig.position.set(0.02, -0.45, 0.12);
  propCig.rotation.x = Math.PI / 2.2;
  propCig.add(box(0.025, 0.025, 0.12, '#f8fafc', 0, 0, 0.02));
  propCig.add(box(0.027, 0.027, 0.035, '#d97706', 0, 0, -0.04));
  const ember = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.02), new THREE.MeshBasicMaterial({ color: '#f97316' }));
  ember.position.set(0, 0, 0.085);
  propCig.add(ember);
  propCig.visible = false;
  arms[0].add(propCig);

  const smokeGroup = new THREE.Group();
  smokeGroup.position.set(0, 1.48, 0.24);
  const smokeMat = new THREE.MeshBasicMaterial({ color: '#f1f5f9', transparent: true, opacity: 0.55 });
  const smokePuffs = [];
  for (let i = 0; i < 3; i += 1) {
    const puff = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), smokeMat);
    smokeGroup.add(puff);
    smokePuffs.push(puff);
  }
  smokeGroup.visible = false;
  root.add(smokeGroup);

  const propMug = new THREE.Group();
  propMug.position.set(0, -0.44, 0.11);
  propMug.add(box(0.11, 0.13, 0.11, '#ffffff', 0, 0, 0));
  propMug.add(box(0.09, 0.02, 0.09, '#6f4e37', 0, 0.06, 0));
  propMug.visible = false;
  arms[0].add(propMug);

  const propPhone = new THREE.Group();
  propPhone.position.set(0, -0.44, 0.12);
  propPhone.rotation.x = -0.35;
  propPhone.add(box(0.08, 0.14, 0.02, '#0f172a', 0, 0, 0));
  const phoneScr = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.11, 0.01), new THREE.MeshBasicMaterial({ color: '#7dd3fc' }));
  phoneScr.position.set(0, 0, -0.012);
  propPhone.add(phoneScr);
  propPhone.visible = false;
  arms[0].add(propPhone);

  // hit area (klik lebih gampang)
  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 1.9, 0.9),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hit.position.set(0, 0.95, 0.1);
  hit.userData.agentId = agent.id;
  root.add(hit);

  const seed = (index + 1) * 1.7 + agent.name.length;
  const c = {
    agent,
    root,
    hit,
    head,
    status: 'idle', // idle | working | done
    selected: false,
    sit: 1,
    sitTarget: 1,
    walk: 0,
    heading: 0,
    home: new THREE.Vector3(),
    homeFloor: 1,
    floor: 1,
    path: [],
    outPoints: [],
    visitedOut: [],
    resumeBackPath: null,
    routine: 'seated',
    routineT: 2 + Math.random() * 6,
    holdInPlace: false,
    roams: false,
    roamPath: [],
    activityText: '',
    activityIcon: '',
    replyText: '',
    replyIcon: '',
    partner: null,
    lookAtPos: null,
    listenTarget: null,
    pauseDuration: 4,
    sitAtPause: false,
    prop: null,
    deskLaptop: null,
    savedMove: null,
    delegatingWalk: false,
    listeningMusic: false,
    musicTitle: '',
    onChangeFloor: null,
    actionT: 0,
    action: null,
    phase: Math.random() * 6,
    seed,
  };

  const toWaypoint = (p) => (Array.isArray(p)
    ? { x: p[0], z: p[1], floor: c.floor }
    : { x: p.x, z: p.z, floor: p.floor ?? c.floor });

  c.setHome = (x, y, z) => {
    c.home.set(x, y, z);
    root.position.set(x, y, z);
  };
  c.wave = () => {
    c.action = 'wave';
    c.actionT = 1.4;
  };
  c.headAnchor = (out) => {
    head.getWorldPosition(out);
    out.y += 0.62;
    return out;
  };

  function clearInteraction() {
    if (c.partner && c.partner.listenTarget === root.position) {
      c.partner.listenTarget = null;
      if (c.partner.routine === 'seated') {
        c.partner.activityText = '';
        c.partner.activityIcon = '';
      }
    }
    c.activityText = '';
    c.activityIcon = '';
    c.replyText = '';
    c.replyIcon = '';
    c.partner = null;
    c.lookAtPos = null;
    c.prop = null;
    c.sitAtPause = false;
    c.resumeBackPath = null;
    c.savedMove = null;
    c.delegatingWalk = false;
    c.holdInPlace = false;
  }

  function startWalk(points) {
    c.outPoints = points.map(toWaypoint);
    c.path = c.outPoints.map((p) => ({ ...p }));
    c.visitedOut = [];
    c.resumeBackPath = null;
    c.sitTarget = 0;
  }

  c.goToPoints = (points, opts = {}) => {
    if (!points || !points.length || c.routine !== 'seated') return false;
    c.activityText = opts.activityText || '';
    c.activityIcon = opts.activityIcon || 'fa-comments';
    c.replyText = opts.replyText || '';
    c.replyIcon = opts.replyIcon || 'fa-check';
    c.partner = opts.partner || null;
    c.lookAtPos = opts.lookAtPos ? opts.lookAtPos.clone() : null;
    c.pauseDuration = opts.pauseDuration ?? 4.5;
    c.sitAtPause = Boolean(opts.sitAtPause);
    c.prop = opts.prop || null;
    c.delegatingWalk = Boolean(opts.delegatingWalk);
    c.holdInPlace = Boolean(opts.holdInPlace);
    c.routine = 'rising';
    startWalk(points);
    return true;
  };

  c.shiftToPoints = (points, opts = {}) => {
    if (!points || !points.length || c.routine !== 'pause') return false;
    c.activityText = opts.activityText || '';
    c.activityIcon = opts.activityIcon || 'fa-comments';
    c.replyText = opts.replyText || '';
    c.replyIcon = opts.replyIcon || 'fa-check';
    c.partner = opts.partner || null;
    c.lookAtPos = opts.lookAtPos ? opts.lookAtPos.clone() : null;
    c.pauseDuration = opts.pauseDuration ?? 6.5;
    c.sitAtPause = Boolean(opts.sitAtPause);
    if (opts.prop !== undefined) c.prop = opts.prop;
    c.holdInPlace = Boolean(opts.holdInPlace);
    c.sitTarget = 0;
    c.path = points.map(toWaypoint);
    c.outPoints = c.visitedOut.concat(c.path);
    c.resumeBackPath = null;
    c.routine = 'out';
    return true;
  };

  function roamBack() {
    if (c.resumeBackPath && c.resumeBackPath.length) {
      const pts = c.resumeBackPath.map((p) => ({ ...p }));
      c.resumeBackPath = null;
      return pts;
    }
    const base = c.visitedOut.length ? c.visitedOut.slice(0, -1) : c.outPoints.slice(0, -1);
    const pts = base.reverse().map((p) => ({ ...p }));
    pts.push({ x: c.home.x, z: c.home.z, floor: c.homeFloor });
    return pts;
  }

  c.returnHome = () => {
    c.holdInPlace = false;
    c.delegatingWalk = false;
    if (c.routine === 'seated' || c.routine === 'sitting') return false;
    if (c.routine === 'rising') {
      clearInteraction();
      c.path = [];
      c.routine = 'sitting';
      c.sitTarget = 1;
      return true;
    }
    if (c.routine === 'out' || c.routine === 'pause') {
      const backPts = c.visitedOut.length ? c.visitedOut.slice().reverse().map((p) => ({ ...p })) : [];
      backPts.push({ x: c.home.x, z: c.home.z, floor: c.homeFloor });
      clearInteraction();
      c.routine = 'back';
      c.path = backPts;
      return true;
    }
    clearInteraction();
    return true;
  };

  c.update = (dt, t, camYaw = Math.PI / 4) => {
    c.sit = damp(c.sit, c.sitTarget, 7, dt);
    const sitting = c.sit;
    const busy = (c.status === 'working' && !c.delegatingWalk) || c.selected;

    // Simpan aktivitas saat user mengklik karyawan, dan lanjutkan kembali begitu tidak diklik
    if (c.selected && !c.savedMove) {
      c.savedMove = {
        routine: c.routine,
        routineT: c.routineT,
        heading: c.heading,
        sitTarget: c.sitTarget,
        path: c.path.map((p) => ({ ...p })),
      };
    } else if (!busy && c.savedMove) {
      const m = c.savedMove;
      c.savedMove = null;
      c.routine = m.routine;
      c.routineT = m.routineT;
      c.heading = m.heading;
      c.sitTarget = m.sitTarget;
      c.path = m.path;
    }

    // Jika karakter diklik atau sedang membalas chat, biarkan tetap di lokasi saat ini (jangan tarik paksa ke meja)
    if (busy && c.routine !== 'seated' && c.routine !== 'sitting') {
      if (c.routine === 'rising') {
        if (!c.selected) clearInteraction();
        c.path = [];
        c.routine = c.selected ? 'pause' : 'sitting';
        c.sitTarget = c.selected ? 0 : 1;
      } else if (c.routine === 'out' || c.routine === 'back') {
        if (!c.selected && c.routine === 'back' && c.path.length) {
          c.resumeBackPath = c.path.map((p) => ({ ...p }));
        }
        c.path = [];
        c.walk = 0;
        c.routine = 'pause';
        c.routineT = Math.max(c.routineT, 5);
      } else if (c.routine === 'pause') {
        c.routineT = Math.max(c.routineT, 4);
      }
    }

    // ---- rutinitas (interaksi, jalan-jalan ke divisi/kitchen/rooftop, regangan) ----
    if (c.routine === 'seated') {
      c.routineT -= dt;
      if (c.routineT <= 0 && !busy && !c.action && !c.listenTarget) {
        if (c.roams && c.roamPath.length) {
          c.routine = 'rising';
          c.pauseDuration = 3 + Math.random() * 4;
          startWalk(c.roamPath);
        } else {
          const habit = Math.random();
          if (habit < 0.42) {
            c.action = 'sip';
            c.actionT = 2.6;
          } else if (habit < 0.72) {
            c.action = 'phone';
            c.actionT = 2.8;
          } else {
            c.action = 'stretch';
            c.actionT = 1.8;
          }
          c.routineT = 10 + Math.random() * 14;
        }
      }
    } else if (c.routine === 'rising') {
      if (c.sit < 0.08) c.routine = 'out';
    } else if (c.routine === 'out' || c.routine === 'back') {
      c.sitTarget = 0;
      if (c.sit > 0.08) {
        c.walk = damp(c.walk, 0, 12, dt);
      } else {
        const target = c.path[0];
        if (target) {
          if (target.floor && target.floor !== c.floor) {
            c.onChangeFloor?.(c, target.floor);
            root.position.set(target.x, c.home.y, target.z);
            const donePt = c.path.shift();
            if (c.routine === 'out' && donePt) c.visitedOut.push(donePt);
          } else {
            const dx = target.x - root.position.x;
            const dz = target.z - root.position.z;
            const dist = Math.hypot(dx, dz);
            const step = 1.85 * dt;
            if (dist <= step) {
              root.position.set(target.x, c.home.y, target.z);
              const donePt = c.path.shift();
              if (c.routine === 'out' && donePt) c.visitedOut.push(donePt);
            } else {
              root.position.x += (dx / dist) * step;
              root.position.z += (dz / dist) * step;
              const want = Math.atan2(dx, dz);
              let diff = want - c.heading;
              diff = Math.atan2(Math.sin(diff), Math.cos(diff));
              c.heading += diff * Math.min(1, dt * 9);
            }
          }
          c.walk = damp(c.walk, 1, 10, dt);
        } else {
          c.walk = damp(c.walk, 0, 12, dt);
          if (c.routine === 'out') {
            c.routine = 'pause';
            c.routineT = c.pauseDuration;
            c.sitTarget = c.sitAtPause ? 1 : 0;
            if (c.partner && c.partner.routine === 'seated' && !c.partner.selected && (c.partner.status === 'idle' || c.delegatingWalk)) {
              c.partner.listenTarget = root.position;
              if (c.replyText) {
                c.partner.activityText = c.replyText;
                c.partner.activityIcon = c.replyIcon || 'fa-comments';
              }
            }
          } else {
            clearInteraction();
            c.routine = 'sitting';
            c.sitTarget = 1;
          }
        }
      }
    } else if (c.routine === 'pause') {
      c.walk = damp(c.walk, 0, 12, dt);
      if (c.selected) {
        c.heading = dampAngle(c.heading, camYaw, 10, dt);
      } else {
        const focusPos = c.partner ? c.partner.root.position : c.lookAtPos;
        if (focusPos) {
          const dx = focusPos.x - root.position.x;
          const dz = focusPos.z - root.position.z;
          if (dx * dx + dz * dz > 0.01) {
            const want = Math.atan2(dx, dz);
            c.heading = dampAngle(c.heading, want, 8, dt);
          }
        }
      }
      if (!c.holdInPlace && !busy) c.routineT -= dt;
      if (c.routineT <= 0 && !c.holdInPlace && !busy) {
        clearInteraction();
        c.sitTarget = 0;
        c.routine = 'back';
        c.path = roamBack();
      }
    } else if (c.routine === 'sitting') {
      c.walk = damp(c.walk, 0, 12, dt);
      c.heading = damp(c.heading, 0, 8, dt);
      if (c.sit > 0.97) {
        c.sit = 1;
        c.routine = 'seated';
        c.routineT = 8 + Math.random() * 14;
        root.position.set(c.home.x, c.home.y, c.home.z);
      }
    }

    const working = c.status === 'working';
    const listening = Boolean(c.listeningMusic);
    const activeProp = c.routine !== 'seated' ? c.prop : null;
    if (c.deskLaptop) c.deskLaptop.visible = !(activeProp === 'laptop');

    propLaptopCarry.visible = activeProp === 'laptop' && c.routine !== 'pause';
    propLaptopOpen.visible = (activeProp === 'laptop' || working) && c.routine === 'pause';
    if (propLaptopOpen.visible) {
      propLaptopOpen.position.set(0, lerp(0.18, 0.24, sitting), lerp(0.36, 0.44, sitting));
    }
    propCig.visible = activeProp === 'cigarette';
    propMug.visible = activeProp === 'mug' || c.action === 'sip';
    propPhone.visible = activeProp === 'phone' || c.action === 'phone';
    smokeGroup.visible = activeProp === 'cigarette' && c.routine === 'pause';
    if (smokeGroup.visible) {
      const fwdX = Math.sin(c.heading) * 0.24;
      const fwdZ = Math.cos(c.heading) * 0.24;
      smokeGroup.position.set(fwdX, 1.48, fwdZ);
      for (let i = 0; i < smokePuffs.length; i += 1) {
        const phase = (t * 0.65 + i * 0.33 + c.seed) % 1;
        const p = smokePuffs[i];
        p.position.set(Math.sin(t * 2 + i) * 0.06, phase * 0.52, Math.cos(t * 1.7 + i) * 0.05);
        const s = 0.6 + phase * 1.3;
        p.scale.setScalar(s);
      }
    }

    // ---- pose ----
    const isPraying = c.routine === 'pause'
      && !c.selected
      && !working
      && c.activityIcon === 'fa-mosque'
      && !/wudhu/i.test(c.activityText);

    if (c.routine === 'seated' || c.routine === 'sitting') {
      root.rotation.y = dampAngle(root.rotation.y, c.selected ? camYaw : 0, c.selected ? 10 : 8, dt);
    } else {
      if (c.selected) c.heading = dampAngle(c.heading, camYaw, 10, dt);
      root.rotation.y = c.heading;
    }

    let prayHipY = 0.84;
    let prayTiltX = 0;
    let prayThighX = 0;
    let prayKneeX = 0;
    let prayArmL = 0;
    let prayArmR = 0;
    let prayZL = 0;
    let prayZR = 0;
    let prayHeadX = 0;

    if (isPraying) {
      // Siklus sholat berjamaah tersinkron tanpa offset c.seed: Takbir -> Sedekap -> Ruku -> I'tidal -> Sujud
      const prayPhase = (t * 0.55) % 10;
      if (prayPhase < 1.1) {
        prayArmL = -2.35;
        prayArmR = -2.35;
        prayZL = -0.22;
        prayZR = 0.22;
        prayHeadX = 0.08;
      } else if (prayPhase < 4.2) {
        prayArmL = -1.18;
        prayArmR = -1.22;
        prayZL = -0.52;
        prayZR = -0.48;
        prayHeadX = 0.26;
      } else if (prayPhase < 6.0) {
        prayHipY = 0.76;
        prayTiltX = 1.05;
        prayThighX = -prayTiltX;
        prayArmL = -0.95;
        prayArmR = -0.95;
        prayHeadX = -0.45;
      } else if (prayPhase < 7.1) {
        prayArmL = -0.08;
        prayArmR = -0.08;
        prayHeadX = 0.12;
      } else {
        prayHipY = 0.36;
        prayTiltX = 1.05;
        prayThighX = -prayTiltX - 0.25;
        prayKneeX = 1.75;
        prayArmL = -1.85;
        prayArmR = -1.85;
        prayZL = -0.15;
        prayZR = -0.15;
        prayHeadX = 0.15;
      }
    }

    hips.rotation.x = damp(hips.rotation.x, isPraying ? prayTiltX : 0, 8, dt);
    const grooveSway = !isPraying && listening && !working ? Math.cos(t * 3.6) * 0.05 : 0;
    hips.rotation.z = damp(hips.rotation.z, grooveSway, 10, dt);
    const hipY = lerp(0.84, 0.55, sitting);
    const breathe = Math.sin(t * 2 + c.seed) * 0.008;
    const musicBounce = !isPraying && listening && !working ? Math.abs(Math.sin(t * 7.2)) * 0.025 : 0;
    hips.position.y = damp(hips.position.y, isPraying ? prayHipY : (hipY + breathe + musicBounce), 10, dt);

    const swing = Math.sin(t * 8 + c.phase) * 0.7 * c.walk;
    legs[0].thigh.rotation.x = isPraying
      ? damp(legs[0].thigh.rotation.x, prayThighX, 8, dt)
      : (-Math.PI / 2 * sitting + swing * (1 - sitting));
    legs[1].thigh.rotation.x = isPraying
      ? damp(legs[1].thigh.rotation.x, prayThighX, 8, dt)
      : (-Math.PI / 2 * sitting - swing * (1 - sitting));
    legs[0].knee.rotation.x = isPraying
      ? damp(legs[0].knee.rotation.x, prayKneeX, 8, dt)
      : (Math.PI / 2 * sitting + Math.max(0, -swing) * 0.6);
    legs[1].knee.rotation.x = isPraying
      ? damp(legs[1].knee.rotation.x, prayKneeX, 8, dt)
      : (Math.PI / 2 * sitting + Math.max(0, swing) * 0.6);

    const typeSpeed = working ? 16 : 7;
    const typeAmp = working ? 0.12 : 0.04;
    const armsSeated = -1.1;
    let aL = lerp(0, armsSeated + Math.sin(t * typeSpeed + 1) * typeAmp, sitting);
    let aR = lerp(0, armsSeated + Math.sin(t * typeSpeed + 3) * typeAmp, sitting);
    aL += -swing * 0.9 * (1 - sitting);
    aR += swing * 0.9 * (1 - sitting);
    let zL = 0;
    let zR = 0;

    if (activeProp === 'laptop' && c.routine !== 'pause') {
      aR = -0.15;
      zR = 0.08;
    } else if ((activeProp === 'mug' || activeProp === 'phone' || activeProp === 'cigarette') && c.routine !== 'pause') {
      aR = -0.32;
      zR = -0.1;
    }

    let extraHeadX = 0;
    if (c.routine === 'pause' && working) {
      aL = -0.82 + Math.sin(t * 15 + c.seed) * 0.08;
      aR = -0.82 - Math.sin(t * 15 + c.seed) * 0.08;
      zL = -0.14;
      zR = -0.14;
      extraHeadX = 0.25;
    } else if (c.routine === 'pause' && activeProp === 'laptop') {
      aL = -0.82 + Math.sin(t * 9 + c.seed) * 0.05;
      aR = -0.82 - Math.sin(t * 9 + c.seed) * 0.05;
      zL = -0.14;
      zR = -0.14;
      extraHeadX = 0.25;
    } else if (c.routine === 'pause' && activeProp === 'cigarette') {
      const puffCycle = Math.sin(t * 1.4 + c.seed);
      if (puffCycle > 0.35) {
        aR = -1.25;
        zR = -0.26;
      } else {
        aR = -0.28 + Math.sin(t * 2 + c.seed) * 0.05;
        zR = 0.08;
      }
      aL = -0.12;
      zL = 0.06;
    } else if (c.routine === 'pause' && activeProp === 'mug') {
      aR = -1.05 + Math.sin(t * 1.8 + c.seed) * 0.16;
      zR = -0.2;
      aL = -0.15;
    } else if (c.routine === 'pause' && activeProp === 'phone') {
      aR = -0.95;
      zR = -0.24;
      aL = -0.1;
      extraHeadX = 0.34;
    } else if (isPraying) {
      aL = prayArmL;
      aR = prayArmR;
      zL = prayZL;
      zR = prayZR;
      extraHeadX = prayHeadX;
    } else if (c.routine === 'pause' && (c.partner || c.lookAtPos || c.activityText)) {
      const vib = listening ? Math.sin(t * 7.2) * 0.28 : 0;
      aL = -0.68 + Math.sin(t * 5.2 + c.seed) * 0.25 + vib;
      aR = -0.68 + Math.cos(t * 4.6 + c.seed) * 0.25 - vib;
      zL = 0.12;
      zR = 0.12;
    } else if (listening && !working && c.routine === 'seated') {
      const tap = Math.sin(t * 7.2) * 0.06;
      aL += tap;
      aR -= tap;
    }

    if (c.action) {
      c.actionT -= dt;
      const maxDur = c.action === 'stretch' ? 1.8 : 2.6;
      const k = clamp(Math.min(c.actionT, maxDur - c.actionT + 0.2) * 3, 0, 1);
      if (c.action === 'wave') {
        zR = (2.4 + Math.sin(t * 11) * 0.3) * k;
        aR = lerp(aR, 0, k);
      } else if (c.action === 'stretch') {
        aL = lerp(aL, -3.0, k);
        aR = lerp(aR, -3.0, k);
      } else if (c.action === 'sip') {
        aR = lerp(aR, -1.2 + Math.sin(t * 3) * 0.12, k);
        zR = lerp(zR, -0.24, k);
      } else if (c.action === 'phone') {
        aR = lerp(aR, -0.98, k);
        zR = lerp(zR, -0.22, k);
        extraHeadX = 0.32 * k;
      }
      if (c.actionT <= 0) c.action = null;
    }
    arms[0].rotation.x = isPraying ? damp(arms[0].rotation.x, aR, 10, dt) : aR;
    arms[0].rotation.y = 0;
    arms[0].rotation.z = isPraying ? damp(arms[0].rotation.z, zR, 10, dt) : zR;
    arms[1].rotation.x = isPraying ? damp(arms[1].rotation.x, aL, 10, dt) : aL;
    arms[1].rotation.y = 0;
    arms[1].rotation.z = isPraying ? damp(arms[1].rotation.z, -zL, 10, dt) : -zL;

    let look = Math.sin(t * 0.55 + c.seed) * (working ? 0.1 : 0.3);
    if (c.listenTarget && c.routine === 'seated') {
      const dx = c.listenTarget.x - root.position.x;
      const dz = c.listenTarget.z - root.position.z;
      look = clamp(Math.atan2(dx, dz), -0.85, 0.85);
    } else if (c.routine === 'pause' && (c.partner || c.lookAtPos) && !isPraying) {
      look = Math.sin(t * 3.5 + c.seed) * 0.15;
    }
    const musicLook = !c.selected && !isPraying && listening && !working ? Math.sin(t * 3.6) * 0.16 : 0;
    head.rotation.y = damp(head.rotation.y, (c.selected || isPraying ? 0 : look) + musicLook, 5, dt);
    const nod = !c.selected && !isPraying && (c.routine === 'pause' || c.listenTarget) ? Math.sin(t * 5.5 + c.seed) * 0.08 : 0;
    const musicBob = !c.selected && !isPraying && listening && !working ? Math.sin(t * 7.2) * 0.13 : 0;
    const baseHeadX = c.selected ? -0.08 : isPraying ? 0 : working ? 0.18 : 0.03;
    head.rotation.x = damp(head.rotation.x, baseHeadX + nod + musicBob + extraHeadX, 8, dt);
  };

  return c;
}
