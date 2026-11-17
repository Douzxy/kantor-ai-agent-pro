import * as THREE from 'three';
import { box, mat } from './character.js';

const glowMats = new Map();
export function glow(color) {
  if (!glowMats.has(color)) glowMats.set(color, new THREE.MeshBasicMaterial({ color }));
  return glowMats.get(color);
}

const group = (...kids) => {
  const g = new THREE.Group();
  kids.forEach((k) => k && g.add(k));
  return g;
};

// Meja: atas di y=0.9. Orang duduk di sisi -z, layar laptop menghadap -z.
export function desk(w = 2.2, d = 1.2, top = '#e9d8bd', accent = '#b99a6b') {
  const g = new THREE.Group();
  g.add(box(w, 0.08, d, top, 0, 0.86, 0));
  g.add(box(0.08, 0.82, d - 0.1, accent, -w / 2 + 0.06, 0.41, 0));
  g.add(box(0.08, 0.82, d - 0.1, accent, w / 2 - 0.06, 0.41, 0));
  g.add(box(w - 0.2, 0.5, 0.05, accent, 0, 0.55, d / 2 - 0.08));
  return g;
}

export function laptop(screenColor = '#8ec5ff') {
  const g = new THREE.Group();
  g.add(box(0.62, 0.03, 0.42, '#c9ced6', 0, 0.915, -0.08));
  const screen = new THREE.Group();
  screen.position.set(0, 0.93, 0.12);
  screen.rotation.x = 0.22;
  screen.add(box(0.62, 0.4, 0.03, '#b7bcc6', 0, 0.2, 0));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.33), glow(screenColor));
  face.position.set(0, 0.2, -0.017);
  face.rotation.y = Math.PI;
  screen.add(face);
  g.add(screen);
  return g;
}

export function mug(color = '#ffffff') {
  return group(box(0.1, 0.12, 0.1, color, 0, 0.96, 0));
}

export function chair(color = '#445066') {
  const g = new THREE.Group();
  g.add(box(0.56, 0.1, 0.56, color, 0, 0.42, 0));
  g.add(box(0.56, 0.62, 0.08, color, 0, 0.78, -0.27));
  g.add(box(0.08, 0.3, 0.08, '#2a2f3a', 0, 0.22, 0));
  g.add(box(0.7, 0.05, 0.12, '#2a2f3a', 0, 0.05, 0));
  g.add(box(0.12, 0.05, 0.7, '#2a2f3a', 0, 0.05, 0));
  return g;
}

export function plant(h = 1) {
  const g = new THREE.Group();
  g.add(box(0.4, 0.35, 0.4, '#c2724a', 0, 0.175, 0));
  g.add(box(0.46, 0.06, 0.46, '#a85d3a', 0, 0.37, 0));
  g.add(box(0.1, 0.4 * h, 0.1, '#5a7d3a', 0, 0.6, 0));
  g.add(box(0.5, 0.3 * h, 0.5, '#3f9b52', 0, 0.85 * h, 0));
  g.add(box(0.34, 0.26 * h, 0.34, '#52b565', 0.08, 1.12 * h, -0.05));
  return g;
}

const BOOK_COLORS = ['#e4572e', '#4f7cff', '#f5b82e', '#2fbf71', '#8a5cf6', '#ff5fa2', '#14b8a6'];
export function bookshelf(w = 2.4, h = 2.2) {
  const g = new THREE.Group();
  const depth = 0.45;
  g.add(box(w, h, 0.05, '#b08d62', 0, h / 2, -depth / 2 + 0.03));
  g.add(box(0.06, h, depth, '#b08d62', -w / 2, h / 2, 0));
  g.add(box(0.06, h, depth, '#b08d62', w / 2, h / 2, 0));
  const shelves = 4;
  for (let s = 0; s <= shelves; s += 1) {
    const y = (s * h) / shelves;
    g.add(box(w, 0.05, depth, '#9a7a52', 0, y + 0.03, 0));
    if (s === shelves) continue;
    let x = -w / 2 + 0.15;
    let i = s * 3;
    while (x < w / 2 - 0.2) {
      const bw = 0.08 + ((i * 7) % 4) * 0.025;
      const bh = 0.3 + ((i * 5) % 4) * 0.06;
      g.add(box(bw, bh, 0.3, BOOK_COLORS[i % BOOK_COLORS.length], x + bw / 2, y + 0.06 + bh / 2, 0));
      x += bw + 0.02;
      i += 1;
    }
  }
  return g;
}

// Menempel di dinding belakang (menghadap +z)
export function whiteboard(w = 3, h = 1.6) {
  const g = new THREE.Group();
  g.add(box(w + 0.12, h + 0.12, 0.06, '#9aa3b0', 0, 0, 0));
  g.add(box(w, h, 0.04, '#fbfcfe', 0, 0, 0.03));
  const cols = ['#4f7cff', '#ff8a3d', '#2fbf71', '#ff5fa2'];
  for (let i = 0; i < 4; i += 1) {
    g.add(box(w * 0.26, 0.05, 0.02, cols[i], -w * 0.3 + (i % 2) * w * 0.3, h * 0.25 - Math.floor(i / 2) * 0.35, 0.06));
  }
  g.add(box(w * 0.7, 0.04, 0.02, '#c7ccd6', 0, -h * 0.28, 0.06));
  g.add(box(w, 0.05, 0.12, '#9aa3b0', 0, -h / 2 - 0.08, 0.08));
  return g;
}

export function windowPane(w = 1.6, h = 1.3) {
  const g = new THREE.Group();
  g.add(box(w + 0.16, h + 0.16, 0.05, '#f1f3f7', 0, 0, 0));
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow('#bfe3ff'));
  pane.position.z = 0.03;
  g.add(pane);
  g.add(box(0.05, h, 0.03, '#f1f3f7', 0, 0, 0.04));
  g.add(box(w, 0.05, 0.03, '#f1f3f7', 0, 0, 0.04));
  return g;
}

export function clock() {
  const g = new THREE.Group();
  g.add(box(0.6, 0.6, 0.06, '#2a2f3a'));
  g.add(box(0.5, 0.5, 0.03, '#ffffff', 0, 0, 0.03));
  g.add(box(0.04, 0.2, 0.02, '#222', 0, 0.08, 0.05));
  g.add(box(0.14, 0.04, 0.02, '#222', 0.05, 0, 0.05));
  return g;
}

export function rug(w, d, color) {
  return box(w, 0.03, d, color, 0, 0.1, 0, { transparent: false });
}

export function sofa(w = 2.6, color = '#6b7a99') {
  const g = new THREE.Group();
  g.add(box(w, 0.4, 0.9, color, 0, 0.3, 0));
  g.add(box(w, 0.6, 0.25, color, 0, 0.6, -0.33));
  g.add(box(0.25, 0.55, 0.9, color, -w / 2 + 0.12, 0.45, 0));
  g.add(box(0.25, 0.55, 0.9, color, w / 2 - 0.12, 0.45, 0));
  g.add(box(0.5, 0.45, 0.14, '#f5b82e', 0.5, 0.65, -0.12));
  return g;
}

export function table(w = 1.6, d = 1.0, color = '#e9d8bd') {
  const g = new THREE.Group();
  g.add(box(w, 0.08, d, color, 0, 0.62, 0));
  g.add(box(0.1, 0.58, 0.1, '#8a6f48', -w / 2 + 0.12, 0.29, -d / 2 + 0.12));
  g.add(box(0.1, 0.58, 0.1, '#8a6f48', w / 2 - 0.12, 0.29, -d / 2 + 0.12));
  g.add(box(0.1, 0.58, 0.1, '#8a6f48', -w / 2 + 0.12, 0.29, d / 2 - 0.12));
  g.add(box(0.1, 0.58, 0.1, '#8a6f48', w / 2 - 0.12, 0.29, d / 2 - 0.12));
  return g;
}

export function coffeeMachine() {
  const g = new THREE.Group();
  g.add(box(0.9, 1.0, 0.6, '#2a2f3a', 0, 0.5, 0));
  g.add(box(0.6, 0.3, 0.05, '#4f7cff', 0, 0.8, 0.31));
  g.add(box(0.5, 0.05, 0.4, '#c9ced6', 0, 0.35, 0.2));
  g.add(box(0.12, 0.16, 0.12, '#ffffff', 0, 0.45, 0.22));
  return g;
}

export function waterCooler() {
  const g = new THREE.Group();
  g.add(box(0.5, 0.9, 0.5, '#e6eaf0', 0, 0.45, 0));
  g.add(box(0.4, 0.55, 0.4, '#8ec5ff', 0, 1.15, 0, { transparent: true, opacity: 0.7 }));
  return g;
}

export function filingCabinet() {
  const g = new THREE.Group();
  g.add(box(0.7, 1.3, 0.6, '#9aa3b0', 0, 0.65, 0));
  for (let i = 0; i < 3; i += 1) {
    g.add(box(0.5, 0.08, 0.04, '#6b7482', 0, 0.3 + i * 0.4, 0.31));
  }
  return g;
}

// ---------- Properti khas tiap divisi ----------
export function ringLight() {
  const g = new THREE.Group();
  g.add(box(0.06, 1.4, 0.06, '#2a2f3a', 0, 0.7, 0));
  g.add(box(0.5, 0.05, 0.05, '#2a2f3a', 0, 0.04, 0));
  g.add(box(0.05, 0.05, 0.5, '#2a2f3a', 0, 0.04, 0));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 8, 24), glow('#fff6d6'));
  ring.position.set(0, 1.55, 0);
  g.add(ring);
  g.add(box(0.14, 0.14, 0.1, '#222', 0, 1.55, 0.02));
  return g;
}

export function deviceShelf() {
  const g = new THREE.Group();
  g.add(box(2.4, 0.08, 0.5, '#d5dae2', 0, 1.0, 0));
  g.add(box(0.08, 1.0, 0.5, '#9aa3b0', -1.15, 0.5, 0));
  g.add(box(0.08, 1.0, 0.5, '#9aa3b0', 1.15, 0.5, 0));
  const cols = ['#8ec5ff', '#ffd68a', '#b6f0c8', '#f7b6d0', '#cdb8ff'];
  for (let i = 0; i < 5; i += 1) {
    const w = i % 2 ? 0.34 : 0.22;
    const h = i % 2 ? 0.5 : 0.4;
    const dev = group(box(w, h, 0.04, '#222', 0, 0, 0), new THREE.Mesh(new THREE.PlaneGeometry(w - 0.04, h - 0.04), glow(cols[i])));
    dev.children[1].position.z = 0.025;
    dev.position.set(-0.9 + i * 0.45, 1.3, 0);
    dev.rotation.x = -0.1;
    g.add(dev);
  }
  g.add(box(2.4, 0.08, 0.5, '#d5dae2', 0, 0.45, 0));
  return g;
}

export function serverRack() {
  const g = new THREE.Group();
  g.add(box(0.9, 1.9, 0.7, '#2a2f3a', 0, 0.95, 0));
  for (let i = 0; i < 6; i += 1) {
    g.add(box(0.74, 0.18, 0.04, '#3a4150', 0, 0.3 + i * 0.28, 0.36));
    g.add(box(0.06, 0.06, 0.02, i % 2 ? '#2fbf71' : '#ffb020', 0.28, 0.3 + i * 0.28, 0.39));
  }
  return g;
}

export function chartWall(w = 3.4, h = 1.9) {
  const g = new THREE.Group();
  g.add(box(w + 0.12, h + 0.12, 0.06, '#2a2f3a'));
  g.add(box(w, h, 0.04, '#f8fbff', 0, 0, 0.03));
  const bars = [0.35, 0.55, 0.45, 0.8, 0.65, 1.0];
  bars.forEach((v, i) => {
    const bh = v * (h * 0.7);
    g.add(box(0.28, bh, 0.03, i % 2 ? '#14b8a6' : '#4f7cff', -w / 2 + 0.45 + i * 0.5, -h / 2 + 0.2 + bh / 2, 0.06));
  });
  g.add(box(w - 0.4, 0.04, 0.02, '#c7ccd6', 0, -h / 2 + 0.17, 0.06));
  return g;
}

export function paperStack() {
  const g = new THREE.Group();
  g.add(box(0.36, 0.1, 0.28, '#ffffff', 0, 0.95, 0));
  g.add(box(0.34, 0.06, 0.26, '#eef1f6', 0.02, 1.03, 0.01));
  return g;
}

export function megaphone() {
  const g = new THREE.Group();
  g.add(box(0.2, 0.2, 0.2, '#ff8a3d', 0, 0, 0));
  g.add(box(0.36, 0.36, 0.3, '#ffb27a', 0, 0, 0.22));
  g.add(box(0.5, 0.5, 0.06, '#ff8a3d', 0, 0, 0.4));
  return g;
}

export function safe() {
  const g = new THREE.Group();
  g.add(box(0.9, 1.0, 0.8, '#4a5361', 0, 0.5, 0));
  g.add(box(0.7, 0.8, 0.04, '#5b6576', 0, 0.5, 0.42));
  g.add(box(0.14, 0.14, 0.06, '#f5b82e', 0.1, 0.5, 0.46));
  return g;
}

export function calculator() {
  const g = new THREE.Group();
  g.add(box(0.2, 0.03, 0.28, '#2a2f3a', 0, 0.93, 0));
  g.add(box(0.16, 0.01, 0.06, '#9ee2b0', 0, 0.955, -0.09));
  return g;
}

// ---------- Furnitur Kitchen & Dining + Rooftop ----------
export function fridge() {
  const g = new THREE.Group();
  g.add(box(1.0, 2.05, 0.8, '#d8dee9', 0, 1.025, 0));
  g.add(box(0.94, 1.95, 0.04, '#e5e9f0', 0, 1.025, 0.41));
  g.add(box(0.03, 1.92, 0.03, '#9aa3b0', 0, 1.025, 0.435));
  g.add(box(0.04, 0.55, 0.04, '#6b7482', -0.07, 1.2, 0.45));
  g.add(box(0.04, 0.55, 0.04, '#6b7482', 0.07, 1.2, 0.45));
  return g;
}

export function kitchenCounter() {
  const g = new THREE.Group();
  // kabinet & countertop
  g.add(box(3.4, 0.88, 0.9, '#5e6b7c', 0, 0.44, 0));
  g.add(box(3.5, 0.08, 0.98, '#f3f5f8', 0, 0.92, 0));
  // garis laci
  for (let i = -1; i <= 1; i += 1) {
    g.add(box(0.95, 0.34, 0.03, '#4b5666', i * 1.08, 0.65, 0.46));
    g.add(box(0.95, 0.36, 0.03, '#4b5666', i * 1.08, 0.25, 0.46));
    g.add(box(0.24, 0.03, 0.03, '#cbd5e1', i * 1.08, 0.72, 0.48));
  }
  // kompor induksi
  g.add(box(0.9, 0.03, 0.6, '#1e293b', -0.9, 0.975, 0));
  g.add(box(0.26, 0.01, 0.26, '#334155', -1.08, 0.995, -0.1));
  g.add(box(0.26, 0.01, 0.26, '#334155', -0.72, 0.995, 0.1));
  // bak cuci + kran
  g.add(box(0.75, 0.04, 0.52, '#cbd5e1', 0.95, 0.97, 0));
  g.add(box(0.58, 0.03, 0.38, '#64748b', 0.95, 0.985, 0));
  g.add(box(0.06, 0.28, 0.06, '#94a3b8', 0.95, 1.12, -0.22));
  g.add(box(0.06, 0.05, 0.18, '#94a3b8', 0.95, 1.25, -0.14));
  return g;
}

export function diningSet(color = '#e07a47') {
  const g = new THREE.Group();
  // meja makan
  g.add(box(1.9, 0.08, 1.15, '#e8cfa8', 0, 0.78, 0));
  for (const sx of [-0.78, 0.78]) {
    for (const sz of [-0.44, 0.44]) {
      g.add(box(0.09, 0.74, 0.09, '#7a5c3e', sx, 0.37, sz));
    }
  }
  // piring & gelas di atas meja
  g.add(box(0.28, 0.02, 0.28, '#ffffff', -0.45, 0.83, -0.22));
  g.add(box(0.28, 0.02, 0.28, '#ffffff', 0.45, 0.83, 0.22));
  g.add(box(0.1, 0.14, 0.1, '#8ec5ff', -0.2, 0.89, -0.22));
  g.add(box(0.1, 0.14, 0.1, '#ffd68a', 0.2, 0.89, 0.22));
  // 4 kursi makan
  const seats = [
    [-0.5, -0.82, 0],
    [0.5, -0.82, 0],
    [-0.5, 0.82, Math.PI],
    [0.5, 0.82, Math.PI],
  ];
  for (const [x, z, ry] of seats) {
    const c = new THREE.Group();
    c.position.set(x, 0, z);
    c.rotation.y = ry;
    c.add(box(0.46, 0.07, 0.44, color, 0, 0.44, 0));
    c.add(box(0.46, 0.46, 0.07, color, 0, 0.7, -0.19));
    c.add(box(0.06, 0.42, 0.06, '#475569', -0.17, 0.21, -0.16));
    c.add(box(0.06, 0.42, 0.06, '#475569', 0.17, 0.21, -0.16));
    c.add(box(0.06, 0.42, 0.06, '#475569', -0.17, 0.21, 0.16));
    c.add(box(0.06, 0.42, 0.06, '#475569', 0.17, 0.21, 0.16));
    g.add(c);
  }
  return g;
}

export function pergola(w = 6.2, d = 4.6) {
  const g = new THREE.Group();
  const h = 3.0;
  // 4 tiang sudut
  for (const sx of [-w / 2 + 0.15, w / 2 - 0.15]) {
    for (const sz of [-d / 2 + 0.15, d / 2 - 0.15]) {
      g.add(box(0.18, h, 0.18, '#6f4e37', sx, h / 2, sz));
    }
  }
  // balok tepi
  g.add(box(w, 0.18, 0.16, '#5c3f2b', 0, h, -d / 2 + 0.15));
  g.add(box(w, 0.18, 0.16, '#5c3f2b', 0, h, d / 2 - 0.15));
  // kisi-kisi atap
  const slats = 7;
  for (let i = 0; i < slats; i += 1) {
    const x = -w / 2 + 0.4 + (i * (w - 0.8)) / (slats - 1);
    g.add(box(0.1, 0.12, d, '#8b6343', x, h + 0.12, 0));
  }
  // lampu gantung hangat
  for (const lx of [-1.8, 0, 1.8]) {
    g.add(box(0.03, 0.35, 0.03, '#2a2f3a', lx, h - 0.18, 0));
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), glow('#ffe9a8'));
    bulb.position.set(lx, h - 0.38, 0);
    g.add(bulb);
  }
  return g;
}

export function barCounter() {
  const g = new THREE.Group();
  g.add(box(2.8, 1.0, 0.75, '#475569', 0, 0.5, 0));
  g.add(box(3.0, 0.08, 0.95, '#d6b48a', 0, 1.04, 0));
  g.add(box(0.24, 0.24, 0.24, '#0ea5e9', -0.8, 1.2, 0));
  g.add(box(0.14, 0.2, 0.14, '#ffffff', 0.3, 1.18, 0.05));
  g.add(box(0.14, 0.2, 0.14, '#ffe9a8', 0.6, 1.18, -0.05));
  // 3 kursi bar (stool)
  for (const x of [-0.9, 0, 0.9]) {
    g.add(box(0.4, 0.08, 0.4, '#0ea5e9', x, 0.72, 0.78));
    g.add(box(0.08, 0.7, 0.08, '#2a2f3a', x, 0.35, 0.78));
    g.add(box(0.38, 0.04, 0.38, '#2a2f3a', x, 0.02, 0.78));
  }
  return g;
}

export function doorUnit(color = '#4f7cff') {
  const g = new THREE.Group();
  // kusen kiri, kanan, rel geser atas, dan keset lantai (bukaan 1.8m penuh tanpa menghalangi jalan)
  g.add(box(0.12, 2.2, 0.34, '#334155', -0.96, 1.1, 0));
  g.add(box(0.12, 2.2, 0.34, '#334155', 0.96, 1.1, 0));
  g.add(box(2.9, 0.12, 0.36, '#334155', -0.42, 2.22, 0));
  g.add(box(1.9, 0.03, 0.72, '#3b4252', 0, 0.015, 0));

  // daun pintu kaca geser beraksen warna divisi yang terparkir rapi di sisi dinding (-X)
  const leaf = new THREE.Group();
  leaf.position.set(-1.32, 0, 0.2);
  leaf.add(box(0.92, 2.12, 0.06, '#475569', 0, 1.06, 0));
  leaf.add(box(0.88, 0.36, 0.07, color, 0, 0.22, 0));
  leaf.add(box(0.76, 1.46, 0.03, mat('#bae6fd', { transparent: true, opacity: 0.42 }), 0, 1.24, 0));
  leaf.add(box(0.06, 0.34, 0.12, '#e2e8f0', 0.34, 1.02, 0));
  g.add(leaf);
  return g;
}

export function presentationScreen(w = 4.4, h = 2.0) {
  const g = new THREE.Group();
  // bingkai layar presentasi + kamera conference di atas
  g.add(box(w, h, 0.08, '#0f172a', 0, 0, 0));
  g.add(box(0.45, 0.1, 0.12, '#1e293b', 0, h / 2 + 0.06, 0.02));

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(w - 0.2, h - 0.2),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  screen.position.set(0, 0, 0.048);
  g.add(screen);

  let lastSig = '';
  const updateScreen = (data = {}) => {
    const clock = data.clock || '09:00';
    const modeLabel = data.modeLabel || 'JAM KERJA';
    const agenda = data.agenda || 'Operasional Tim & Pengembangan Fitur Aktif';
    const workingCount = Number(data.workingCount || 0);
    const outCount = Number(data.outCount || 0);
    const doneCount = Number(data.doneCount || 0);
    const progress = Math.max(0.08, Math.min(1, Number(data.progress ?? 0.35)));
    const divisions = Array.isArray(data.divisions) ? data.divisions : [];

    const sig = JSON.stringify({ clock, modeLabel, agenda, workingCount, outCount, doneCount, divisions });
    if (sig === lastSig) return;
    lastSig = sig;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 1024, 512);

    // Header
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(24, 20, 976, 74);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(24, 20, 12, 74);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('DOUZXY IT COMMAND CENTER', 54, 57);

    // Badge jam & mode
    ctx.fillStyle = '#334155';
    ctx.fillRect(620, 34, 150, 46);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 24px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(clock, 695, 57);

    const modeColors = {
      'JAM KERJA': '#2563eb',
      'JAM ISTIRAHAT': '#0ea5e9',
      'ISTIRAHAT & SHOLAT DZUHUR': '#059669',
      'WAKTU SHOLAT ASHAR': '#047857',
      'RAPAT ALL-HANDS': '#7c3aed',
      'FOKUS MEJA': '#059669',
      'JAM PULANG (15:45)': '#f59e0b',
    };
    ctx.fillStyle = modeColors[modeLabel] || '#2563eb';
    ctx.fillRect(784, 34, 200, 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(modeLabel, 884, 57);

    // Box Agenda & Metrik
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(24, 110, 976, 134);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 16px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('AGENDA / STATUS TERKINI', 44, 138);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(agenda.length > 56 ? `${agenda.slice(0, 55)}…` : agenda, 44, 174);

    // Progress bar
    ctx.fillStyle = '#334155';
    ctx.fillRect(44, 208, 520, 16);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(44, 208, Math.round(520 * progress), 16);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Aktif: ${workingCount}   Di Luar/Rapat: ${outCount}   Selesai: ${doneCount}`, 588, 216);

    // Grid 8 divisi
    const cols = 4;
    const cardW = 232;
    const cardH = 108;
    for (let i = 0; i < Math.min(8, divisions.length); i += 1) {
      const d = divisions[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = 24 + col * (cardW + 16);
      const y = 264 + row * (cardH + 16);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x, y, cardW, cardH);
      ctx.fillStyle = d.color || '#4f7cff';
      ctx.fillRect(x, y, 8, cardH);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 18px system-ui, -apple-system, sans-serif';
      ctx.fillText(d.name, x + 20, y + 34);

      ctx.fillStyle = d.working ? '#fbbf24' : '#94a3b8';
      ctx.font = '600 16px system-ui, -apple-system, sans-serif';
      ctx.fillText(d.statusText || 'Siaga', x + 20, y + 72);
    }

    tex.needsUpdate = true;
  };

  updateScreen({});
  g.userData.updateScreen = updateScreen;
  return g;
}

export function conferenceTable(chairColor = '#4f46e5') {
  const g = new THREE.Group();
  // meja panjang rapat (permukaan di y=0.80)
  g.add(box(2.0, 0.08, 4.4, '#e5c99b', 0, 0.76, 0));
  g.add(box(0.32, 0.02, 3.8, '#334155', 0, 0.805, 0));
  for (const kx of [-0.72, 0.72]) {
    for (const kz of [-1.75, 0, 1.75]) {
      g.add(box(0.1, 0.72, 0.1, '#334155', kx, 0.36, kz));
    }
  }
  // 2 laptop rapat, dokumen & cangkir di atas meja
  const lap1 = laptop('#8ec5ff');
  lap1.position.set(-0.52, -0.1, -0.7);
  lap1.rotation.y = Math.PI / 2;
  g.add(lap1);
  const lap2 = laptop('#c4b5fd');
  lap2.position.set(0.52, -0.1, 0.7);
  lap2.rotation.y = -Math.PI / 2;
  g.add(lap2);
  g.add(box(0.32, 0.02, 0.42, '#ffffff', -0.45, 0.81, 0.85));
  g.add(box(0.32, 0.02, 0.42, '#ffffff', 0.45, 0.81, -0.85));
  g.add(box(0.1, 0.12, 0.1, '#f59e0b', 0.42, 0.86, 0.15));
  g.add(box(0.1, 0.12, 0.1, '#ffffff', -0.42, 0.86, -0.15));

  // 7 kursi mengelilingi meja panjang (sisi depan layar dikosongkan agar tidak menghalangi)
  const seats = [
    [-1.3, -1.35, Math.PI / 2],
    [-1.3, 0, Math.PI / 2],
    [-1.3, 1.35, Math.PI / 2],
    [1.3, -1.35, -Math.PI / 2],
    [1.3, 0, -Math.PI / 2],
    [1.3, 1.35, -Math.PI / 2],
    [0, 2.55, Math.PI],
  ];
  for (const [x, z, ry] of seats) {
    const ch = chair(chairColor);
    ch.position.set(x, 0, z);
    ch.rotation.y = ry;
    g.add(ch);
  }
  return g;
}

export function speakerTower(accentColor = '#38bdf8') {
  const g = new THREE.Group();
  // kabinet speaker aktif bertenaga + dudukan alas
  g.add(box(0.68, 0.08, 0.56, '#0f172a', 0, 0.04, 0));
  g.add(box(0.6, 1.38, 0.48, '#1e293b', 0, 0.77, 0));
  g.add(box(0.52, 1.28, 0.04, '#0f172a', 0, 0.77, 0.235));

  // tweeter atas + indikator LED aktif
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.025), glow(accentColor));
  led.position.set(0, 1.35, 0.26);
  g.add(led);
  g.add(box(0.18, 0.14, 0.04, '#334155', 0, 1.18, 0.255));
  g.add(box(0.08, 0.08, 0.02, '#94a3b8', 0, 1.18, 0.275));

  // 2 konus woofer bass (berdenyut saat musik menyala)
  const woofers = [];
  for (const wy of [0.88, 0.44]) {
    g.add(box(0.38, 0.34, 0.03, '#334155', 0, wy, 0.25));
    const cone = new THREE.Group();
    cone.position.set(0, wy, 0.265);
    cone.add(box(0.28, 0.26, 0.03, '#0f172a', 0, 0, 0));
    cone.add(box(0.14, 0.14, 0.04, accentColor, 0, 0, 0.01));
    g.add(cone);
    woofers.push(cone);
  }
  g.userData.woofers = woofers;
  return g;
}

export function standingAshtray() {
  const g = new THREE.Group();
  // asbak tiang stainless untuk sudut smoking area rooftop
  g.add(box(0.38, 0.05, 0.38, '#334155', 0, 0.025, 0));
  g.add(box(0.08, 0.85, 0.08, '#94a3b8', 0, 0.45, 0));
  g.add(box(0.3, 0.14, 0.3, '#475569', 0, 0.92, 0));
  g.add(box(0.24, 0.03, 0.24, '#cbd5e1', 0, 1.0, 0));
  g.add(box(0.16, 0.02, 0.16, '#1e293b', 0, 1.02, 0));
  return g;
}

export function vendingMachine() {
  const g = new THREE.Group();
  // badan mesin + etalase minuman bercahaya
  g.add(box(1.15, 2.05, 0.82, '#1e3a8a', 0, 1.025, 0));
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.25, 0.04), glow('#e0f2fe'));
  glass.position.set(-0.1, 1.28, 0.41);
  g.add(glass);
  const cols = ['#ef4444', '#22c55e', '#f59e0b', '#38bdf8'];
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      g.add(box(0.1, 0.18, 0.04, cols[(row + col) % cols.length], -0.32 + col * 0.15, 1.66 - row * 0.36, 0.43));
    }
  }
  g.add(box(0.2, 0.42, 0.04, '#0f172a', 0.38, 1.26, 0.41));
  g.add(box(0.72, 0.28, 0.05, '#0f172a', -0.1, 0.34, 0.41));
  return g;
}

export function officePrinter() {
  const g = new THREE.Group();
  // meja kabinet + mesin printer / scanner kantor
  g.add(box(0.95, 0.72, 0.72, '#cbd5e1', 0, 0.36, 0));
  g.add(box(0.86, 0.46, 0.62, '#f8fafc', 0, 0.95, 0));
  g.add(box(0.78, 0.06, 0.56, '#334155', 0, 1.2, 0));
  g.add(box(0.28, 0.05, 0.14, '#1e293b', 0.2, 1.23, 0.24));
  g.add(box(0.06, 0.02, 0.04, '#22c55e', 0.28, 1.255, 0.26));
  g.add(box(0.32, 0.04, 0.24, '#ffffff', -0.15, 0.96, 0.34));
  return g;
}

export function prayerMat(color = '#047857') {
  const g = new THREE.Group();
  // sajadah empuk + bingkai emas + motif kubah mihrab di sisi utara (-Z)
  g.add(box(0.74, 0.024, 1.28, color, 0, 0.012, 0));
  g.add(box(0.64, 0.026, 1.16, '#fbbf24', 0, 0.014, 0));
  g.add(box(0.58, 0.028, 1.08, color, 0, 0.016, 0));
  // motif lengkung mihrab mengarah kiblat (-Z)
  g.add(box(0.32, 0.03, 0.24, '#fde68a', 0, 0.018, -0.34));
  g.add(box(0.18, 0.032, 0.16, color, 0, 0.019, -0.32));
  // rumbai sajadah depan & belakang
  g.add(box(0.68, 0.012, 0.06, '#f8fafc', 0, 0.006, -0.67));
  g.add(box(0.68, 0.012, 0.06, '#f8fafc', 0, 0.006, 0.67));
  return g;
}

export function mihrabWall() {
  const g = new THREE.Group();
  // bingkai lengkung mihrab kiblat di dinding utara mushola (tinggi <= 2.4m agar tidak menutupi papan nama ruangan)
  g.add(box(2.7, 2.35, 0.14, '#065f46', 0, 1.175, 0));
  g.add(box(2.35, 2.1, 0.16, '#047857', 0, 1.1, 0.02));
  g.add(box(1.9, 1.85, 0.18, '#022c22', 0, 1.0, 0.04));
  // list bingkai emas & lampu LED hangat
  g.add(box(2.78, 0.09, 0.18, '#f59e0b', 0, 2.35, 0.02));
  g.add(box(0.1, 2.3, 0.18, '#f59e0b', -1.32, 1.17, 0.02));
  g.add(box(0.1, 2.3, 0.18, '#f59e0b', 1.32, 1.17, 0.02));
  const ledTop = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 0.05), glow('#fef08a'));
  ledTop.position.set(0, 1.96, 0.13);
  g.add(ledTop);
  // plakat kaligrafi emas kiri & kanan + panel jadwal sholat digital
  g.add(box(0.55, 0.55, 0.05, '#fbbf24', -2.0, 1.65, 0.06));
  g.add(box(0.45, 0.45, 0.06, '#064e3b', -2.0, 1.65, 0.07));
  g.add(box(0.55, 0.55, 0.05, '#fbbf24', 2.0, 1.65, 0.06));
  g.add(box(0.45, 0.45, 0.06, '#064e3b', 2.0, 1.65, 0.07));
  g.add(box(0.95, 0.3, 0.06, '#0f172a', 0, 2.13, 0.12));
  const clockGlow = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.18, 0.02), glow('#34d399'));
  clockGlow.position.set(0, 2.13, 0.155);
  g.add(clockGlow);
  // mimbar kecil & sajadah imam tipis
  g.add(box(0.65, 0.22, 0.55, '#b45309', 0.95, 0.11, 0.4));
  return g;
}

export function wudhuStation() {
  const g = new THREE.Group();
  // partisi keramik tempat wudhu + saluran air + 3 kran chrome
  g.add(box(2.3, 1.45, 0.18, '#e2e8f0', 0, 0.725, -0.25));
  g.add(box(2.34, 0.08, 0.22, '#059669', 0, 1.48, -0.25));
  // bak saluran pembuangan & pijakan kaki anti-slip
  g.add(box(2.3, 0.12, 0.56, '#cbd5e1', 0, 0.06, 0.06));
  g.add(box(2.14, 0.04, 0.36, '#38bdf8', 0, 0.11, 0.06));
  for (const x of [-0.7, 0, 0.7]) {
    g.add(box(0.06, 0.06, 0.24, '#94a3b8', x, 0.88, -0.06));
    g.add(box(0.05, 0.1, 0.05, '#cbd5e1', x, 0.83, 0.04));
    g.add(box(0.38, 0.05, 0.34, '#64748b', x, 0.025, 0.48));
  }
  return g;
}

export function quranRack() {
  const g = new THREE.Group();
  // rak kayu Al-Qur'an, mukena, sarung & peci
  g.add(box(1.35, 1.65, 0.42, '#92400e', 0, 0.825, 0));
  for (const y of [0.22, 0.68, 1.14, 1.56]) {
    g.add(box(1.25, 0.05, 0.38, '#b45309', 0, y, 0.02));
  }
  const mushafColors = ['#047857', '#0f766e', '#1d4ed8', '#b45309', '#be123c'];
  for (let i = 0; i < 6; i += 1) {
    g.add(box(0.08, 0.28, 0.22, mushafColors[i % mushafColors.length], -0.45 + i * 0.14, 1.32, 0.06));
  }
  // lipatan mukena & sarung bersih di rak bawah
  g.add(box(0.38, 0.14, 0.28, '#ffffff', -0.32, 0.78, 0.05));
  g.add(box(0.38, 0.14, 0.28, '#fce7f3', 0.22, 0.78, 0.05));
  g.add(box(0.38, 0.16, 0.28, '#d1fae5', -0.28, 0.33, 0.05));
  g.add(box(0.38, 0.16, 0.28, '#e2e8f0', 0.24, 0.33, 0.05));
  return g;
}
