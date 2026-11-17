import * as THREE from 'three';
import { AGENTS, DIVISIONS, agentsOf, divisionById } from '../shared/roster.js';
import { box, mat, createCharacter } from './character.js';
import * as F from './furniture.js';

export const ROOM_W = 10;
export const ROOM_D = 8;
export const PITCH_X = 12.5;
export const PITCH_Z = 10.5;
export const WALL_H = 3.6;
export const FLOOR_H = 4.6;
const FLOOR_TOP = 0.1;

export const floorY = (floor = 1) => (floor - 1) * FLOOR_H;

export const KITCHEN_POS = { x: 0.5 * PITCH_X, z: 0.5 * PITCH_Z, floor: 1 };
export const MEETING_POS = { x: 0.5 * PITCH_X, z: -0.5 * PITCH_Z, floor: 3 };
export const MUSHOLA_POS = { x: -0.5 * PITCH_X, z: 0.5 * PITCH_Z, floor: 3 };
export const ROOFTOP_POS = { x: 0.5 * PITCH_X, z: 0.5 * PITCH_Z, floor: 3 };

function tint(hex, amount) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amount);
  return `#${c.getHexString()}`;
}

function makeSign(text, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1024, 192);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(0, 150, 1024, 42);
  ctx.fillStyle = '#ffffff';
  const label = text.toUpperCase();
  let fontSize = 86;
  do {
    ctx.font = `800 ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    if (ctx.measureText(label).width <= 920 || fontSize <= 40) break;
    fontSize -= 4;
  } while (fontSize > 40);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 512, 88, 920);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.86), new THREE.MeshBasicMaterial({ map: tex }));
}

function place(parent, obj, x, y, z, ry = 0) {
  obj.position.set(x, y, z);
  obj.rotation.y = ry;
  parent.add(obj);
  return obj;
}

function buildShell(inner, color, title, col = 0) {
  const wall = tint(color, 0.36);
  const trim = tint(color, -0.08);
  const floor = tint(color, 0.42);
  const corridorEast = col === 0;

  inner.add(box(ROOM_W, 0.2, ROOM_D, floor, 0, -FLOOR_TOP, 0));

  // Cukup 1 pintu utama di sisi koridor dalam (+X untuk col=0, -X untuk col=1) agar pas di jalur jalan karyawan
  place(
    inner,
    F.doorUnit(color),
    corridorEast ? ROOM_W / 2 + 0.15 : -ROOM_W / 2 - 0.15,
    0,
    2.0,
    corridorEast ? -Math.PI / 2 : Math.PI / 2,
  );

  const northHigh = new THREE.Group();
  const northLow = new THREE.Group();
  const southHigh = new THREE.Group();
  const southLow = new THREE.Group();
  const westHigh = new THREE.Group();
  const westLow = new THREE.Group();
  const eastHigh = new THREE.Group();
  const eastLow = new THREE.Group();

  // Dinding Utara (-Z) tinggi & rendah
  northHigh.add(box(ROOM_W + 0.3, WALL_H, 0.3, wall, 0, WALL_H / 2, -ROOM_D / 2 - 0.15));
  northHigh.add(box(ROOM_W + 0.3, 0.14, 0.34, trim, 0, WALL_H + 0.07, -ROOM_D / 2 - 0.15));
  northHigh.add(box(ROOM_W, 0.22, 0.05, trim, 0, 0.11, -ROOM_D / 2 + 0.03));
  northHigh.add(box(4.8, 1.0, 0.08, trim, 0, 3.0, -ROOM_D / 2 + 0.04));
  place(northHigh, makeSign(title, tint(color, -0.02)), 0, 3.0, -ROOM_D / 2 + 0.1);
  northLow.add(box(ROOM_W + 0.2, 0.5, 0.2, wall, 0, 0.25, -ROOM_D / 2 - 0.1));

  // Dinding Selatan (+Z, tertutup penuh tanpa pintu kedua) tinggi & rendah
  southHigh.add(box(ROOM_W + 0.3, WALL_H, 0.3, wall, 0, WALL_H / 2, ROOM_D / 2 + 0.15));
  southHigh.add(box(ROOM_W + 0.3, 0.14, 0.34, trim, 0, WALL_H + 0.07, ROOM_D / 2 + 0.15));
  southHigh.add(box(ROOM_W, 0.22, 0.05, trim, 0, 0.11, ROOM_D / 2 - 0.03));
  southHigh.add(box(4.8, 1.0, 0.08, trim, 0, 3.0, ROOM_D / 2 - 0.04));
  place(southHigh, makeSign(title, tint(color, -0.02)), 0, 3.0, ROOM_D / 2 - 0.1, Math.PI);
  southLow.add(box(ROOM_W + 0.2, 0.5, 0.2, wall, 0, 0.25, ROOM_D / 2 + 0.1));

  function buildSideWall(highGrp, lowGrp, signX, hasDoor) {
    const wx = signX * (ROOM_W / 2 + 0.15);
    const lowX = signX * (ROOM_W / 2 + 0.1);
    const inX = signX * (ROOM_W / 2 - 0.03);
    const winRy = signX < 0 ? Math.PI / 2 : -Math.PI / 2;

    highGrp.add(box(0.34, 0.14, ROOM_D + 0.3, trim, wx, WALL_H + 0.07, 0));
    if (!hasDoor) {
      highGrp.add(box(0.3, WALL_H, ROOM_D + 0.3, wall, wx, WALL_H / 2, 0));
      highGrp.add(box(0.05, 0.22, ROOM_D, trim, inX, 0.11, 0));
      place(highGrp, F.windowPane(1.6, 1.3), inX, 2.0, -1.4, winRy);
      place(highGrp, F.windowPane(1.6, 1.3), inX, 2.0, 1.8, winRy);
      lowGrp.add(box(0.2, 0.5, ROOM_D + 0.2, wall, lowX, 0.25, 0));
    } else {
      // Bukaan pintu koridor selebar 2.0m di z=2.0 (z=[1.0..3.0])
      highGrp.add(box(0.3, WALL_H, 5.15, wall, wx, WALL_H / 2, -1.575));
      highGrp.add(box(0.3, WALL_H, 1.15, wall, wx, WALL_H / 2, 3.575));
      highGrp.add(box(0.3, WALL_H - 2.2, 2.0, wall, wx, (WALL_H + 2.2) / 2, 2.0));
      highGrp.add(box(0.05, 0.22, 5.0, trim, inX, 0.11, -1.5));
      highGrp.add(box(0.05, 0.22, 1.0, trim, inX, 0.11, 3.5));
      place(highGrp, F.windowPane(1.6, 1.3), inX, 2.0, -1.6, winRy);
      lowGrp.add(box(0.2, 0.5, 5.1, wall, lowX, 0.25, -1.55));
      lowGrp.add(box(0.2, 0.5, 1.1, wall, lowX, 0.25, 3.55));
    }
  }

  buildSideWall(westHigh, westLow, -1, !corridorEast);
  buildSideWall(eastHigh, eastLow, 1, corridorEast);

  inner.add(northHigh, northLow, southHigh, southLow, westHigh, westLow, eastHigh, eastLow);
  return { northHigh, northLow, southHigh, southLow, westHigh, westLow, eastHigh, eastLow };
}

function addSeat(inner, floorGroup, chars, agent, x, z, opts) {
  const { deskW, deskD, color, index, laptopColor, floor, cx, cz, col, row, divId, obstacles } = opts;
  const chairColor = tint(color, -0.18);
  place(inner, F.chair(chairColor), x, 0, z);
  const deskZ = z + deskD / 2 + 0.35;
  const deskGroup = place(inner, F.desk(deskW, deskD), x, 0, deskZ);
  obstacles?.push({
    floor,
    minX: cx + x - deskW / 2,
    maxX: cx + x + deskW / 2,
    minZ: cz + deskZ - deskD / 2,
    maxZ: cz + deskZ + deskD / 2,
  });
  const deskLaptop = place(deskGroup, F.laptop(laptopColor), 0, 0, -0.2);
  place(deskGroup, F.mug(['#ffffff', '#ffd68a', '#cde8ff', '#f7c6d9'][index % 4]), deskW / 2 - 0.4, 0, 0.1);
  if (agent.leader) {
    deskGroup.add(box(0.5, 0.1, 0.04, color, -deskW / 2 + 0.55, 0.96, deskD / 2 - 0.12));
  }
  const ch = createCharacter(agent, color, index);
  ch.deskLaptop = deskLaptop;
  ch.floor = floor;
  ch.homeFloor = floor;
  ch.roomId = divId;
  ch.col = col;
  ch.row = row;
  ch.cx = cx;
  ch.cz = cz;
  ch.hit.userData.floor = floor;
  ch.setHome(cx + x, FLOOR_TOP, cz + z);
  floorGroup.add(ch.root);
  chars.push(ch);
  return { ch, deskGroup };
}

function buildFloorPlate(group, floorNum) {
  const towerW = PITCH_X + ROOM_W + 2.6;
  const towerD = PITCH_Z + ROOM_D + 2.6;
  const slab = box(towerW, 0.36, towerD, '#d3dbe6', 0, -0.2, 0);
  slab.castShadow = floorNum > 1;
  group.add(slab);

  const trim = box(towerW + 0.3, 0.16, towerD + 0.3, '#94a3b8', 0, -0.34, 0);
  trim.castShadow = false;
  group.add(trim);

  // garis koridor silang di tengah lantai + medali lobi tengah
  const laneX = box(towerW - 1.5, 0.02, 0.14, '#c2ccda', 0, -0.01, 0);
  const laneZ = box(0.14, 0.02, towerD - 1.5, '#c2ccda', 0, -0.01, 0);
  laneX.castShadow = false;
  laneZ.castShadow = false;
  group.add(laneX, laneZ);
  const hub = box(1.9, 0.02, 1.9, '#cbd5e1', 0, -0.005, 0);
  hub.castShadow = false;
  group.add(hub);

  // inti lift di ujung utara koridor tengah (bebas halangan persimpangan)
  const liftZ = -8.8;
  const coreH = floorNum < 3 ? FLOOR_H - 0.1 : 2.55;
  const core = box(2.2, coreH, 1.6, '#64748b', 0, coreH / 2 - 0.05, liftZ);
  group.add(core);
  // kusen & pintu ganda lift menghadap koridor (+Z)
  group.add(box(1.5, 2.25, 0.08, '#1e293b', 0, 1.12, liftZ + 0.81));
  group.add(box(0.62, 2.1, 0.05, '#475569', -0.33, 1.05, liftZ + 0.84));
  group.add(box(0.62, 2.1, 0.05, '#475569', 0.33, 1.05, liftZ + 0.84));
  group.add(box(0.03, 2.1, 0.06, '#0f172a', 0, 1.05, liftZ + 0.85));
  group.add(box(0.45, 0.16, 0.04, '#38bdf8', 0, 2.38, liftZ + 0.82));

  // pilar struktur gedung di ke-4 sudut luar untuk Lt. 1 & Lt. 2
  if (floorNum < 3) {
    const px = towerW / 2 - 0.35;
    const pz = towerD / 2 - 0.35;
    for (const sx of [-px, px]) {
      for (const sz of [-pz, pz]) {
        group.add(box(0.5, FLOOR_H, 0.5, '#64748b', sx, FLOOR_H / 2 - 0.1, sz));
      }
    }
  }
}

function buildDivisionRoom(div, floorGroup, chars, shells, obstacles, bossSpots) {
  const room = new THREE.Group();
  const cx = (div.col - 0.5) * PITCH_X;
  const cz = (div.row - 0.5) * PITCH_Z;
  room.position.set(cx, 0, cz);
  const inner = new THREE.Group();
  inner.position.y = FLOOR_TOP;
  room.add(inner);

  const shell = buildShell(inner, div.color, div.name, div.col);
  shells.push(shell);
  { const rug = F.rug(5.2, 3.2, tint(div.color, 0.3)); rug.position.set(0, 0.0, 1.0); inner.add(rug); }

  const boxObs = (lx, lz, w, d) => obstacles?.push({
    floor: div.floor,
    minX: cx + lx - w / 2,
    maxX: cx + lx + w / 2,
    minZ: cz + lz - d / 2,
    maxZ: cz + lz + d / 2,
  });

  const members = agentsOf(div.id);
  const leader = members.find((m) => m.leader) || members[0];
  const team = members.filter((m) => m.id !== leader?.id);
  const glowColors = { pm: '#cfe0ff', backend: '#d8ccff', frontend: '#ffd9bd', mobile: '#c8f3ee', devops: '#d9e2f2', qa: '#c9f2dc', uiux: '#ffd0e6', data: '#fff0c4' };
  const lc = glowColors[div.id] || '#8ec5ff';
  const baseSeat = { color: div.color, laptopColor: lc, floor: div.floor, cx, cz, col: div.col, row: div.row, divId: div.id, obstacles };

  if (members.length === 1 && leader) {
    // 1 spesialis all-rounder: ruangan lega dengan sofa tamu kecil
    addSeat(inner, floorGroup, chars, leader, 0, -2.2, { ...baseSeat, deskW: 2.8, deskD: 1.3, index: 0 });
    place(inner, F.sofa(2.2, tint(div.color, -0.15)), -3.2, 0, 1.4, Math.PI / 2);
    boxObs(-3.2, 1.4, 0.85, 2.2);
    bossSpots?.push({ floor: div.floor, x: cx - 3.2, z: cz + 1.4, lookX: cx, lookZ: cz + 1.4, kind: 'sit', label: `Duduk di Sofa ${div.short}`, icon: 'fa-couch' });
    place(shell.northHigh, F.clock(), 0, 2.3, -ROOM_D / 2 + 0.05);
    place(inner, F.plant(1), -4.3, 0, 3.3);
    place(inner, F.plant(1.1), 4.3, 0, 3.3);
  } else if (leader) {
    // tata letak dinamis untuk 2, 3, atau 4 orang
    addSeat(inner, floorGroup, chars, leader, 0, -3.0, { ...baseSeat, deskW: 2.6, deskD: 1.3, index: 0 });

    const xs = team.length === 1 ? [0] : team.length === 2 ? [-2.3, 2.3] : [-3.4, 0, 3.4];
    const deskW = team.length === 1 ? 2.5 : team.length === 2 ? 2.35 : 2.2;
    const deskD = team.length === 1 ? 1.25 : 1.2;
    team.forEach((m, i) => {
      addSeat(inner, floorGroup, chars, m, xs[i] ?? 0, 0.3, { ...baseSeat, deskW, deskD, index: i + 1 });
    });
    place(shell.northHigh, F.clock(), 0, 2.3, -ROOM_D / 2 + 0.05);
    place(inner, F.plant(1), -4.3, 0, 3.3);
    place(inner, F.plant(1.15), 4.3, 0, 3.3);
    place(inner, F.plant(0.9), 4.4, 0, -3.5);
  }

  // properti khas divisi
  const wallZ = -ROOM_D / 2 + 0.2;
  switch (div.id) {
    case 'pm':
      place(shell.northHigh, F.whiteboard(2.6, 1.3), -3.3, 1.75, -ROOM_D / 2 + 0.06);
      place(inner, F.sofa(2.4), 3.2, 0, -3.3);
      place(inner, F.table(1.2, 0.8), 3.2, 0, -2.0);
      boxObs(3.2, -3.3, 2.4, 0.85);
      boxObs(3.2, -2.0, 1.2, 0.8);
      bossSpots?.push({ floor: div.floor, x: cx + 3.2, z: cz - 3.3, lookX: cx + 3.2, lookZ: cz - 1.5, kind: 'sit', label: 'Duduk di Sofa PM', icon: 'fa-couch' });
      break;
    case 'backend':
      place(shell.northHigh, F.whiteboard(2.6, 1.3), -3.3, 1.75, -ROOM_D / 2 + 0.06);
      place(inner, F.serverRack(), 3.9, 0, -3.2);
      boxObs(3.9, -3.2, 0.9, 0.9);
      break;
    case 'frontend':
      place(shell.northHigh, F.whiteboard(2.6, 1.3), -3.3, 1.75, -ROOM_D / 2 + 0.06);
      place(inner, F.bookshelf(2.2, 2.1), 3.3, 0, wallZ + 0.1);
      boxObs(3.3, wallZ + 0.1, 2.2, 0.5);
      break;
    case 'mobile':
      place(shell.northHigh, F.whiteboard(2.6, 1.3), -3.3, 1.75, -ROOM_D / 2 + 0.06);
      place(inner, F.deviceShelf(), 3.3, 0, wallZ + 0.2);
      boxObs(3.3, wallZ + 0.2, 2.2, 0.5);
      break;
    case 'devops':
      place(inner, F.serverRack(), -3.9, 0, -3.2);
      place(inner, F.serverRack(), -2.7, 0, -3.2);
      boxObs(-3.9, -3.2, 0.9, 0.9);
      boxObs(-2.7, -3.2, 0.9, 0.9);
      place(shell.northHigh, F.chartWall(3.2, 1.7), 2.8, 1.75, -ROOM_D / 2 + 0.06);
      break;
    case 'qa':
      place(shell.northHigh, F.whiteboard(2.6, 1.3), -3.3, 1.75, -ROOM_D / 2 + 0.06);
      place(inner, F.deviceShelf(), 3.3, 0, wallZ + 0.2);
      boxObs(3.3, wallZ + 0.2, 2.2, 0.5);
      break;
    case 'uiux':
      place(shell.northHigh, F.whiteboard(2.6, 1.3), -3.3, 1.75, -ROOM_D / 2 + 0.06);
      place(inner, F.ringLight(), -4.0, 0, -1.8, 0.5);
      place(inner, F.bookshelf(2.2, 2.1), 3.3, 0, wallZ + 0.1);
      boxObs(3.3, wallZ + 0.1, 2.2, 0.5);
      break;
    case 'data':
      place(shell.northHigh, F.chartWall(3.6, 1.9), -2.8, 1.75, -ROOM_D / 2 + 0.06);
      place(inner, F.filingCabinet(), 3.7, 0, -3.4);
      place(inner, F.bookshelf(2.0, 2.1), 2.2, 0, wallZ + 0.1);
      boxObs(3.7, -3.4, 0.8, 0.7);
      boxObs(2.2, wallZ + 0.1, 2.0, 0.5);
      break;
    default:
  }

  floorGroup.add(room);
  return { id: div.id, floor: div.floor, col: div.col, row: div.row, cx, cz, center: new THREE.Vector3(cx, floorY(div.floor), cz), group: room };
}

function buildKitchenDining(floorGroup, shells, speakers) {
  const room = new THREE.Group();
  room.position.set(KITCHEN_POS.x, 0, KITCHEN_POS.z);
  const inner = new THREE.Group();
  inner.position.y = FLOOR_TOP;
  room.add(inner);
  const color = '#e07a47';
  shells.push(buildShell(inner, color, 'Kitchen & Dining', 1));
  { const rug = F.rug(5.8, 3.8, '#f5dcc8'); rug.position.set(0, 0, 1.3); inner.add(rug); }
  place(inner, F.kitchenCounter(), -0.9, 0, -3.2);
  place(inner, F.fridge(), -4.0, 0, -3.2);
  place(inner, F.coffeeMachine(), 2.2, 0, -3.2);
  place(inner, F.waterCooler(), 3.6, 0, -3.2);
  place(inner, F.diningSet('#e07a47'), -2.1, 0, 1.3);
  place(inner, F.diningSet('#4f7cff'), 2.1, 0, 1.3);
  place(inner, F.vendingMachine(), 4.0, 0, -0.6, -Math.PI / 2);
  speakers.push(place(inner, F.speakerTower('#f97316'), -4.1, 0, -1.2, Math.PI / 4));
  place(inner, F.plant(1.1), -4.3, 0, 3.3);
  place(inner, F.plant(1.0), 4.3, 0, 3.3);
  floorGroup.add(room);
  return room;
}

function buildMeetingRoom(floorGroup, shells) {
  const room = new THREE.Group();
  room.position.set(MEETING_POS.x, 0, MEETING_POS.z);
  const inner = new THREE.Group();
  inner.position.y = FLOOR_TOP;
  room.add(inner);
  const color = '#6366f1';
  const shell = buildShell(inner, color, 'Ruang Meeting', 1);
  shells.push(shell);

  // karpet rapat + meja panjang + 7 kursi di tengah ruangan (sisi depan layar kosong agar lega)
  { const rug = F.rug(4.4, 5.6, '#dbeafe'); rug.position.set(0, 0, 0.25); inner.add(rug); }
  place(inner, F.conferenceTable('#4f46e5'), 0, 0, 0.25);

  // layar presentasi besar (dinamis CanvasTexture) di dinding depan + whiteboard & jam dinding
  const screenObj = place(shell.northHigh, F.presentationScreen(4.4, 2.0), 0, 1.8, -ROOM_D / 2 + 0.08);
  place(shell.northHigh, F.whiteboard(2.0, 1.2), 3.4, 1.75, -ROOM_D / 2 + 0.06);
  place(shell.northHigh, F.clock(), -3.6, 2.4, -ROOM_D / 2 + 0.05);

  // dispenser sudut & tanaman hias
  place(inner, F.waterCooler(), 4.1, 0, -3.2);
  place(inner, F.plant(1.1), -4.3, 0, 3.3);
  place(inner, F.plant(1.0), 4.3, 0, 3.3);
  floorGroup.add(room);
  return { room, screenObj };
}

function buildMushola(floorGroup, shells) {
  const room = new THREE.Group();
  room.position.set(MUSHOLA_POS.x, 0, MUSHOLA_POS.z);
  const inner = new THREE.Group();
  inner.position.y = FLOOR_TOP;
  room.add(inner);
  const color = '#059669';
  shells.push(buildShell(inner, color, 'Mushola Al-Qalam', 0));
  { const rug = F.rug(7.6, 5.8, '#d1fae5'); rug.position.set(0, 0, -0.3); inner.add(rug); }
  place(inner, F.mihrabWall(), 0, 0, -ROOM_D / 2 + 0.14);
  // Imam (baris depan menghadap kiblat -Z) + 2 shaf makmum (8 sajadah)
  place(inner, F.prayerMat('#047857'), 0, 0.01, -2.1);
  for (const sx of [-2.4, -0.8, 0.8, 2.4]) {
    place(inner, F.prayerMat('#059669'), sx, 0.01, -0.5);
    place(inner, F.prayerMat('#0d9488'), sx, 0.01, 1.1);
  }
  place(inner, F.wudhuStation(), 3.9, 0, -1.6, -Math.PI / 2);
  place(inner, F.quranRack(), -4.15, 0, -2.1, Math.PI / 2);
  place(inner, F.plant(1.0), -4.3, 0, 3.3);
  place(inner, F.plant(1.0), 4.3, 0, 3.3);
  floorGroup.add(room);
  return room;
}

function buildSkyRooftop(floorGroup, speakers) {
  const towerW = PITCH_X + ROOM_W + 2.6;
  const towerD = PITCH_Z + ROOM_D + 2.6;
  const hw = towerW / 2 - 0.35;
  const hd = towerD / 2 - 0.35;

  const terrace = new THREE.Group();
  terrace.position.y = 0.02;

  // dek kayu rooftop berada di sisi kanan depan (Lt. 3) berdampingan dengan Mushola
  terrace.add(box(10.8, 0.08, 9.4, '#a67b5b', 6.3, 0.04, 5.1));

  // pagar kaca pembatas sisi kanan & depan rooftop
  const glass = mat('#9ec5ff', { transparent: true, opacity: 0.32 });
  const railH = 0.9;
  const rail = (w, d, x, z) => {
    terrace.add(box(w, railH, d, glass, x, railH / 2, z));
    terrace.add(box(w + 0.04, 0.06, d + 0.04, '#334155', x, railH, z));
  };
  rail(0.06, 10.6, hw, 4.9); // sisi kanan depan
  rail(11.4, 0.06, 6.4, hd); // sisi depan kanan

  // papan mahkota gedung "DOUZXY IT TOWER" di atas tengah ujung utara Lantai 3 (dua sisi)
  terrace.add(box(0.14, 1.5, 0.14, '#1e293b', -1.8, 2.8, -hd + 0.08));
  terrace.add(box(0.14, 1.5, 0.14, '#1e293b', 1.8, 2.8, -hd + 0.08));
  terrace.add(box(5.0, 1.05, 0.14, '#1e293b', 0, 3.65, -hd + 0.08));
  place(terrace, makeSign('DOUZXY IT TOWER', '#0ea5e9'), 0, 3.65, -hd + 0.16);
  place(terrace, makeSign('DOUZXY IT TOWER', '#0ea5e9'), 0, 3.65, -hd, Math.PI);

  // pergola sofa lounge + speaker aktif di sisi kanan depan
  { const rug = F.rug(4.8, 3.8, '#7ec88b'); rug.position.set(4.5, -0.02, 3.4); terrace.add(rug); }
  place(terrace, F.pergola(4.8, 3.8), 4.5, 0.08, 3.4);
  place(terrace, F.sofa(2.4, '#0284c7'), 4.3, 0.08, 2.3);
  place(terrace, F.sofa(2.0, '#38bdf8'), 6.2, 0.08, 3.6, -Math.PI / 2);
  place(terrace, F.table(1.4, 0.8, '#e9d8bd'), 4.4, 0.08, 3.7);
  speakers.push(place(terrace, F.speakerTower('#38bdf8'), 2.1, 0.08, 1.5, Math.PI / 5));

  // sky bar, dining & area merokok sudut
  place(terrace, F.barCounter(), 9.4, 0.08, 2.8, -Math.PI / 8);
  place(terrace, F.diningSet('#0ea5e9'), 4.8, 0.08, 7.2);
  place(terrace, F.plant(1.2), 11.3, 0.08, 9.2);
  place(terrace, F.plant(1.1), 11.3, 0.08, 0.8);
  place(terrace, F.plant(1.0), 1.6, 0.08, 9.2);
  place(terrace, F.standingAshtray(), 10.2, 0.08, 8.2);

  floorGroup.add(terrace);
  return terrace;
}

export function buildOffice(scene) {
  const chars = [];
  const rooms = new Map();

  const towerW = PITCH_X + ROOM_W + 2.6;
  const towerD = PITCH_Z + ROOM_D + 2.6;

  // pelataran plaza / halaman dasar gedung
  const plaza = box(towerW + 5.0, 0.35, towerD + 5.0, '#cbd5e1', 0, -0.55, 0);
  plaza.castShadow = false;
  scene.add(plaza);
  const plazaEdge = box(towerW + 5.8, 0.25, towerD + 5.8, '#94a3b8', 0, -0.75, 0);
  plazaEdge.castShadow = false;
  scene.add(plazaEdge);
  place(scene, F.plant(1.4), -towerW / 2 - 1.2, -0.37, towerD / 2 + 1.2);
  place(scene, F.plant(1.4), towerW / 2 + 1.2, -0.37, towerD / 2 + 1.2);

  // 3 grup lantai bertingkat
  const floorGroups = new Map();
  for (const f of [1, 2, 3]) {
    const fg = new THREE.Group();
    fg.position.y = floorY(f);
    buildFloorPlate(fg, f);
    scene.add(fg);
    floorGroups.set(f, fg);
  }

  const obstacles = [];
  const bossSpots = [];
  const addObs = (floor, x, z, w, d) => obstacles.push({ floor, minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });

  const shells = [];
  const speakers = [];
  DIVISIONS.forEach((d) => rooms.set(d.id, buildDivisionRoom(d, floorGroups.get(d.floor), chars, shells, obstacles, bossSpots)));
  buildKitchenDining(floorGroups.get(1), shells, speakers);
  addObs(1, KITCHEN_POS.x - 0.9, KITCHEN_POS.z - 3.2, 4.2, 0.9);
  addObs(1, KITCHEN_POS.x - 4.0, KITCHEN_POS.z - 3.2, 1.0, 0.9);
  addObs(1, KITCHEN_POS.x + 2.2, KITCHEN_POS.z - 3.2, 0.9, 0.8);
  addObs(1, KITCHEN_POS.x + 3.6, KITCHEN_POS.z - 3.2, 0.7, 0.7);
  addObs(1, KITCHEN_POS.x - 2.1, KITCHEN_POS.z + 1.3, 1.5, 1.05);
  addObs(1, KITCHEN_POS.x + 2.1, KITCHEN_POS.z + 1.3, 1.5, 1.05);
  addObs(1, KITCHEN_POS.x + 4.0, KITCHEN_POS.z - 0.6, 0.9, 1.2);
  addObs(1, KITCHEN_POS.x - 4.1, KITCHEN_POS.z - 1.2, 0.6, 0.6);

  const { screenObj: meetingScreen } = buildMeetingRoom(floorGroups.get(3), shells);
  addObs(3, MEETING_POS.x, MEETING_POS.z + 0.25, 1.9, 4.2);
  addObs(3, MEETING_POS.x + 4.1, MEETING_POS.z - 3.2, 0.7, 0.7);

  buildMushola(floorGroups.get(3), shells);
  addObs(3, MUSHOLA_POS.x + 3.9, MUSHOLA_POS.z - 1.6, 0.8, 2.4);
  addObs(3, MUSHOLA_POS.x - 4.15, MUSHOLA_POS.z - 2.1, 0.6, 1.4);

  buildSkyRooftop(floorGroups.get(3), speakers);
  addObs(3, 4.3, 2.3, 2.4, 0.85);
  addObs(3, 6.2, 3.6, 0.85, 2.0);
  addObs(3, 4.4, 3.7, 1.4, 0.8);
  addObs(3, 9.4, 2.8, 2.2, 0.9);
  addObs(3, 4.8, 7.2, 1.5, 1.05);
  addObs(3, 2.1, 1.5, 0.6, 0.6);

  speakers.push(place(floorGroups.get(1), F.speakerTower('#4f7cff'), -0.7, 0.02, -5.4, 0.3));
  speakers.push(place(floorGroups.get(2), F.speakerTower('#8b5cf6'), -0.7, 0.02, -5.4, 0.3));
  place(floorGroups.get(1), F.officePrinter(), 0.72, 0.02, -3.8, -Math.PI / 2);
  place(floorGroups.get(2), F.officePrinter(), 0.72, 0.02, -3.8, -Math.PI / 2);
  for (const f of [1, 2]) {
    addObs(f, -0.7, -5.4, 0.6, 0.6);
    addObs(f, 0.72, -3.8, 0.8, 0.8);
  }

  // Spot interaksi Bos (sholat di Mushola, wudhu, duduk di Pantry/Meeting/Rooftop, ngopi)
  bossSpots.push(
    { floor: 3, x: MUSHOLA_POS.x, z: MUSHOLA_POS.z - 2.1, lookX: MUSHOLA_POS.x, lookZ: MUSHOLA_POS.z - 5, kind: 'pray', label: 'Sholat (Imam) di Mushola', icon: 'fa-mosque' },
    ...[-2.4, -0.8, 0.8, 2.4].flatMap((sx) => [
      { floor: 3, x: MUSHOLA_POS.x + sx, z: MUSHOLA_POS.z - 0.5, lookX: MUSHOLA_POS.x + sx, lookZ: MUSHOLA_POS.z - 5, kind: 'pray', label: 'Sholat di Mushola', icon: 'fa-mosque' },
      { floor: 3, x: MUSHOLA_POS.x + sx, z: MUSHOLA_POS.z + 1.1, lookX: MUSHOLA_POS.x + sx, lookZ: MUSHOLA_POS.z - 5, kind: 'pray', label: 'Sholat di Mushola', icon: 'fa-mosque' },
    ]),
    { floor: 3, x: MUSHOLA_POS.x + 3.1, z: MUSHOLA_POS.z - 1.6, lookX: MUSHOLA_POS.x + 3.9, lookZ: MUSHOLA_POS.z - 1.6, kind: 'stand', label: 'Wudhu di Mushola', icon: 'fa-mosque' },
    { floor: 1, x: 3.65, z: 5.73, lookX: 4.15, lookZ: 6.55, kind: 'sit', label: 'Duduk Ngopi di Pantry', icon: 'fa-mug-hot', prop: 'mug' },
    { floor: 1, x: 4.65, z: 5.73, lookX: 4.15, lookZ: 6.55, kind: 'sit', label: 'Duduk di Pantry', icon: 'fa-utensils', prop: null },
    { floor: 1, x: 7.85, z: 5.73, lookX: 8.35, lookZ: 6.55, kind: 'sit', label: 'Duduk Ngopi di Pantry', icon: 'fa-mug-hot', prop: 'mug' },
    { floor: 1, x: 8.85, z: 5.73, lookX: 8.35, lookZ: 6.55, kind: 'sit', label: 'Duduk di Pantry', icon: 'fa-utensils', prop: null },
    { floor: 1, x: 8.45, z: 3.35, lookX: 8.45, lookZ: 2.05, kind: 'stand', label: 'Seduh Kopi di Pantry', icon: 'fa-mug-hot', prop: 'mug' },
    { floor: 1, x: 9.05, z: 4.65, lookX: 10.25, lookZ: 4.65, kind: 'stand', label: 'Jajan di Vending Machine', icon: 'fa-bottle-water', prop: null },
    { floor: 3, x: 4.95, z: -6.35, lookX: 6.25, lookZ: -5.0, kind: 'sit', label: 'Duduk di Ruang Meeting', icon: 'fa-users', prop: 'laptop' },
    { floor: 3, x: 4.95, z: -5.0, lookX: 6.25, lookZ: -5.0, kind: 'sit', label: 'Duduk di Ruang Meeting', icon: 'fa-users', prop: null },
    { floor: 3, x: 4.95, z: -3.65, lookX: 6.25, lookZ: -5.0, kind: 'sit', label: 'Duduk di Ruang Meeting', icon: 'fa-users', prop: null },
    { floor: 3, x: 7.55, z: -6.35, lookX: 6.25, lookZ: -5.0, kind: 'sit', label: 'Duduk di Ruang Meeting', icon: 'fa-users', prop: null },
    { floor: 3, x: 7.55, z: -5.0, lookX: 6.25, lookZ: -5.0, kind: 'sit', label: 'Duduk di Ruang Meeting', icon: 'fa-users', prop: null },
    { floor: 3, x: 7.55, z: -3.65, lookX: 6.25, lookZ: -5.0, kind: 'sit', label: 'Duduk di Ruang Meeting', icon: 'fa-users', prop: null },
    { floor: 3, x: 6.25, z: -2.45, lookX: 6.25, lookZ: -5.0, kind: 'sit', label: 'Duduk di Ruang Meeting', icon: 'fa-users', prop: null },
    { floor: 3, x: 4.3, z: 2.3, lookX: 4.4, lookZ: 3.7, kind: 'sit', label: 'Duduk di Sofa Rooftop', icon: 'fa-couch', prop: 'mug' },
    { floor: 3, x: 6.2, z: 3.6, lookX: 4.4, lookZ: 3.7, kind: 'sit', label: 'Duduk di Lounge Rooftop', icon: 'fa-couch', prop: 'mug' },
    { floor: 3, x: 9.1, z: 3.52, lookX: 9.4, lookZ: 2.8, kind: 'sit', label: 'Duduk di Sky Bar', icon: 'fa-martini-glass-citrus', prop: 'mug' },
    { floor: 3, x: 4.3, z: 6.38, lookX: 4.8, lookZ: 7.2, kind: 'sit', label: 'Duduk di Meja Rooftop', icon: 'fa-utensils', prop: 'mug' },
    { floor: 3, x: 5.3, z: 6.38, lookX: 4.8, lookZ: 7.2, kind: 'sit', label: 'Duduk di Meja Rooftop', icon: 'fa-utensils', prop: 'mug' },
    { floor: 3, x: 4.3, z: 8.02, lookX: 4.8, lookZ: 7.2, kind: 'sit', label: 'Duduk di Meja Rooftop', icon: 'fa-utensils', prop: 'mug' },
    { floor: 3, x: 5.3, z: 8.02, lookX: 4.8, lookZ: 7.2, kind: 'sit', label: 'Duduk di Meja Rooftop', icon: 'fa-utensils', prop: 'mug' },
    { floor: 3, x: 9.1, z: 8.2, lookX: 10.2, lookZ: 8.2, kind: 'stand', label: 'Santai di Rooftop', icon: 'fa-smoking', prop: 'cigarette' },
  );

  for (const ch of chars) {
    ch.onChangeFloor = (c, nextFloor) => {
      c.floor = nextFloor;
      c.hit.userData.floor = nextFloor;
      floorGroups.get(nextFloor)?.add(c.root);
    };
  }

  // ---------- Sistem Interaksi Sosial & Aktivitas Lintas Lantai ----------
  // Koordinat kursi makan Kitchen: meja 1 (4.15, 6.55), meja 2 (8.35, 6.55)
  const HANGOUTS = [
    { kind: 'kitchen', floor: 1, doorX: 1.25, doorZ: 7.25, inX: 2.45, inZ: 7.25, aisleZ: 4.65, x: 8.45, z: 3.35, look: new THREE.Vector3(8.45, 0, 2.05), prop: 'mug', icon: 'fa-mug-hot', labels: ['Seduh kopi sambil rehat bentar', 'Ambil jajanan & kopi di Pantry'] },
    { kind: 'kitchen', floor: 1, doorX: 1.25, doorZ: 7.25, inX: 2.45, inZ: 7.25, aisleZ: 4.65, x: 9.05, z: 4.65, look: new THREE.Vector3(10.25, 0, 4.65), prop: null, icon: 'fa-bottle-water', labels: ['Beli minuman dingin di Vending', 'Jajan cemilan di Pantry'] },
    { kind: 'kitchen', floor: 1, doorX: 1.25, doorZ: 7.25, inX: 2.45, inZ: 7.25, aisleZ: 4.65, x: 7.55, z: 3.55, look: new THREE.Vector3(8.45, 0, 2.05), prop: 'mug', icon: 'fa-cookie-bite', labels: ['Jajan snack di Pantry', 'Ngemil sebentar di Pantry'] },
    { kind: 'kitchen', floor: 1, doorX: 1.25, doorZ: 7.25, inX: 2.45, inZ: 7.25, aisleZ: 5.1, x: 3.65, z: 5.73, look: new THREE.Vector3(4.15, 0, 6.55), sitAtPause: true, prop: 'laptop', icon: 'fa-laptop-code', labels: ['Duduk jajan & buka laptop', 'Ngoding santai di Pantry'] },
    { kind: 'kitchen', floor: 1, doorX: 1.25, doorZ: 7.25, inX: 2.45, inZ: 7.25, aisleZ: 5.1, x: 7.85, z: 5.73, look: new THREE.Vector3(8.35, 0, 6.55), sitAtPause: true, prop: 'mug', icon: 'fa-utensils', labels: ['Duduk ngopi & jajan di Pantry', 'Rehat minum sebentar di Pantry'] },
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, x: 4.95, z: -6.35, look: new THREE.Vector3(6.25, 0, -5.0), sitAtPause: true, prop: 'laptop', icon: 'fa-laptop-code', labels: ['Presentasi laptop di Meeting', 'Review sprint di Meeting'] },
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, x: 4.95, z: -3.65, look: new THREE.Vector3(6.25, 0, -5.0), sitAtPause: true, prop: null, icon: 'fa-users', labels: ['Diskusi duduk di Meeting', 'Brainstorming singkat'] },
    { kind: 'rooftop', floor: 3, corridorZ: 3.7, x: 4.3, z: 2.38, look: new THREE.Vector3(4.4, 0, 3.7), sitAtPause: true, prop: 'laptop', icon: 'fa-laptop-code', labels: ['Kerja bawa laptop di Sofa Rooftop', 'Ngoding santai cari angin'] },
    { kind: 'rooftop', floor: 3, corridorZ: 3.7, x: 6.12, z: 3.6, look: new THREE.Vector3(4.4, 0, 3.7), sitAtPause: true, prop: 'mug', icon: 'fa-mug-hot', labels: ['Duduk ngopi di Pergola Rooftop', 'Chill duduk di Lounge'] },
    { kind: 'rooftop', floor: 3, corridorZ: 8.2, x: 9.1, z: 8.2, look: new THREE.Vector3(10.2, 0, 8.2), prop: 'cigarette', icon: 'fa-smoking', labels: ['Ngerokok santai di Rooftop', 'Smoking break di Rooftop'] },
    { kind: 'rooftop', floor: 3, corridorZ: 3.7, x: 8.4, z: 3.65, look: new THREE.Vector3(9.4, 0, 2.8), sitAtPause: true, prop: 'mug', icon: 'fa-mug-hot', labels: ['Duduk di Sky Bar', 'Ngopi santai di Bar Rooftop'] },
    { kind: 'rooftop', floor: 3, corridorZ: 8.2, x: 2.6, z: 8.2, look: new THREE.Vector3(2.6, 0, 10.2), prop: 'phone', icon: 'fa-mobile-screen', labels: ['Angkat telepon di Rooftop', 'Cek HP & cari udara segar'] },
    { kind: 'corridor', floor: 1, x: 0.0, z: -3.8, look: new THREE.Vector3(0.72, 0, -3.8), prop: null, icon: 'fa-print', labels: ['Ambil print di Printer', 'Scan dokumen proyek'] },
    { kind: 'corridor', floor: 2, x: 0.0, z: -3.8, look: new THREE.Vector3(0.72, 0, -3.8), prop: null, icon: 'fa-print', labels: ['Cetak spec di Printer', 'Ambil dokumen tim'] },
  ];
  const MUSIC_SPOTS = [
    { kind: 'rooftop', floor: 3, corridorZ: 3.7, x: 4.3, z: 2.38, look: new THREE.Vector3(2.1, 0, 1.5), sitAtPause: true, icon: 'fa-volume-high', labels: ['Dengerin speaker di Sofa', 'Vibe musik bareng tim'] },
    { kind: 'rooftop', floor: 3, corridorZ: 4.9, x: 3.1, z: 4.9, look: new THREE.Vector3(2.1, 0, 1.5), icon: 'fa-music', labels: ['Jamming bareng di Rooftop', 'Santai dengerin lagu'] },
    { kind: 'rooftop', floor: 3, corridorZ: 3.7, x: 6.12, z: 3.6, look: new THREE.Vector3(2.1, 0, 1.5), sitAtPause: true, icon: 'fa-volume-high', labels: ['Chill musik di Lounge Rooftop', 'Dengerin bareng'] },
    { kind: 'rooftop', floor: 3, corridorZ: 6.4, x: 3.8, z: 7.2, look: new THREE.Vector3(2.1, 0, 1.5), sitAtPause: true, icon: 'fa-music', labels: ['Vibe musik di Meja Rooftop', 'Jamming bareng'] },
    { kind: 'kitchen', floor: 1, doorX: 1.25, doorZ: 7.25, inX: 2.45, inZ: 7.25, aisleZ: 5.1, x: 4.65, z: 5.73, look: new THREE.Vector3(2.15, 0, 4.05), sitAtPause: true, icon: 'fa-volume-high', labels: ['Duduk denger speaker di Pantry', 'Ngopi sambil denger lagu'] },
    { kind: 'kitchen', floor: 1, doorX: 1.25, doorZ: 7.25, inX: 2.45, inZ: 7.25, aisleZ: 6.8, x: 6.0, z: 6.8, look: new THREE.Vector3(2.15, 0, 4.05), icon: 'fa-music', labels: ['Vibe musik bareng tim', 'Jamming bareng di Pantry'] },
  ];
  const BREAK_SPOTS = [
    // Duduk makan & ngopi + ada yang bawa laptop di Kitchen & Dining (Lt. 1)
    { kind: 'kitchen', floor: 1, doorX: 1.25, doorZ: 7.25, inX: 2.45, inZ: 7.25, aisleZ: 5.1, x: 3.65, z: 5.73, look: new THREE.Vector3(4.15, 0, 6.55), sitAtPause: true, prop: 'mug', icon: 'fa-utensils', labels: ['Duduk makan siang di Pantry'] },
    { kind: 'kitchen', floor: 1, doorX: 1.25, doorZ: 7.25, inX: 2.45, inZ: 7.25, aisleZ: 5.1, x: 4.65, z: 5.73, look: new THREE.Vector3(4.15, 0, 6.55), sitAtPause: true, prop: null, icon: 'fa-utensils', labels: ['Duduk makan & ngobrol'] },
    { kind: 'kitchen', floor: 1, doorX: 1.25, doorZ: 7.25, inX: 2.45, inZ: 7.25, aisleZ: 7.8, x: 3.65, z: 7.37, look: new THREE.Vector3(4.15, 0, 6.55), sitAtPause: true, prop: 'laptop', icon: 'fa-laptop-code', labels: ['Makan sambil buka laptop'] },
    { kind: 'kitchen', floor: 1, doorX: 1.25, doorZ: 7.25, inX: 2.45, inZ: 7.25, aisleZ: 5.1, x: 7.85, z: 5.73, look: new THREE.Vector3(8.35, 0, 6.55), sitAtPause: true, prop: 'mug', icon: 'fa-mug-hot', labels: ['Duduk ngopi & ngobrol santai'] },
    { kind: 'kitchen', floor: 1, doorX: 1.25, doorZ: 7.25, inX: 2.45, inZ: 7.25, aisleZ: 5.1, x: 8.85, z: 5.73, look: new THREE.Vector3(8.35, 0, 6.55), sitAtPause: true, prop: null, icon: 'fa-utensils', labels: ['Makan siang bareng tim'] },
    { kind: 'kitchen', floor: 1, doorX: 1.25, doorZ: 7.25, inX: 2.45, inZ: 7.25, aisleZ: 7.8, x: 7.85, z: 7.37, look: new THREE.Vector3(8.35, 0, 6.55), sitAtPause: true, prop: 'phone', icon: 'fa-mobile-screen', labels: ['Duduk istirahat cek HP'] },
    // Duduk santai di Pergola, Sky Bar & Dining Rooftop (Lt. 3 sisi kanan)
    { kind: 'rooftop', floor: 3, corridorZ: 3.7, x: 4.3, z: 2.38, look: new THREE.Vector3(4.4, 0, 3.7), sitAtPause: true, prop: 'laptop', icon: 'fa-laptop-code', labels: ['Buka laptop santai di Sofa Rooftop'] },
    { kind: 'rooftop', floor: 3, corridorZ: 3.7, x: 6.12, z: 3.6, look: new THREE.Vector3(4.4, 0, 3.7), sitAtPause: true, prop: 'mug', icon: 'fa-mug-hot', labels: ['Duduk ngopi & ngobrol di Lounge'] },
    { kind: 'rooftop', floor: 3, corridorZ: 7.2, x: 3.8, z: 7.2, look: new THREE.Vector3(4.8, 0, 7.2), sitAtPause: true, prop: 'mug', icon: 'fa-utensils', labels: ['Duduk makan & ngopi di Rooftop'] },
    { kind: 'rooftop', floor: 3, corridorZ: 7.2, x: 5.8, z: 7.2, look: new THREE.Vector3(4.8, 0, 7.2), sitAtPause: true, prop: 'laptop', icon: 'fa-laptop-code', labels: ['Break sambil bawa laptop'] },
    { kind: 'rooftop', floor: 3, corridorZ: 3.7, x: 8.4, z: 3.65, look: new THREE.Vector3(9.4, 0, 2.8), sitAtPause: true, prop: 'mug', icon: 'fa-martini-glass-citrus', labels: ['Duduk di Sky Bar Rooftop'] },
    { kind: 'rooftop', floor: 3, corridorZ: 8.2, x: 9.1, z: 8.2, look: new THREE.Vector3(10.2, 0, 8.2), prop: 'cigarette', icon: 'fa-smoking', labels: ['Ngerokok santai di Rooftop'] },
    { kind: 'kitchen', floor: 1, doorX: 1.25, doorZ: 7.25, inX: 2.45, inZ: 7.25, aisleZ: 4.65, x: 8.45, z: 3.35, look: new THREE.Vector3(8.45, 0, 2.05), prop: 'mug', icon: 'fa-mug-hot', labels: ['Seduh kopi di Pantry'] },
    { kind: 'kitchen', floor: 1, doorX: 1.25, doorZ: 7.25, inX: 2.45, inZ: 7.25, aisleZ: 4.65, x: 9.05, z: 4.65, look: new THREE.Vector3(10.25, 0, 4.65), prop: null, icon: 'fa-bottle-water', labels: ['Beli minuman di Vending'] },
    { kind: 'rooftop', floor: 3, corridorZ: 8.2, x: 2.6, z: 8.2, look: new THREE.Vector3(2.6, 0, 10.2), prop: 'phone', icon: 'fa-cloud-sun', labels: ['Lihat pemandangan kota'] },
    // Aktivitas Wudhu & Sholat Dzuhur di Mushola Al-Ikhlas (Lt. 3)
    { kind: 'mushola', floor: 3, aisleZ: 7.45, x: -6.25, z: 3.15, look: new THREE.Vector3(-6.25, 0, 1.2), prop: null, icon: 'fa-mosque', labels: ['Jadi Imam Sholat Dzuhur', 'Sholat Dzuhur di Mushola'] },
    { kind: 'mushola', floor: 3, aisleZ: 7.45, x: -7.05, z: 4.75, look: new THREE.Vector3(-7.05, 0, 1.2), prop: null, icon: 'fa-mosque', labels: ['Sholat Dzuhur berjamaah'] },
    { kind: 'mushola', floor: 3, aisleZ: 7.45, x: -5.45, z: 4.75, look: new THREE.Vector3(-5.45, 0, 1.2), prop: null, icon: 'fa-mosque', labels: ['Sholat Dzuhur di Mushola'] },
    { kind: 'mushola', floor: 3, aisleZ: 7.45, x: -3.15, z: 3.65, look: new THREE.Vector3(-2.1, 0, 3.65), prop: null, icon: 'fa-mosque', labels: ['Wudhu sebelum Sholat Dzuhur'] },
  ];
  const PRAYER_SPOTS = [
    // Imam + 8 sajadah shaf makmum + tempat wudhu di Mushola Al-Ikhlas (Lt. 3)
    { kind: 'mushola', floor: 3, aisleZ: 7.45, x: -6.25, z: 3.15, look: new THREE.Vector3(-6.25, 0, 1.2), prop: null, icon: 'fa-mosque', labels: ['Jadi Imam Sholat Ashar berjamaah'] },
    { kind: 'mushola', floor: 3, aisleZ: 7.45, x: -7.05, z: 4.75, look: new THREE.Vector3(-7.05, 0, 1.2), prop: null, icon: 'fa-mosque', labels: ['Sholat Ashar berjamaah (Shaf 1)'] },
    { kind: 'mushola', floor: 3, aisleZ: 7.45, x: -5.45, z: 4.75, look: new THREE.Vector3(-5.45, 0, 1.2), prop: null, icon: 'fa-mosque', labels: ['Sholat Ashar berjamaah (Shaf 1)'] },
    { kind: 'mushola', floor: 3, aisleZ: 7.45, x: -8.65, z: 4.75, look: new THREE.Vector3(-8.65, 0, 1.2), prop: null, icon: 'fa-mosque', labels: ['Sholat Ashar berjamaah (Shaf 1)'] },
    { kind: 'mushola', floor: 3, aisleZ: 7.45, x: -3.85, z: 4.75, look: new THREE.Vector3(-3.85, 0, 1.2), prop: null, icon: 'fa-mosque', labels: ['Sholat Ashar berjamaah (Shaf 1)'] },
    { kind: 'mushola', floor: 3, aisleZ: 7.45, x: -7.05, z: 6.35, look: new THREE.Vector3(-7.05, 0, 1.2), prop: null, icon: 'fa-mosque', labels: ['Sholat Ashar berjamaah (Shaf 2)'] },
    { kind: 'mushola', floor: 3, aisleZ: 7.45, x: -5.45, z: 6.35, look: new THREE.Vector3(-5.45, 0, 1.2), prop: null, icon: 'fa-mosque', labels: ['Sholat Ashar berjamaah (Shaf 2)'] },
    { kind: 'mushola', floor: 3, aisleZ: 7.45, x: -8.65, z: 6.35, look: new THREE.Vector3(-8.65, 0, 1.2), prop: null, icon: 'fa-mosque', labels: ['Sholat Ashar berjamaah (Shaf 2)'] },
    { kind: 'mushola', floor: 3, aisleZ: 7.45, x: -3.85, z: 6.35, look: new THREE.Vector3(-3.85, 0, 1.2), prop: null, icon: 'fa-mosque', labels: ['Sholat Ashar berjamaah (Shaf 2)'] },
    { kind: 'mushola', floor: 3, aisleZ: 7.45, x: -3.15, z: 3.65, look: new THREE.Vector3(-2.1, 0, 3.65), prop: null, icon: 'fa-mosque', labels: ['Wudhu sebelum Sholat Ashar'] },
  ];
  const AFTERHOURS_SPOTS = [
    { kind: 'rooftop', floor: 3, corridorZ: 3.7, x: 4.3, z: 2.38, look: new THREE.Vector3(4.4, 0, 3.7), sitAtPause: true, prop: 'phone', icon: 'fa-house-chimney', labels: ['Bersiap pulang kantor', 'Cek jadwal besok sebelum pulang'] },
    { kind: 'rooftop', floor: 3, corridorZ: 3.7, x: 8.4, z: 3.65, look: new THREE.Vector3(9.4, 0, 2.8), sitAtPause: true, prop: 'mug', icon: 'fa-cloud-sun', labels: ['Santai sore habis jam kerja'] },
    { kind: 'corridor', floor: 1, x: 0.0, z: -2.2, look: new THREE.Vector3(0.0, 0, 3.0), prop: 'phone', icon: 'fa-person-walking-arrow-right', labels: ['Berberes tas mau pulang', 'Jam pulang · menuju lobby'] },
    { kind: 'kitchen', floor: 1, doorX: 1.25, doorZ: 7.25, inX: 2.45, inZ: 7.25, aisleZ: 4.65, x: 9.05, z: 4.65, look: new THREE.Vector3(10.25, 0, 4.65), prop: null, icon: 'fa-bottle-water', labels: ['Ambil minum sebelum pulang'] },
  ];
  // 7 kursi mengelilingi meja panjang Ruang Meeting (6.25, -5.0), lalu spot berdiri tambahan
  const MEETING_SPOTS = [
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, x: 4.95, z: -6.35, look: new THREE.Vector3(6.25, 0, -5.0), sitAtPause: true, prop: 'laptop', icon: 'fa-chalkboard-user', labels: ['Rapat All-Hands (Laptop)'] },
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, x: 4.95, z: -5.0, look: new THREE.Vector3(6.25, 0, -5.0), sitAtPause: true, prop: null, icon: 'fa-users', labels: ['Duduk Rapat All-Hands'] },
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, x: 4.95, z: -3.65, look: new THREE.Vector3(6.25, 0, -5.0), sitAtPause: true, prop: 'laptop', icon: 'fa-laptop-code', labels: ['Notulensi Rapat (Laptop)'] },
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, x: 6.25, z: -2.45, look: new THREE.Vector3(6.25, 0, -9.1), sitAtPause: true, prop: null, icon: 'fa-users', labels: ['Duduk Rapat All-Hands'] },
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, via: [[2.45, -2.0], [8.5, -2.0]], x: 7.55, z: -3.65, look: new THREE.Vector3(6.25, 0, -5.0), sitAtPause: true, prop: 'laptop', icon: 'fa-laptop-code', labels: ['Rapat All-Hands (Laptop)'] },
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, via: [[2.45, -2.0], [8.5, -2.0]], x: 7.55, z: -5.0, look: new THREE.Vector3(6.25, 0, -5.0), sitAtPause: true, prop: null, icon: 'fa-users', labels: ['Duduk Rapat All-Hands'] },
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, via: [[2.45, -2.0], [8.5, -2.0]], x: 7.55, z: -6.35, look: new THREE.Vector3(6.25, 0, -5.0), sitAtPause: true, prop: 'laptop', icon: 'fa-laptop-code', labels: ['Rapat All-Hands (Laptop)'] },
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, x: 3.1, z: -4.2, look: new THREE.Vector3(6.25, 0, -9.1), prop: null, icon: 'fa-users', labels: ['Rapat All-Hands'] },
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, x: 3.1, z: -5.8, look: new THREE.Vector3(6.25, 0, -9.1), prop: 'laptop', icon: 'fa-laptop-code', labels: ['Rapat All-Hands (Laptop)'] },
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, x: 3.1, z: -7.2, look: new THREE.Vector3(6.25, 0, -9.1), prop: null, icon: 'fa-users', labels: ['Rapat All-Hands'] },
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, via: [[2.45, -2.0], [9.6, -2.0]], x: 9.6, z: -3.6, look: new THREE.Vector3(6.25, 0, -9.1), prop: null, icon: 'fa-users', labels: ['Rapat All-Hands'] },
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, via: [[2.45, -2.0], [9.6, -2.0]], x: 9.6, z: -5.0, look: new THREE.Vector3(6.25, 0, -9.1), prop: 'laptop', icon: 'fa-laptop-code', labels: ['Rapat All-Hands (Laptop)'] },
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, via: [[2.45, -2.0], [9.6, -2.0]], x: 9.6, z: -6.4, look: new THREE.Vector3(6.25, 0, -9.1), prop: null, icon: 'fa-users', labels: ['Rapat All-Hands'] },
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, x: 5.5, z: -1.8, look: new THREE.Vector3(6.25, 0, -9.1), prop: null, icon: 'fa-users', labels: ['Rapat All-Hands'] },
    { kind: 'meeting', floor: 3, doorX: 1.25, doorZ: -3.25, inX: 2.45, inZ: -3.25, x: 7.0, z: -1.8, look: new THREE.Vector3(6.25, 0, -9.1), prop: null, icon: 'fa-users', labels: ['Rapat All-Hands'] },
  ];
  const BREAK_CHATS = [
    ['Makan bareng yuk!', 'Boleh nih, laper banget'],
    ['Habis makan lanjut Sholat Dzuhur yuk', 'Siap, bareng ke mushola ya'],
    ['Gimana progress task tadi?', 'Aman, tinggal testing dikit'],
    ['Sambil cek PR di laptop bentar ya', 'Santai, sekalian ngopi nih'],
    ['Enak ya angin di Rooftop', 'Iya bikin fresh lagi nih'],
    ['Habis ini lanjut ambil kopi', 'Nitip satu dong bro'],
  ];
  const CHAT_LINES = [
    { askIcon: 'fa-code-branch', ask: 'Sync API & spec', replyIcon: 'fa-thumbs-up', reply: 'Siap, aman!' },
    { askIcon: 'fa-palette', ask: 'Review UI mockup', replyIcon: 'fa-circle-check', reply: 'OTW dirapikan' },
    { askIcon: 'fa-list-check', ask: 'Cek sprint backlog', replyIcon: 'fa-check-double', reply: 'Lanjut eksekusi' },
    { askIcon: 'fa-vial-circle-check', ask: 'Bahas edge case', replyIcon: 'fa-lightbulb', reply: 'Dicek bareng yuk' },
    { askIcon: 'fa-bolt', ask: 'Diskusi arsitektur', replyIcon: 'fa-rocket', reply: 'Mantap, setuju!' },
  ];
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function exitRoomPoints(ch) {
    const r = rooms.get(ch.roomId);
    const aisleX = r.cx + (r.col === 0 ? 1.85 : -1.85);
    const backZ = r.cz - 0.55;
    const vestX = r.cx + (r.col === 0 ? 3.8 : -3.8);
    const doorX = r.cx + (r.col === 0 ? 5.2 : -5.2);
    const doorZ = r.cz + 2.0;
    const pts = [];
    if (ch.home.z < r.cz - 1.2) {
      pts.push({ x: aisleX, z: ch.home.z, floor: ch.homeFloor }, { x: aisleX, z: backZ, floor: ch.homeFloor });
    } else {
      pts.push({ x: ch.home.x, z: backZ, floor: ch.homeFloor });
    }
    pts.push(
      { x: vestX, z: backZ, floor: ch.homeFloor },
      { x: vestX, z: doorZ, floor: ch.homeFloor },
      { x: doorX, z: doorZ, floor: ch.homeFloor },
      { x: 0, z: doorZ, floor: ch.homeFloor },
    );
    return pts;
  }

  function buildVisitPoints(visitor, host, includeExit = true) {
    const sameRoom = visitor.roomId === host.roomId;
    const tr = rooms.get(host.roomId);
    const tBackZ = tr.cz - 0.55;
    const standTop = host.home.z < tr.cz - 1.2;
    const standPos = standTop
      ? { x: tr.cx + (tr.col === 0 ? 1.55 : -1.55), z: host.home.z + 0.15, floor: host.homeFloor }
      : { x: host.home.x + (host.home.x > tr.cx ? -0.95 : 0.95), z: tBackZ, floor: host.homeFloor };

    if (sameRoom && includeExit) {
      const aisleX = tr.cx + (tr.col === 0 ? 1.85 : -1.85);
      const pts = visitor.home.z < tr.cz - 1.2
        ? [{ x: aisleX, z: visitor.home.z, floor: tr.floor }, { x: aisleX, z: tBackZ, floor: tr.floor }]
        : [{ x: visitor.home.x, z: tBackZ, floor: tr.floor }];
      if (standTop) pts.push({ x: aisleX, z: tBackZ, floor: tr.floor });
      pts.push(standPos);
      return pts;
    }

    const pts = includeExit ? exitRoomPoints(visitor) : [];
    const startFloor = includeExit ? visitor.homeFloor : visitor.floor;
    if (startFloor !== host.homeFloor) {
      pts.push({ x: 0, z: -7.0, floor: startFloor }, { x: 0, z: -7.0, floor: host.homeFloor });
    }
    const tDoorX = tr.cx + (tr.col === 0 ? 5.2 : -5.2);
    const tVestX = tr.cx + (tr.col === 0 ? 3.8 : -3.8);
    const tDoorZ = tr.cz + 2.0;
    pts.push(
      { x: 0, z: tDoorZ, floor: host.homeFloor },
      { x: tDoorX, z: tDoorZ, floor: host.homeFloor },
      { x: tVestX, z: tDoorZ, floor: host.homeFloor },
      { x: tVestX, z: tBackZ, floor: host.homeFloor },
    );
    if (standTop) pts.push({ x: tr.cx + (tr.col === 0 ? 1.85 : -1.85), z: tBackZ, floor: host.homeFloor });
    pts.push(standPos);
    return pts;
  }

  function visitChar(visitor, host) {
    const line = pick(CHAT_LINES);
    const sameRoom = visitor.roomId === host.roomId;
    const pts = buildVisitPoints(visitor, host, true);

    const propRoll = Math.random();
    const visitProp = propRoll < 0.5 ? 'laptop' : propRoll < 0.72 ? 'mug' : null;
    visitor.goToPoints(pts, {
      activityText: visitProp === 'laptop' ? `${line.ask} (bawa laptop)` : line.ask,
      activityIcon: visitProp === 'laptop' ? 'fa-laptop-code' : (sameRoom ? line.askIcon : 'fa-handshake'),
      replyText: line.reply,
      replyIcon: line.replyIcon,
      partner: host,
      prop: visitProp,
      pauseDuration: 5.5,
    });
  }

  function visitHangout(ch, dest, labelOverride = '', pauseDuration = 6.0, holdInPlace = false) {
    if (isSpotTaken(dest.floor, dest.x, dest.z, ch)) return false;
    const pts = exitRoomPoints(ch);
    if (ch.homeFloor !== dest.floor) {
      pts.push({ x: 0, z: -7.0, floor: ch.homeFloor }, { x: 0, z: -7.0, floor: dest.floor });
    }
    if (dest.kind === 'kitchen') {
      pts.push(
        { x: 0, z: dest.doorZ, floor: 1 },
        { x: dest.doorX, z: dest.doorZ, floor: 1 },
        { x: dest.inX, z: dest.inZ, floor: 1 },
        { x: dest.inX, z: dest.aisleZ, floor: 1 },
        { x: dest.x, z: dest.aisleZ, floor: 1 },
        { x: dest.x, z: dest.z, floor: 1 },
      );
    } else if (dest.kind === 'meeting') {
      pts.push(
        { x: 0, z: dest.doorZ, floor: 3 },
        { x: dest.doorX, z: dest.doorZ, floor: 3 },
        { x: dest.inX, z: dest.inZ, floor: 3 },
      );
      if (dest.via) {
        for (const [vx, vz] of dest.via) pts.push({ x: vx, z: vz, floor: 3 });
      } else {
        pts.push({ x: dest.x, z: dest.inZ, floor: 3 });
      }
      pts.push({ x: dest.x, z: dest.z, floor: 3 });
    } else if (dest.kind === 'mushola') {
      pts.push(
        { x: 0, z: 7.25, floor: 3 },
        { x: -1.25, z: 7.25, floor: 3 },
        { x: -2.45, z: 7.25, floor: 3 },
        { x: dest.x, z: dest.aisleZ || 7.45, floor: 3 },
        { x: dest.x, z: dest.z, floor: 3 },
      );
    } else if (dest.kind === 'corridor') {
      pts.push({ x: 0, z: dest.z, floor: dest.floor }, { x: dest.x, z: dest.z, floor: dest.floor });
    } else {
      pts.push({ x: 0, z: dest.corridorZ, floor: 3 }, { x: dest.x, z: dest.z, floor: 3 });
    }
    ch.goToPoints(pts, {
      activityText: labelOverride || pick(dest.labels),
      activityIcon: dest.icon,
      lookAtPos: dest.look,
      prop: dest.prop || null,
      sitAtPause: Boolean(dest.sitAtPause),
      pauseDuration,
      holdInPlace,
    });
  }

  function isSpotTaken(floor, x, z, ignoreChar = null) {
    if (office?.bossOccupied && office.bossOccupied.floor === floor && Math.hypot(office.bossOccupied.x - x, office.bossOccupied.z - z) < 0.55) {
      return true;
    }
    for (const c of chars) {
      if (c === ignoreChar) continue;
      if (c.routine !== 'seated' && c.floor === floor && Math.hypot(c.root.position.x - x, c.root.position.z - z) < 0.55) {
        return true;
      }
      const last = c.path?.length ? c.path[c.path.length - 1] : null;
      if (last && (last.floor ?? c.floor) === floor && Math.hypot(last.x - x, last.z - z) < 0.55) {
        return true;
      }
    }
    return false;
  }

  function shiftWithinZone(ch, dest) {
    if (isSpotTaken(dest.floor, dest.x, dest.z, ch)) return false;
    const pts = [];
    if (dest.kind === 'kitchen') {
      pts.push(
        { x: ch.root.position.x, z: dest.aisleZ, floor: 1 },
        { x: dest.x, z: dest.aisleZ, floor: 1 },
        { x: dest.x, z: dest.z, floor: 1 },
      );
    } else {
      pts.push(
        { x: ch.root.position.x, z: dest.corridorZ || ch.root.position.z, floor: 3 },
        { x: dest.x, z: dest.z, floor: 3 },
      );
    }
    ch.shiftToPoints(pts, {
      activityText: pick(dest.labels),
      activityIcon: dest.icon,
      lookAtPos: dest.look,
      prop: dest.prop !== undefined ? dest.prop : null,
      sitAtPause: Boolean(dest.sitAtPause),
      pauseDuration: 8 + Math.random() * 8,
      holdInPlace: false,
    });
  }

  let musicPlaying = false;
  let musicTitle = '';
  let officeMode = 'normal'; // normal | break | meeting | focus
  let modeCursor = 0;
  let socialT = 1.6;
  let breakConvoT = 3.5;

  function triggerMusicGathering() {
    if (officeMode !== 'normal') return;
    const free = chars.filter(
      (c) => c.routine === 'seated' && c.status === 'idle' && !c.selected && !c.listenTarget && !c.action && !chars.some((o) => o.partner === c),
    );
    const activeMovers = chars.filter((c) => c.routine !== 'seated').length;
    const slots = Math.max(0, Math.min(4, 7 - activeMovers, free.length));
    for (let i = 0; i < slots; i += 1) {
      const ch = free[Math.floor(Math.random() * free.length)];
      if (!ch || ch.routine !== 'seated') continue;
      const spot = MUSIC_SPOTS[(i + Math.floor(Math.random() * MUSIC_SPOTS.length)) % MUSIC_SPOTS.length];
      visitHangout(ch, spot, musicTitle ? `Dengerin bareng · ${musicTitle}` : 'Dengerin musik bareng', 9.0);
    }
  }

  function socialUpdate(dt) {
    socialT -= dt;
    if (officeMode === 'break') {
      // Selama istirahat, karyawan yang sudah di Kitchen/Rooftop bisa pindah spot atau saling ngobrol
      breakConvoT -= dt;
      if (breakConvoT <= 0) {
        breakConvoT = 3.2 + Math.random() * 2.5;
        const pausedBreak = chars.filter(
          (c) => c.routine === 'pause' && c.status === 'idle' && !c.selected && c.activityIcon !== 'fa-mosque' && (c.floor === 1 || (c.floor === 3 && c.root.position.z > 0.8 && c.root.position.x > 0.5)),
        );
        if (pausedBreak.length >= 2 && Math.random() < 0.6) {
          const a = pick(pausedBreak);
          const sameZone = pausedBreak.filter((o) => o !== a && o.floor === a.floor && Math.hypot(o.root.position.x - a.root.position.x, o.root.position.z - a.root.position.z) < 5.5);
          if (sameZone.length) {
            const b = pick(sameZone);
            const [lineA, lineB] = pick(BREAK_CHATS);
            a.lookAtPos = b.root.position.clone();
            b.lookAtPos = a.root.position.clone();
            a.activityIcon = 'fa-comments';
            b.activityIcon = 'fa-comments';
            a.activityText = lineA;
            b.activityText = lineB;
          }
        } else if (pausedBreak.length) {
          const mover = pick(pausedBreak);
          const curZone = mover.floor === 1 ? 'kitchen' : 'rooftop';
          const sameZoneSpots = BREAK_SPOTS.filter((s) => s.kind === curZone);
          if (sameZoneSpots.length && mover.routineT < 6.5) {
            shiftWithinZone(mover, pick(sameZoneSpots));
          }
        }
      }
    }

    if (socialT > 0) return;

    if (officeMode === 'focus') {
      socialT = 1.5;
      return;
    }

    if (officeMode === 'break') {
      socialT = 0.65;
      const activeMovers = chars.filter((c) => c.routine !== 'seated').length;
      if (activeMovers >= 10) return;
      const free = chars.filter(
        (c) => c.routine === 'seated' && c.status === 'idle' && !c.selected && !c.listenTarget && !chars.some((o) => o.partner === c),
      );
      if (!free.length) return;
      const slotsLeft = Math.max(0, 10 - activeMovers);
      const batch = Math.min(3, slotsLeft, free.length);
      for (let i = 0; i < batch; i += 1) {
        const spot = BREAK_SPOTS[modeCursor % BREAK_SPOTS.length];
        modeCursor += 1;
        visitHangout(free[i], spot, '', 10 + Math.random() * 10, false);
      }
      return;
    }

    if (officeMode === 'prayer') {
      socialT = 0.7;
      const activeMovers = chars.filter((c) => c.routine !== 'seated').length;
      if (activeMovers >= 9) return;
      const free = chars.filter(
        (c) => c.routine === 'seated' && c.status === 'idle' && !c.selected && !c.listenTarget && !chars.some((o) => o.partner === c),
      );
      if (!free.length) return;
      const slotsLeft = Math.max(0, 9 - activeMovers);
      const batch = Math.min(3, slotsLeft, free.length);
      for (let i = 0; i < batch; i += 1) {
        const spot = PRAYER_SPOTS[modeCursor % PRAYER_SPOTS.length];
        modeCursor += 1;
        visitHangout(free[i], spot, '', 12 + Math.random() * 8, false);
      }
      return;
    }

    if (officeMode === 'afterhours') {
      socialT = 1.8;
      for (const c of chars) {
        if (c.routine === 'seated' && c.status === 'idle' && !c.listenTarget && !c.activityText) {
          c.activityIcon = 'fa-house-chimney';
          c.activityText = 'Jam pulang (siap lembur bila diperintah)';
        }
      }
      const activeMovers = chars.filter((c) => c.routine !== 'seated').length;
      if (activeMovers >= 5) return;
      const free = chars.filter(
        (c) => c.routine === 'seated' && c.status === 'idle' && !c.selected && !c.listenTarget && !chars.some((o) => o.partner === c),
      );
      if (!free.length) return;
      const spot = AFTERHOURS_SPOTS[modeCursor % AFTERHOURS_SPOTS.length];
      modeCursor += 1;
      visitHangout(pick(free), spot, '', 10 + Math.random() * 8, false);
      return;
    }

    if (officeMode === 'meeting') {
      socialT = 0.45;
      // Rapat hanya diikuti kepala divisi (leader), dan tidak boleh duduk di kursi yang sudah terisi
      const free = chars.filter(
        (c) => c.agent.leader && c.routine === 'seated' && c.status === 'idle' && !c.selected && !c.listenTarget && !chars.some((o) => o.partner === c),
      );
      if (!free.length) return;
      const batch = Math.min(3, free.length);
      for (let i = 0; i < batch; i += 1) {
        const spot = MEETING_SPOTS.find((s) => !isSpotTaken(s.floor, s.x, s.z, free[i]));
        if (!spot) break;
        visitHangout(free[i], spot, '', 25, true);
      }
      return;
    }

    socialT = musicPlaying ? (1.4 + Math.random() * 1.1) : (2.4 + Math.random() * 1.4);

    const activeMovers = chars.filter((c) => c.routine !== 'seated').length;
    if (activeMovers >= (musicPlaying ? 8 : 5)) return;

    const free = chars.filter(
      (c) => c.routine === 'seated' && c.status === 'idle' && !c.selected && !c.listenTarget && !c.action && !chars.some((o) => o.partner === c),
    );
    if (!free.length) return;

    const actor = pick(free);
    const sameRoomHosts = free.filter((c) => c !== actor && c.roomId === actor.roomId);
    const crossRoomHosts = free.filter((c) => c !== actor && c.roomId !== actor.roomId);
    const roll = Math.random();

    if (musicPlaying && roll < 0.52) {
      const spot = pick(MUSIC_SPOTS);
      visitHangout(actor, spot, musicTitle ? `Dengerin bareng · ${musicTitle}` : 'Vibe musik bareng tim', 8.5);
    } else if (roll < 0.32 && sameRoomHosts.length) {
      visitChar(actor, pick(sameRoomHosts));
    } else if (roll < 0.52 && crossRoomHosts.length) {
      visitChar(actor, pick(crossRoomHosts));
    } else {
      visitHangout(actor, pick(HANGOUTS));
    }
  }

  let lastNorth = null;
  let lastWest = null;
  let forceLowWalls = false;
  function syncWalls(yaw = Math.PI / 4) {
    const northIsBack = Math.cos(yaw) >= 0;
    const westIsBack = Math.sin(yaw) >= 0;
    if (!forceLowWalls && northIsBack === lastNorth && westIsBack === lastWest) return;
    lastNorth = northIsBack;
    lastWest = westIsBack;
    for (const s of shells) {
      s.northHigh.visible = !forceLowWalls && northIsBack;
      s.northLow.visible = forceLowWalls || !northIsBack;
      s.southHigh.visible = !forceLowWalls && !northIsBack;
      s.southLow.visible = forceLowWalls || northIsBack;
      s.westHigh.visible = !forceLowWalls && westIsBack;
      s.westLow.visible = forceLowWalls || !westIsBack;
      s.eastHigh.visible = !forceLowWalls && !westIsBack;
      s.eastLow.visible = forceLowWalls || westIsBack;
    }
  }
  syncWalls(Math.PI / 4);

  const bounds = {
    minX: -(0.5 * PITCH_X + ROOM_W / 2),
    maxX: 0.5 * PITCH_X + ROOM_W / 2,
    minZ: -(0.5 * PITCH_Z + ROOM_D / 2),
    maxZ: 0.5 * PITCH_Z + ROOM_D / 2,
  };

  const byId = new Map(chars.map((c) => [c.agent.id, c]));
  const pickables = chars.map((c) => c.hit);

  let meetingClock = '09:00';
  let meetingAgenda = 'Operasional Tim & Pengembangan Fitur Aktif';
  let screenT = 0;
  let townhallTimers = [];

  function clearTownhall() {
    townhallTimers.forEach((tid) => clearTimeout(tid));
    townhallTimers = [];
  }

  function refreshMeetingScreen() {
    if (!meetingScreen?.userData?.updateScreen) return;
    const modeLabels = {
      normal: 'JAM KERJA',
      break: 'ISTIRAHAT & SHOLAT DZUHUR',
      prayer: 'WAKTU SHOLAT ASHAR',
      meeting: 'RAPAT ALL-HANDS',
      focus: 'FOKUS MEJA',
      afterhours: 'JAM PULANG (15:45)',
    };
    const workingCount = chars.filter((c) => c.status === 'working').length;
    const outCount = chars.filter((c) => c.routine !== 'seated').length;
    const doneCount = chars.filter((c) => c.status === 'done').length;
    const progress = Math.min(1, 0.25 + (workingCount + doneCount) / Math.max(1, chars.length));
    const divisions = DIVISIONS.map((d) => {
      const members = chars.filter((c) => c.agent.division === d.id);
      const w = members.filter((c) => c.status === 'working').length;
      const out = members.filter((c) => c.routine !== 'seated').length;
      return {
        name: d.name.replace(' Engineering', ''),
        color: d.color,
        working: w > 0,
        statusText: w > 0 ? `${w} sedang mengetik` : out > 0 ? `${out} rapat / di luar` : 'Siaga di meja',
      };
    });
    meetingScreen.userData.updateScreen({
      clock: meetingClock,
      modeLabel: modeLabels[officeMode] || 'JAM KERJA',
      agenda: meetingAgenda,
      workingCount,
      outCount,
      doneCount,
      progress,
      divisions,
    });
  }
  refreshMeetingScreen();

  const office = {
    chars,
    byId,
    rooms,
    pickables,
    obstacles,
    bossSpots,
    bossOccupied: null,
    isSpotTaken,
    bounds,
    floorGroups,
    activeFloor: null,
    mode: 'normal',
    floorY,
    isFloorVisible(f) {
      return office.activeFloor === null || f <= office.activeFloor;
    },
    setFloor(f) {
      office.activeFloor = f;
      for (const [num, fg] of floorGroups) {
        fg.visible = f === null || num <= f;
      }
    },
    setLowWalls(on) {
      forceLowWalls = Boolean(on);
      lastNorth = null;
      lastWest = null;
      syncWalls();
    },
    updateScreen(patch = {}) {
      if (patch.clock) meetingClock = patch.clock;
      if (patch.agenda) meetingAgenda = patch.agenda;
      refreshMeetingScreen();
    },
    setMode(mode = 'normal', { resetChars = true } = {}) {
      clearTownhall();
      officeMode = mode;
      office.mode = mode;
      modeCursor = 0;
      socialT = 0.25;
      if (resetChars) {
        for (const c of chars) {
          c.holdInPlace = false;
          if (c.routine === 'seated' && c.status === 'idle') {
            c.activityText = '';
            c.activityIcon = '';
          }
          if (!c.selected && c.status !== 'working' && c.routine !== 'seated') {
            c.returnHome();
          }
        }
      }
      refreshMeetingScreen();
    },
    notifyWorking(agentId, working) {
      const c = byId.get(agentId);
      if (!c) return;
      const offHours = officeMode === 'break' || officeMode === 'prayer' || officeMode === 'afterhours';
      if (working) {
        if (c.routine !== 'seated' && !c.delegatingWalk) {
          c.prop = 'laptop';
          c.activityIcon = 'fa-laptop-code';
          c.activityText = officeMode === 'afterhours'
            ? 'Lembur mengerjakan tugas PM'
            : offHours ? 'Mengerjakan tugas di jam rehat' : 'Mengerjakan tugas';
          if (c.routine === 'out' || c.routine === 'back') {
            c.path = [];
            c.walk = 0;
            c.routine = 'pause';
            c.routineT = Math.max(c.routineT, 12);
          }
        }
      } else if (offHours && c.routine === 'seated' && !c.selected) {
        c.routineT = 1.5;
      } else if (!offHours && c.routine === 'seated' && c.status === 'idle') {
        c.activityText = '';
        c.activityIcon = '';
      }
      refreshMeetingScreen();
    },
    triggerDelegationWalk(fromId, toId, brief = '') {
      const visitor = byId.get(fromId);
      const host = byId.get(toId);
      if (!visitor || !host || visitor === host || visitor.selected) return false;
      const label = `Serah-terima: ${String(brief || 'Tugas tim').replace(/\s+/g, ' ').trim().slice(0, 28)}`;
      const opts = {
        activityText: label,
        activityIcon: 'fa-handshake',
        replyText: 'Siap, langsung dikerjakan!',
        replyIcon: 'fa-laptop-code',
        partner: host,
        prop: 'laptop',
        pauseDuration: 5.5,
        delegatingWalk: true,
      };
      if (visitor.routine === 'seated') {
        const pts = buildVisitPoints(visitor, host, true);
        return visitor.goToPoints(pts, opts);
      }
      if (visitor.routine === 'pause') {
        visitor.delegatingWalk = true;
        const pts = buildVisitPoints(visitor, host, false);
        return visitor.shiftToPoints(pts, opts);
      }
      return false;
    },
    exportState() {
      const charMap = {};
      for (const c of chars) {
        charMap[c.agent.id] = {
          x: Number(c.root.position.x.toFixed(2)),
          z: Number(c.root.position.z.toFixed(2)),
          floor: c.floor,
          routine: c.routine,
          sit: Number(c.sit.toFixed(2)),
          sitTarget: c.sitTarget,
          heading: Number(c.heading.toFixed(2)),
          activityText: c.activityText || '',
          activityIcon: c.activityIcon || '',
          prop: c.prop || null,
          sitAtPause: Boolean(c.sitAtPause),
          holdInPlace: Boolean(c.holdInPlace),
          routineT: Number((c.routineT || 8).toFixed(1)),
          visitedOut: Array.isArray(c.visitedOut)
            ? c.visitedOut.map((p) => ({ x: Number(p.x.toFixed(2)), z: Number(p.z.toFixed(2)), floor: p.floor ?? c.floor }))
            : [],
          path: Array.isArray(c.path)
            ? c.path.map((p) => ({ x: Number(p.x.toFixed(2)), z: Number(p.z.toFixed(2)), floor: p.floor ?? c.floor }))
            : [],
        };
      }
      return {
        mode: officeMode,
        agenda: meetingAgenda,
        chars: charMap,
      };
    },
    restoreState(saved) {
      if (!saved || typeof saved !== 'object') return;
      if (typeof saved.mode === 'string') {
        officeMode = saved.mode;
        office.mode = saved.mode;
      }
      if (typeof saved.agenda === 'string' && saved.agenda.trim()) {
        meetingAgenda = saved.agenda;
      }
      if (saved.chars && typeof saved.chars === 'object') {
        for (const c of chars) {
          const sc = saved.chars[c.agent.id];
          if (!sc || typeof sc !== 'object') continue;
          const targetFloor = Number.isFinite(sc.floor) ? sc.floor : c.homeFloor;
          if (targetFloor !== c.floor) c.onChangeFloor?.(c, targetFloor);
          if (Number.isFinite(sc.x) && Number.isFinite(sc.z)) {
            c.root.position.set(sc.x, c.home.y, sc.z);
          }
          if (typeof sc.routine === 'string') c.routine = sc.routine;
          if (Number.isFinite(sc.sit)) c.sit = sc.sit;
          if (Number.isFinite(sc.sitTarget)) c.sitTarget = sc.sitTarget;
          if (Number.isFinite(sc.heading)) c.heading = sc.heading;
          if (typeof sc.activityText === 'string') c.activityText = sc.activityText;
          if (typeof sc.activityIcon === 'string') c.activityIcon = sc.activityIcon;
          c.prop = sc.prop || null;
          c.sitAtPause = Boolean(sc.sitAtPause);
          c.holdInPlace = Boolean(sc.holdInPlace);
          if (Number.isFinite(sc.routineT)) c.routineT = sc.routineT;
          if (Array.isArray(sc.visitedOut)) {
            c.visitedOut = sc.visitedOut
              .filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.z))
              .map((p) => ({ x: p.x, z: p.z, floor: p.floor ?? targetFloor }));
          }
          if (Array.isArray(sc.path)) {
            c.path = sc.path
              .filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.z))
              .map((p) => ({ x: p.x, z: p.z, floor: p.floor ?? targetFloor }));
          }
        }
      }
      refreshMeetingScreen();
    },
    describeLocation(agentId) {
      const c = byId.get(agentId);
      if (!c) return { floor: 1, place: 'Meja', label: 'Meja · Lt. 1', activity: 'Di meja', icon: 'fa-chair', status: 'idle', routine: 'seated' };
      const f = c.floor || c.homeFloor || 1;
      const x = c.root.position.x;
      const z = c.root.position.z;
      const divShort = divisionById(c.agent.division)?.short || '';
      let place = `Meja ${divShort}`;
      let icon = 'fa-laptop-code';

      if (c.routine === 'seated' || c.routine === 'sitting') {
        place = `Meja ${divShort}`;
        icon = 'fa-laptop-code';
      } else if (f === 3 && x < -0.5 && z > 0.5) {
        place = 'Mushola';
        icon = 'fa-mosque';
      } else if (f === 3 && z > 0.8) {
        place = 'Rooftop';
        icon = c.prop === 'cigarette' ? 'fa-smoking' : c.prop === 'mug' ? 'fa-mug-hot' : 'fa-cloud-sun';
      } else if (f === 3 && x > 0.5 && z < -0.5) {
        place = 'R. Meeting';
        icon = 'fa-chalkboard-user';
      } else if (f === 1 && x > 0.5 && z > 0.5) {
        place = 'Kitchen';
        icon = 'fa-utensils';
      } else {
        let matchedDiv = null;
        for (const [divId, r] of rooms) {
          if (r.floor === f && Math.abs(x - r.center.x) <= ROOM_W / 2 + 0.6 && Math.abs(z - r.center.z) <= ROOM_D / 2 + 0.6) {
            matchedDiv = divId;
            break;
          }
        }
        if (matchedDiv) {
          place = `R. ${divisionById(matchedDiv)?.short || matchedDiv}`;
          icon = 'fa-building-user';
        } else {
          place = c.routine === 'out' || c.routine === 'back' ? 'Jalan / Koridor' : 'Koridor';
          icon = 'fa-person-walking';
        }
      }

      const activity = c.activityText || (c.status === 'working' ? 'Mengerjakan tugas' : 'Aktif di meja');
      return {
        floor: f,
        place,
        label: `${place} · Lt. ${f}`,
        activity,
        icon,
        status: c.status,
        routine: c.routine,
      };
    },
    startTownhall(agendaText, onFinish) {
      const topic = String(agendaText || '').trim() || 'Sync All-Hands Tim IT';
      office.setMode('meeting');
      meetingAgenda = topic;
      refreshMeetingScreen();

      const say = (divId, icon, text) => {
        const lead = chars.find((c) => c.agent.division === divId && c.agent.leader) || chars.find((c) => c.agent.division === divId);
        if (!lead) return;
        lead.activityIcon = icon;
        lead.activityText = text;
      };
      const t1 = setTimeout(() => {
        say('pm', 'fa-bullhorn', `Briefing: ${topic.slice(0, 22)}`);
      }, 3500);
      const t2 = setTimeout(() => {
        say('backend', 'fa-server', 'Siapkan API & database');
        say('frontend', 'fa-layer-group', 'UI & state siap integrasi');
      }, 7000);
      const t3 = setTimeout(() => {
        say('uiux', 'fa-palette', 'Desain & UX disesuaikan');
        say('data', 'fa-robot', 'Model AI & prompt siap');
      }, 10500);
      const t4 = setTimeout(() => {
        say('qa', 'fa-vial-circle-check', 'Cek test case & edge case');
        say('devops', 'fa-gears', 'CI/CD & server aman');
      }, 14000);
      const t5 = setTimeout(() => {
        clearTownhall();
        meetingAgenda = `Eksekusi: ${topic}`;
        office.setMode('normal');
        refreshMeetingScreen();
        onFinish?.();
      }, 18500);
      townhallTimers.push(t1, t2, t3, t4, t5);
    },
    setMusic(playing, title = '') {
      const wasPlaying = musicPlaying;
      musicPlaying = Boolean(playing);
      musicTitle = title || '';
      for (const c of chars) {
        c.listeningMusic = musicPlaying;
        c.musicTitle = musicTitle;
      }
      if (musicPlaying && !wasPlaying) triggerMusicGathering();
    },
    update(dt, t, yaw = Math.PI / 4) {
      syncWalls(yaw);
      socialUpdate(dt);
      screenT += dt;
      if (screenT >= 0.8) {
        screenT = 0;
        refreshMeetingScreen();
      }
      const beat = musicPlaying ? Math.abs(Math.sin(t * 7.2)) : 0;
      for (const sp of speakers) {
        const pulse = 1 + beat * 0.04;
        sp.scale.set(pulse, 1 + beat * 0.025, pulse);
        if (sp.userData.woofers) {
          for (const w of sp.userData.woofers) {
            const ws = 1 + beat * 0.22;
            w.scale.set(ws, ws, 1 + beat * 0.45);
          }
        }
      }
      for (const c of chars) c.update(dt, t, yaw);
    },
  };

  return office;
}

export { AGENTS, mat };
