// GBL27 — set 3D untuk cutscene: kantor klub, lapangan latihan, luar stadion (Barracuda + suporter). by OSCAR
import * as THREE from 'three';
import { canvasTex } from './stage.js';
import { Player3D, fanGeometry, playerAssetReady } from './match/player3d.js';
import { SKIN_TONES } from './names.js';

const M = (c, r = 0.7, m = 0, e) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e || 0x000000 });
function addBox(parent, w, h, d, mat, x, y, z, ry = 0) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); o.rotation.y = ry;
  o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
}

// ===== lambang klub (kanvas) =====
export function crestTex(team, size = 512) {
  return canvasTex(size, size, (g, W) => {
    const c = W / 2;
    g.clearRect(0, 0, W, W);
    g.beginPath(); g.moveTo(c, W * 0.04); g.lineTo(W * 0.9, W * 0.18); g.lineTo(W * 0.86, W * 0.62); g.quadraticCurveTo(W * 0.8, W * 0.86, c, W * 0.97); g.quadraticCurveTo(W * 0.2, W * 0.86, W * 0.14, W * 0.62); g.lineTo(W * 0.1, W * 0.18); g.closePath();
    g.fillStyle = team.c1; g.fill(); g.lineWidth = W * 0.035; g.strokeStyle = team.c2; g.stroke();
    g.fillStyle = team.c2; g.fillRect(W * 0.12, W * 0.42, W * 0.76, W * 0.16);
    g.fillStyle = team.c1; g.font = `900 ${W * 0.12}px Arial Black, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(team.short || team.name || '').slice(0, 4).toUpperCase(), c, W * 0.505);
    g.fillStyle = team.c2; g.font = `bold ${W * 0.09}px Arial`; g.fillText('★', c, W * 0.3); g.fillText('FC', c, W * 0.74);
  });
}

// ===== orang =====
let pid = 0;
export function person(scene, look, kit, opts = {}) {
  if (!playerAssetReady()) return null;
  const p = { name: opts.name || '', num: opts.num ?? '', height: opts.height || 178, id: 'cs' + (pid++), pool: opts.pool || 'EUR', look };
  const h = new Player3D(p, kit, { talk: true });
  h.root.traverse((o) => { o.__player = true; });
  h.setShadow(true);
  h.root.position.set(opts.x || 0, 0, opts.z || 0);
  h.facing = opts.f || 0; h.root.rotation.y = h.facing;
  scene.add(h.root);
  return h;
}
export const SUIT = (tie = '#8a1020') => ({ c1: '#1d2230', c2: tie, pat: 'p', sleeve: '#1d2230', shorts: '#1d2230', socks: '#111111', style: 'suit', pants: '#1a1e29', boots: '#141414' });
export const TRACK = (team) => ({ c1: team.c1 === '#ffffff' ? '#1a1a2e' : team.c1, c2: team.c2, pat: 'p', sleeve: team.c1 === '#ffffff' ? '#1a1a2e' : team.c1, shorts: '#15171c', socks: '#15171c', style: 'track', pants: '#15171c', boots: '#f0f0f0' });
export const BIB = (c) => ({ c1: c, c2: c, pat: 'p', sleeve: '#16181d', shorts: '#16181d', socks: '#16181d', style: 'bib' });
export function randLook(r = Math.random) {
  return { skin: Math.floor(r() * 6), hair: [0, 1, 2, 5, 1, 4, 8][Math.floor(r() * 7)], hairColor: Math.floor(r() * 4), beard: Math.floor(r() * 3), face: Math.floor(r() * 4) };
}

// ===== KANTOR KLUB =====
export function buildOffice(scene, team) {
  scene.background = new THREE.Color(0x1b1d21);
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x2a2420, 0.85));
  const sun = new THREE.DirectionalLight(0xfff0dd, 2.4); sun.position.set(-4, 5, 3); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -3 }); scene.add(sun);
  const lamp = new THREE.PointLight(0xffd9a0, 6, 6); lamp.position.set(1.8, 1.6, -1.2); scene.add(lamp);
  const wood = M(0x6b4a33, 0.55), wall = M(0xd8d2c8, 0.9), dark = M(0x2a2622, 0.6), leather = M(0x1b1b1d, 0.45);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 10), M(0x8a6b4e, 0.5)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  addBox(scene, 12, 4, 0.2, wall, 0, 2, -3.5); addBox(scene, 0.2, 4, 10, wall, -5, 2, 0); addBox(scene, 0.2, 4, 10, wall, 5, 2, 0);
  // panel kayu horizontal di dinding belakang
  for (let i = 0; i < 3; i++) addBox(scene, 12, 0.08, 0.05, wood, 0, 1.2 + i * 0.9, -3.38);
  // jendela besar di kiri (langit kota)
  const sky = canvasTex(512, 256, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#9cc7ee'); gr.addColorStop(1, '#e9f1f7'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) { const w = 10 + Math.random() * 30, h = 30 + Math.random() * 110; g.fillStyle = `rgba(90,105,125,${0.3 + Math.random() * 0.4})`; g.fillRect(Math.random() * W, H - h, w, h); }
  });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.6), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false }));
  win.position.set(-4.88, 2.0, 0); win.rotation.y = Math.PI / 2; scene.add(win);
  for (let i = 0; i < 7; i++) addBox(scene, 0.06, 2.7, 0.05, dark, -4.85, 2.0, -3 + i);
  // lambang klub & jersey berbingkai
  const crest = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshStandardMaterial({ map: crestTex(team), transparent: true, roughness: 0.5 }));
  crest.position.set(0, 2.45, -3.38); scene.add(crest);
  const jt = canvasTex(256, 320, (g, W, H) => {
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, W, H); g.fillStyle = team.c1;
    g.beginPath(); g.moveTo(60, 40); g.lineTo(100, 25); g.lineTo(156, 25); g.lineTo(196, 40); g.lineTo(235, 95); g.lineTo(200, 120); g.lineTo(195, 290); g.lineTo(61, 290); g.lineTo(56, 120); g.lineTo(21, 95); g.closePath(); g.fill();
    g.fillStyle = team.c2; g.font = 'bold 90px Arial Black, Arial'; g.textAlign = 'center'; g.fillText(String(7 + Math.floor(Math.random() * 4)), 128, 200);
  });
  for (const x of [-2.6, 2.6]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.06), new THREE.MeshStandardMaterial({ map: jt, roughness: 0.3 }));
    f.position.set(x, 2.2, -3.37); scene.add(f); addBox(scene, 0.95, 1.16, 0.03, dark, x, 2.2, -3.395);
  }
  // meja, kursi, sofa, tanaman, lampu meja
  const desk = new THREE.Group(); scene.add(desk);
  addBox(desk, 2.4, 0.06, 1.1, wood, 0, 0.76, -0.9); addBox(desk, 2.3, 0.7, 0.05, wood, 0, 0.4, -1.4);
  for (const x of [-1.1, 1.1]) addBox(desk, 0.06, 0.74, 1.0, wood, x, 0.37, -0.9);
  const chair = (x, z, ry) => { const c = new THREE.Group(); addBox(c, 0.55, 0.08, 0.52, leather, 0, 0.45, 0); addBox(c, 0.55, 0.65, 0.08, leather, 0, 0.8, -0.24); addBox(c, 0.06, 0.45, 0.06, dark, 0, 0.22, 0); c.position.set(x, 0, z); c.rotation.y = ry; scene.add(c); return c; };
  chair(0, -1.75, 0); chair(-0.35, 0.05, Math.PI); chair(0.45, 0.05, Math.PI);
  addBox(scene, 2.4, 0.42, 0.85, leather, 3.4, 0.21, 0.6, -Math.PI / 2); addBox(scene, 0.2, 0.8, 2.2, leather, 3.85, 0.45, 0.6);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.45, 16), M(0xe8e8e8, 0.4)); pot.position.set(-4.3, 0.22, -2.9); scene.add(pot);
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), M(0x2f6b2a, 0.8)); leaves.position.set(-4.3, 0.95, -2.9); leaves.scale.set(1, 1.4, 1); scene.add(leaves);
  const lampP = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45), dark); lampP.position.set(0.9, 1.0, -1.15); scene.add(lampP);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.18, 20, 1, true), M(0xf3e2c0, 0.8, 0, 0x553f20)); shade.position.set(0.9, 1.25, -1.15); scene.add(shade);
  // kertas kontrak + pena di meja
  const paper = canvasTex(512, 700, () => {});
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.41), new THREE.MeshStandardMaterial({ map: paper, roughness: 0.9 }));
  sheet.rotation.x = -Math.PI / 2; sheet.rotation.z = 0.12; sheet.position.set(0.05, 0.795, -0.65); scene.add(sheet);
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.15, 8), M(0x111111, 0.2, 0.6)); pen.rotation.z = Math.PI / 2; pen.rotation.y = 0.5; pen.position.set(0.25, 0.8, -0.6); scene.add(pen);
  return { paper, sheet, pen, crest };
}

// kertas kontrak (digambar ulang selama tanda tangan berlangsung, sig 0..1)
export function drawContract(tex, info, sig) {
  const cv = tex.userData.cv, g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#111'; g.textAlign = 'center'; g.font = 'bold 30px Georgia, serif'; g.fillText('KONTRAK PEMAIN PROFESIONAL', W / 2, 70);
  g.font = 'bold 26px Arial'; g.fillText(info.club.toUpperCase(), W / 2, 112);
  g.textAlign = 'left'; g.font = '19px Georgia, serif'; g.fillStyle = '#222';
  const lines = [`Nama Pemain : ${info.player}`, `Posisi      : ${info.pos}`, `Usia        : ${info.age} tahun`, `Durasi      : ${info.years} musim`, `Gaji        : ${info.wage} / minggu`, `Status      : ${info.role}`];
  lines.forEach((l, i) => g.fillText(l, 50, 190 + i * 38));
  g.globalAlpha = 0.25; for (let y = 440; y < 560; y += 18) g.fillRect(50, y, W - 100, 2); g.globalAlpha = 1;
  g.fillStyle = '#111'; g.fillRect(60, 640, 170, 2); g.fillRect(W - 230, 640, 170, 2);
  g.font = '14px Arial'; g.fillText('Direktur Klub', 85, 660); g.fillText('Pemain', W - 180, 660);
  // tanda tangan direktur (sudah ada) & pemain (animasi)
  const scrib = (x0, y0, k, seed) => {
    g.strokeStyle = '#1a2a8a'; g.lineWidth = 3; g.beginPath();
    const n = Math.floor(60 * k);
    for (let i = 0; i <= n; i++) { const t = i / 60; const x = x0 + t * 160, y = y0 + Math.sin(t * 19 + seed) * 12 * (1 - t * 0.4) + Math.sin(t * 7 + seed * 2) * 6; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  };
  scrib(65, 615, 1, 1.3); if (sig > 0) scrib(W - 225, 615, sig, 2.7);
  tex.needsUpdate = true;
}

// ===== LAPANGAN LATIHAN =====
export function buildTraining(scene) {
  const sky = canvasTex(16, 256, (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#5f97d6'); gr.addColorStop(0.6, '#bcd6ee'); gr.addColorStop(1, '#e6eef4'); g.fillStyle = gr; g.fillRect(0, 0, W, H); });
  scene.background = sky; scene.fog = new THREE.Fog(0xcfdeea, 40, 140);
  scene.add(new THREE.HemisphereLight(0xdceaff, 0x4a6a3a, 1.0));
  const sun = new THREE.DirectionalLight(0xfff3dc, 2.6); sun.position.set(20, 30, 12); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, far: 90 }); scene.add(sun);
  const grass = canvasTex(512, 512, (g, W, H) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#3f8a35' : '#4a9a3e'; g.fillRect(0, (i * H) / 8, W, H / 8); } for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${20 + Math.random() * 40},${90 + Math.random() * 60},${20 + Math.random() * 30},0.35)`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); } });
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.repeat.set(6, 6);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // garis lapangan kecil
  const lineM = new THREE.MeshBasicMaterial({ color: 0xf4f4f4 });
  const line = (w, d, x, z) => { const l = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineM); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.01, z); scene.add(l); };
  line(40, 0.1, 0, -14); line(40, 0.1, 0, 14); line(0.1, 28, -20, 0); line(0.1, 28, 20, 0); line(0.1, 28, 0, 0);
  // gawang
  const post = M(0xffffff, 0.4);
  const goal = (x, ry) => { const gg = new THREE.Group(); addBox(gg, 0.1, 2.0, 0.1, post, -2.5, 1.0, 0); addBox(gg, 0.1, 2.0, 0.1, post, 2.5, 1.0, 0); addBox(gg, 5.1, 0.1, 0.1, post, 0, 2.0, 0); gg.position.set(x, 0, 0); gg.rotation.y = ry; scene.add(gg); };
  goal(-20, Math.PI / 2); goal(20, -Math.PI / 2);
  // kerucut latihan
  const coneM = M(0xff6a00, 0.6);
  for (let i = 0; i < 10; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 12), coneM); c.position.set(-6 + (i % 5) * 3, 0.15, i < 5 ? -4 : 4); c.castShadow = true; scene.add(c); }
  // pohon & bukit di kejauhan, lintasan lari, tiang lampu
  const treeM = M(0x2f5a2a, 0.9), trunkM = M(0x4a3a2a, 0.9);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2, r = 45 + Math.random() * 25;
    const t = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 3), trunkM); tr.position.y = 1.5; t.add(tr);
    const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(2.5 + Math.random() * 1.5, 0), treeM); cr.position.y = 4.5; t.add(cr);
    t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); scene.add(t);
  }
  const track = new THREE.Mesh(new THREE.RingGeometry(26, 30, 64), M(0xb4533a, 0.9)); track.rotation.x = -Math.PI / 2; track.position.y = 0.005; track.scale.set(1.3, 1, 1); scene.add(track);
  for (const [x, z] of [[-24, -18], [24, -18], [-24, 18], [24, 18]]) { addBox(scene, 0.3, 14, 0.3, M(0x888888, 0.5, 0.6), x, 7, z); addBox(scene, 1.6, 0.8, 0.3, M(0xeeeeee, 0.3, 0, 0x777777), x, 14, z); }
  // bangku & papan nama
  addBox(scene, 6, 0.5, 0.6, M(0x2b5bb8, 0.6), 0, 0.25, -18);
}

// ===== LUAR STADION: jalan, fasad stadion, Barracuda, bus tim, suporter =====
export function buildArrival(scene, home, away) {
  scene.background = new THREE.Color(0x0b1020); scene.fog = new THREE.Fog(0x0b1020, 25, 90);
  scene.add(new THREE.HemisphereLight(0x6a80c0, 0x2a2018, 1.25));
  const moon = new THREE.DirectionalLight(0xaec2ff, 1.4); moon.position.set(-10, 20, 10); scene.add(moon);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(200, 14), M(0x24262b, 0.85)); road.rotation.x = -Math.PI / 2; road.receiveShadow = true; scene.add(road);
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(200, 30), M(0x3a3936, 0.9)); walk.rotation.x = -Math.PI / 2; walk.position.set(0, -0.01, -20); scene.add(walk);
  const walk2 = walk.clone(); walk2.position.z = 20; scene.add(walk2);
  for (let i = -20; i < 20; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.18), new THREE.MeshBasicMaterial({ color: 0xd9d9d9 })); d.rotation.x = -Math.PI / 2; d.position.set(i * 6, 0.01, 0); scene.add(d); }
  // fasad stadion melengkung dengan lampu & nama
  const fac = new THREE.Mesh(new THREE.CylinderGeometry(60, 60, 22, 64, 1, true, Math.PI * 0.72, Math.PI * 0.56), new THREE.MeshStandardMaterial({ color: 0x31343c, roughness: 0.7, side: THREE.BackSide }));
  fac.position.set(0, 11, 30); scene.add(fac);
  const facNorm = new THREE.Mesh(new THREE.CylinderGeometry(60.2, 60.2, 0.5, 64, 1, true, Math.PI * 0.72, Math.PI * 0.56), new THREE.MeshBasicMaterial({ color: new THREE.Color(home.c1), side: THREE.BackSide, toneMapped: false }));
  for (const y of [4, 12, 20]) { const s = facNorm.clone(); s.position.set(0, y, 30); scene.add(s); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(26, 3.2), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 128, (g, W, H) => { g.fillStyle = '#05070c'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = '900 78px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`STADION ${String(home.short || home.name).toUpperCase()}`, W / 2, H / 2); }), toneMapped: false }));
  sign.position.set(0, 16, -29.5); scene.add(sign);
  const glow = new THREE.PointLight(0xffffff, 40, 60); glow.position.set(0, 18, -24); scene.add(glow);
  // lampu jalan
  for (let i = -3; i <= 3; i++) {
    addBox(scene, 0.15, 7, 0.15, M(0x555555, 0.5, 0.5), i * 14, 3.5, -8);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe0a8 })); bulb.position.set(i * 14, 7, -7.5); scene.add(bulb);
    const pl = new THREE.PointLight(0xffc880, 14, 18); pl.position.set(i * 14, 6.6, -7); scene.add(pl);
  }
  // kendaraan
  const barracuda = makeBarracuda(); barracuda.group.position.set(-30, 0, 2.2); scene.add(barracuda.group);
  const bus = makeBus(home); bus.group.position.set(-44, 0, 2.2); scene.add(bus.group);
  const barracuda2 = makeBarracuda(); barracuda2.group.position.set(-60, 0, 2.2); scene.add(barracuda2.group);
  // suporter: kerumunan instanced + beberapa model penuh (flare, bendera, drum)
  const fans = [], flags = [], flares = [];
  let g = fanGeometry();
  if (g) {
    g = g.clone(); if (!g.attributes.normal) g.computeVertexNormals();
    const n = 520;
    const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.85 }), n);
    const col = new THREE.Color(), dummy = new THREE.Object3D(), base = [];
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const x = -40 + Math.random() * 80, z = side * (8.5 + Math.random() * 12);
      dummy.position.set(x, -0.95, z); dummy.rotation.y = side > 0 ? Math.PI : 0; dummy.rotation.y += (Math.random() - 0.5) * 0.8;
      dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); base.push([x, z, dummy.rotation.y, Math.random() * 6]);
      col.set(Math.random() < 0.7 ? home.c1 : Math.random() < 0.5 ? home.c2 : '#222222'); im.setColorAt(i, col);
    }
    im.frustumCulled = false; scene.add(im);
    fans.push({ im, base, dummy });
  }
  const r = Math.random;
  const crew = [];
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1;
    const h = person(scene, randLook(r), { c1: home.c1, c2: home.c2, pat: 'p', sleeve: home.c1, shorts: '#1c1e24', socks: '#1c1e24', style: 'tee', pants: '#1c1e24', boots: '#222' }, { x: -10 + i * 2.6, z: side * (7.2 + r() * 1.2), f: side > 0 ? Math.PI : 0 });
    if (!h) continue;
    h.setPose(['cheer', 'drum', 'wavehand', 'cheer', 'clap'][i % 5]);
    crew.push(h);
  }
  // bendera besar berkibar
  const flagTex = canvasTex(256, 160, (gg, W, H) => { gg.fillStyle = home.c1; gg.fillRect(0, 0, W, H); gg.fillStyle = home.c2; gg.fillRect(0, H * 0.38, W, H * 0.24); gg.fillStyle = home.c1 === '#ffffff' ? '#111' : '#fff'; gg.font = 'bold 34px Arial Black, Arial'; gg.textAlign = 'center'; gg.fillText(String(home.short || '').toUpperCase(), W / 2, H * 0.58); });
  for (let i = 0; i < 6; i++) {
    const geo = new THREE.PlaneGeometry(3, 1.9, 12, 6);
    const f = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.8 }));
    const side = i % 2 ? 1 : -1;
    f.position.set(-16 + i * 6.5, 3.4, side * 9.5); scene.add(f);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 4), M(0x999999)); pole.position.set(f.position.x - 1.5, 2, f.position.z); scene.add(pole);
    flags.push({ f, base: geo.attributes.position.array.slice(), ph: Math.random() * 6 });
  }
  // flare merah + asap
  const smokeTex = canvasTex(64, 64, (gg) => { const gr = gg.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64); });
  for (let i = 0; i < 5; i++) {
    const side = i % 2 ? 1 : -1;
    const x = -12 + i * 6, z = side * 8;
    const light = new THREE.PointLight(0xff3a1a, 16, 12); light.position.set(x, 2.2, z); scene.add(light);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd0b0 })); core.position.set(x, 2.2, z); scene.add(core);
    const puffs = [];
    for (let k = 0; k < 10; k++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xff8a7a, transparent: true, depthWrite: false, opacity: 0.5 }));
      sp.position.set(x, 2.4, z); scene.add(sp); puffs.push({ sp, t: k / 10 });
    }
    flares.push({ light, puffs, x, z });
  }
  let T = 0;
  const update = (dt) => {
    T += dt;
    for (const F of fans) {
      const { im, base, dummy } = F;
      for (let i = 0; i < base.length; i++) {
        const [x, z, ry, ph] = base[i];
        dummy.position.set(x, -0.95 + Math.max(0, Math.sin(T * 6 + ph)) * 0.18, z); dummy.rotation.set(0, ry, 0); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
    }
    for (const h of crew) h.update(dt, new THREE.Vector3(), h.facing, null);
    for (const fl of flags) {
      const a = fl.f.geometry.attributes.position, b = fl.base;
      for (let i = 0; i < a.count; i++) { const x = b[i * 3]; a.array[i * 3 + 2] = Math.sin(x * 2.2 - T * 6 + fl.ph) * 0.18 * (x + 1.5) / 3; }
      a.needsUpdate = true; fl.f.geometry.computeVertexNormals();
    }
    for (const fl of flares) {
      fl.light.intensity = 12 + Math.random() * 10;
      for (const p of fl.puffs) {
        p.t = (p.t + dt * 0.22) % 1;
        p.sp.position.set(fl.x + p.t * 2.5, 2.4 + p.t * 5, fl.z + Math.sin(p.t * 6 + fl.x) * 0.5);
        const s = 0.6 + p.t * 3.2; p.sp.scale.set(s, s, s); p.sp.material.opacity = 0.45 * (1 - p.t);
      }
    }
    barracuda.update(dt, T); barracuda2.update(dt, T);
  };
  return { update, barracuda, barracuda2, bus, crew };
}

function makeBarracuda() {
  // kendaraan taktis lapis baja (bentuk kotak bersudut, warna gelap, lampu rotator merah-biru)
  const g = new THREE.Group();
  const body = M(0x2b3140, 0.55, 0.35), glass = M(0x0d1218, 0.2, 0.6), tire = M(0x111111, 0.9);
  const hull = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.6, 2.5), body); hull.position.y = 1.3; hull.castShadow = true; g.add(hull);
  const top = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.0, 2.3), body); top.position.set(-0.6, 2.55, 0); g.add(top);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 2.4), body); nose.position.set(3.1, 1.85, 0); nose.rotation.z = -0.55; g.add(nose);
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.1), glass); ws.position.set(1.85, 2.55, 0); ws.rotation.y = Math.PI / 2; ws.rotation.x = 0; ws.rotation.z = 0.5; g.add(ws);
  for (const z of [-1.16, 1.16]) for (const x of [-1.4, 0.2, 1.6]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.35), glass); w.position.set(x - 0.6, 2.6, z * 1.0 + Math.sign(z) * 0.0); w.rotation.y = z > 0 ? 0 : Math.PI; g.add(w); }
  const wheels = [];
  for (const x of [-2.1, 2.0]) for (const z of [-1.25, 1.25]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.45, 20), tire); w.rotation.x = Math.PI / 2; w.position.set(x, 0.62, z); g.add(w); wheels.push(w); }
  // tulisan & strip
  const label = canvasTex(512, 96, (gg, W, H) => { gg.fillStyle = '#2b3140'; gg.fillRect(0, 0, W, H); gg.fillStyle = '#e8e8e8'; gg.font = '900 64px Arial Black, Arial'; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.fillText('POLISI', W / 2, H / 2); });
  for (const z of [-1.26, 1.26]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.48), new THREE.MeshStandardMaterial({ map: label })); l.position.set(-0.3, 1.35, z); l.rotation.y = z > 0 ? 0 : Math.PI; g.add(l); }
  const red = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.14, 0.5), new THREE.MeshBasicMaterial({ color: 0xff2020 })); red.position.set(0.6, 3.12, -0.4); g.add(red);
  const blue = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.14, 0.5), new THREE.MeshBasicMaterial({ color: 0x2050ff })); blue.position.set(0.6, 3.12, 0.4); g.add(blue);
  const lr = new THREE.PointLight(0xff2020, 0, 14), lb = new THREE.PointLight(0x2050ff, 0, 14); lr.position.set(0.6, 3.6, -0.6); lb.position.set(0.6, 3.6, 0.6); g.add(lr, lb);
  const head = new THREE.SpotLight(0xfff2d0, 60, 40, 0.5, 0.5); head.position.set(3.4, 1.2, 0); head.target.position.set(12, 0, 0); g.add(head, head.target);
  return {
    group: g,
    update(dt, T) {
      const on = Math.floor(T * 6) % 2;
      lr.intensity = on ? 30 : 0; lb.intensity = on ? 0 : 30;
      red.material.color.setHex(on ? 0xff2020 : 0x400808); blue.material.color.setHex(on ? 0x081040 : 0x2050ff);
      for (const w of wheels) w.rotation.y += (this.speed || 0) * dt / 0.62;
    },
    speed: 0,
  };
}

function makeBus(team) {
  const g = new THREE.Group();
  const paint = canvasTex(1024, 256, (gg, W, H) => {
    gg.fillStyle = team.c1; gg.fillRect(0, 0, W, H);
    gg.fillStyle = team.c2; gg.beginPath(); gg.moveTo(0, H * 0.7); gg.lineTo(W, H * 0.35); gg.lineTo(W, H * 0.55); gg.lineTo(0, H * 0.9); gg.fill();
    gg.fillStyle = '#10141c'; gg.fillRect(W * 0.04, H * 0.1, W * 0.92, H * 0.32);
    gg.fillStyle = team.c1 === '#ffffff' ? '#111' : '#fff'; gg.font = '900 70px Arial Black, Arial'; gg.textAlign = 'center'; gg.fillText(String(team.name || '').toUpperCase().slice(0, 22), W / 2, H * 0.72);
  });
  const mat = new THREE.MeshStandardMaterial({ map: paint, roughness: 0.4, metalness: 0.2 });
  const side = new THREE.Mesh(new THREE.BoxGeometry(12, 3.2, 2.55), [M(0x10141c, 0.3), M(0x10141c, 0.3), M(team.c1), M(0x222222), mat, mat]);
  side.position.y = 2.0; side.castShadow = true; g.add(side);
  const tire = M(0x111111, 0.9); const wheels = [];
  for (const x of [-3.8, 3.6]) for (const z of [-1.2, 1.2]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 18), tire); w.rotation.x = Math.PI / 2; w.position.set(x, 0.55, z); g.add(w); wheels.push(w); }
  const head = new THREE.PointLight(0xfff0d0, 10, 10); head.position.set(6.3, 1.2, 0); g.add(head);
  return { group: g, wheels, speed: 0 };
}
