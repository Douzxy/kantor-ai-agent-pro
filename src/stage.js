import * as THREE from 'three';
import { buildOffice, FLOOR_H } from './office.js';

const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Kamera isometrik (orthographic) dengan gerak & rotasi 360° yang di-damp supaya halus.
const UP = new THREE.Vector3(0, 1, 0);
const camDir = new THREE.Vector3(1, 0.82, 1).normalize();
const CAM_DIST = 70;
const SIN_ELEV = camDir.y; // sudut elevasi: y komponen dari arah ternormalisasi
const VIEW_H = 11; // setengah tinggi frustum pada zoom = 1

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, -50, 400);

  // ---------- cahaya ----------
  const hemi = new THREE.HemisphereLight('#ffffff', '#b8c4d8', 1.55);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff6e8', 2.1);
  sun.position.set(14, 46, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  const sc = sun.shadow.camera;
  sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 140;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  // ---------- kantor ----------
  const office = buildOffice(scene);
  const { bounds } = office;

  // cincin penanda karyawan terpilih
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.82, 40),
    new THREE.MeshBasicMaterial({ color: '#4f7cff', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  ring.renderOrder = 2;
  scene.add(ring);
  let ringTarget = null;
  const ringPos = new THREE.Vector3();

  // ---------- state kamera ----------
  const cam = {
    target: new THREE.Vector3(0, 0, 0),
    goal: new THREE.Vector3(0, 0, 0),
    zoom: 0.3,
    goalZoom: 0.5,
    yaw: Math.PI / 4,
    goalYaw: Math.PI / 4,
    autoRotate: false,
    fit: 0.5,
    min: 0.45,
    max: 3,
    inset: { x: 0, y: 0 },
    insetGoal: { x: 0, y: 0 },
  };

  let W = 1;
  let H = 1;
  const resize = () => {
    W = canvas.clientWidth || window.innerWidth;
    H = canvas.clientHeight || window.innerHeight;
    renderer.setSize(W, H, false);
    const aspect = W / H;
    // zoom agar seluruh gedung 3 lantai muat
    cam.fit = Math.min(VIEW_H / 18.5, (VIEW_H * aspect) / 22);
    cam.min = cam.fit * 0.92;
    cam.goalZoom = clamp(cam.goalZoom, cam.min, cam.max);
  };
  resize();
  window.addEventListener('resize', resize);
  cam.zoom = cam.fit * 0.55; // intro: zoom-in halus
  cam.goalZoom = cam.fit;

  const flatFwd = new THREE.Vector3(-camDir.x, 0, -camDir.z).normalize();
  const right = new THREE.Vector3().crossVectors(flatFwd, UP).normalize();

  const clampTarget = (v) => {
    v.x = clamp(v.x, bounds.minX - 2, bounds.maxX + 2);
    v.z = clamp(v.z, bounds.minZ - 2, bounds.maxZ + 2);
  };

  function applyCamera() {
    camDir.set(Math.sin(cam.yaw) * Math.SQRT2, 0.82, Math.cos(cam.yaw) * Math.SQRT2).normalize();
    flatFwd.set(-camDir.x, 0, -camDir.z).normalize();
    right.crossVectors(flatFwd, UP).normalize();

    const aspect = W / H;
    const h = VIEW_H / cam.zoom;
    const hw = h * aspect;
    // geser frustum agar titik fokus tampil di tengah area yang tidak tertutup panel
    const sx = (cam.inset.x * hw) / W;
    const sy = (cam.inset.y * h) / H;
    camera.left = -hw + sx;
    camera.right = hw + sx;
    camera.top = h - sy;
    camera.bottom = -h - sy;
    camera.position.copy(cam.target).addScaledVector(camDir, CAM_DIST);
    camera.lookAt(cam.target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // ---------- API fokus ----------
  const zoomFor = {
    overview: () => cam.fit,
    floor: () => clamp(Math.min(VIEW_H / 12.5, (VIEW_H * (W / H)) / 16.5), cam.min, cam.max),
    room: () => clamp(Math.min(VIEW_H / 8.6, (VIEW_H * (W / H)) / 12.2), cam.min, cam.max),
    boss: () => clamp(Math.min(VIEW_H / 8.2, (VIEW_H * (W / H)) / 11.2), cam.min, cam.max),
    agent: () => clamp(Math.min(VIEW_H / 5.2, (VIEW_H * (W / H)) / 6.5), cam.min, cam.max),
  };

  function focus(kind, x = 0, z = 0, y = 0) {
    if (kind === 'overview') cam.goal.set(0, FLOOR_H * 0.9, 0);
    else cam.goal.set(x, y, z);
    clampTarget(cam.goal);
    cam.goalZoom = zoomFor[kind]();
  }

  function setInset(x, y) {
    cam.insetGoal.x = x;
    cam.insetGoal.y = y;
  }

  // ---------- input: geser, zoom, klik ----------
  const pointers = new Map();
  let drag = null;
  let pinch = null;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const listeners = { click: [], hover: [] };

  const unitsPerPx = () => (2 * (VIEW_H / cam.zoom)) / H;

  function pick(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(office.pickables, false).filter((h) => office.isFloorVisible(h.object.userData.floor));
    return hits.length ? hits[0].object.userData.agentId : null;
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      drag = {
        mode: (e.button === 2 || e.button === 1 || e.shiftKey) ? 'pan' : 'rotate',
        sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, moved: 0, t: performance.now(),
      };
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.goalZoom };
      drag = null;
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (p) { p.x = e.clientX; p.y = e.clientY; }

    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      cam.goalZoom = clamp(pinch.z * (d / pinch.d), cam.min, cam.max);
      return;
    }
    if (drag && pointers.size === 1) {
      const dx = e.clientX - drag.lx;
      const dy = e.clientY - drag.ly;
      drag.lx = e.clientX;
      drag.ly = e.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.moved > 6) {
        canvas.classList.add('grab');
        if (drag.mode === 'rotate') {
          cam.autoRotate = false;
          cam.goalYaw -= dx * 0.0085;
        } else {
          const u = unitsPerPx();
          cam.goal.addScaledVector(right, -dx * u);
          cam.goal.addScaledVector(flatFwd, (dy * u) / SIN_ELEV);
          clampTarget(cam.goal);
        }
      }
      return;
    }
    if (e.pointerType === 'mouse' && !e.buttons) {
      const id = pick(e.clientX, e.clientY);
      canvas.classList.toggle('point', Boolean(id));
      listeners.hover.forEach((fn) => fn(id));
    }
  });

  const endPointer = (e) => {
    const was = drag;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    canvas.classList.remove('grab');
    if (pointers.size === 0) {
      drag = null;
      if (was && e.button !== 2 && was.moved <= 6 && performance.now() - was.t < 600 && e.type === 'pointerup') {
        const id = pick(e.clientX, e.clientY);
        listeners.click.forEach((fn) => fn(id, e));
      }
    }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', () => listeners.hover.forEach((fn) => fn(null)));

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : 1;
      const f = Math.exp(-e.deltaY * unit * 0.0016);
      cam.goalZoom = clamp(cam.goalZoom * f, cam.min, cam.max);
    },
    { passive: false },
  );

  // ---------- loop ----------
  const clock = new THREE.Clock();
  const frameHooks = [];
  let elapsed = 0;
  let frames = 0;
  let followObj = null;
  const followPos = new THREE.Vector3();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const groundHit = new THREE.Vector3();

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;

    if (cam.autoRotate) cam.goalYaw += dt * 0.45;
    if (followObj) {
      followObj.getWorldPosition(followPos);
      followPos.y += 0.65;
      cam.goal.copy(followPos);
    }
    cam.target.x = damp(cam.target.x, cam.goal.x, 5.5, dt);
    cam.target.y = damp(cam.target.y, cam.goal.y, 5.5, dt);
    cam.target.z = damp(cam.target.z, cam.goal.z, 5.5, dt);
    cam.zoom = damp(cam.zoom, cam.goalZoom, 5, dt);
    cam.yaw = damp(cam.yaw, cam.goalYaw, 6, dt);
    cam.inset.x = damp(cam.inset.x, cam.insetGoal.x, 6, dt);
    cam.inset.y = damp(cam.inset.y, cam.insetGoal.y, 6, dt);

    office.update(dt, elapsed, cam.yaw);

    if (ringTarget) {
      ring.visible = true;
      ringTarget.root.getWorldPosition(ringPos);
      ring.position.set(ringPos.x, ringPos.y + 0.04, ringPos.z);
      const s = 1 + Math.sin(elapsed * 3.2) * 0.07;
      ring.scale.set(s, s, s);
    } else {
      ring.visible = false;
    }

    applyCamera();
    renderer.render(scene, camera);
    frameHooks.forEach((fn) => fn(dt, elapsed));
    frames += 1;
    requestAnimationFrame(frame);
  }
  office.update(0, 0, cam.yaw);
  applyCamera();
  requestAnimationFrame(frame);

  return {
    office,
    camera,
    renderer,
    get size() { return { w: W, h: H }; },
    get zoom() { return cam.zoom; },
    get frames() { return frames; },
    get spinning() { return cam.autoRotate; },
    get yaw() { return cam.yaw; },
    focus,
    follow(obj, kind = 'agent') {
      followObj = obj;
      if (obj) {
        cam.autoRotate = false;
        cam.goalZoom = zoomFor[kind]();
      }
    },
    pickGround(cx, cy, y = 0) {
      const r = canvas.getBoundingClientRect();
      ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      groundPlane.constant = -y;
      return ray.ray.intersectPlane(groundPlane, groundHit) ? groundHit.clone() : null;
    },
    zoomBy(factor) {
      cam.goalZoom = clamp(cam.goalZoom * factor, cam.min, cam.max);
    },
    rotateBy(rad = Math.PI / 2) {
      cam.autoRotate = false;
      cam.goalYaw += rad;
    },
    setYaw(rad) {
      cam.autoRotate = false;
      cam.goalYaw = rad;
    },
    toggleSpin() {
      cam.autoRotate = !cam.autoRotate;
      return cam.autoRotate;
    },
    setTimeOfDay(mode = 'day') {
      if (mode === 'sunset') {
        document.body.style.background = '#e9d3c3';
        hemi.color.set('#ffe2c6');
        hemi.groundColor.set('#9d7e7a');
        hemi.intensity = 1.35;
        sun.color.set('#ffb478');
        sun.intensity = 2.05;
        sun.position.set(28, 22, 18);
      } else if (mode === 'night') {
        document.body.style.background = '#182235';
        hemi.color.set('#7fa2d9');
        hemi.groundColor.set('#1e293b');
        hemi.intensity = 0.85;
        sun.color.set('#b4ccff');
        sun.intensity = 1.05;
        sun.position.set(-16, 38, 24);
      } else {
        document.body.style.background = '';
        hemi.color.set('#ffffff');
        hemi.groundColor.set('#b8c4d8');
        hemi.intensity = 1.55;
        sun.color.set('#fff6e8');
        sun.intensity = 2.1;
        sun.position.set(14, 46, 30);
      }
    },
    setInset,
    pick,
    setRing(char, color) {
      ringTarget = char;
      if (char) ring.material.color.set(color);
    },
    onClick: (fn) => listeners.click.push(fn),
    onHover: (fn) => listeners.hover.push(fn),
    onFrame: (fn) => frameHooks.push(fn),
  };
}
