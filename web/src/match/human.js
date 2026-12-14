// Model manusia 3D prosedural + animasi halus (blend antar pose)
import * as THREE from 'three';
import { SKIN_TONES, HAIR_COLORS } from '../names.js';

const G = {}; // geometri bersama
function geo() {
  if (G.ready) return G;
  G.ready = true;
  // kepala: bola yang dideformasi (dagu menyempit, sedikit maju)
  const head = new THREE.SphereGeometry(0.118, 28, 22);
  const pa = head.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    let x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
    if (y < 0) { const k = 1 - Math.min(1, -y / 0.118) * 0.28; x *= k; if (z > 0) z *= 1 - Math.min(1, -y / 0.118) * 0.08; }
    if (y > 0.04) z *= 1.02;
    pa.setXYZ(i, x * 0.9, y * 1.12, z * 1.02);
  }
  head.computeVertexNormals();
  G.head = head;
  G.nose = new THREE.ConeGeometry(0.018, 0.045, 8); G.nose.rotateX(Math.PI / 2 + 0.25);
  G.ear = new THREE.SphereGeometry(0.026, 10, 8); G.ear.scale(0.45, 1, 0.7);
  G.neck = new THREE.CylinderGeometry(0.05, 0.058, 0.12, 12);
  const torso = new THREE.CylinderGeometry(0.205, 0.155, 0.56, 24, 4, false);
  torso.scale(1, 1, 0.62);
  G.torso = torso;
  G.shoulder = new THREE.SphereGeometry(0.064, 14, 10);
  G.chestTop = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); G.chestTop.scale(0.205, 0.045, 0.128);
  G.pelvis = new THREE.CylinderGeometry(0.16, 0.17, 0.2, 18); G.pelvis.scale(1, 1, 0.7);
  G.upperArm = new THREE.CapsuleGeometry(0.048, 0.2, 6, 12); G.upperArm.translate(0, -0.14, 0);
  G.sleeve = new THREE.CylinderGeometry(0.062, 0.056, 0.15, 14); G.sleeve.translate(0, -0.07, 0);
  G.foreArm = new THREE.CapsuleGeometry(0.04, 0.2, 6, 10); G.foreArm.translate(0, -0.13, 0);
  G.hand = new THREE.SphereGeometry(0.045, 10, 8); G.hand.scale(0.8, 1.15, 0.55); G.hand.translate(0, -0.28, 0);
  G.thighShort = new THREE.CylinderGeometry(0.095, 0.085, 0.24, 14); G.thighShort.translate(0, -0.1, 0);
  G.thigh = new THREE.CapsuleGeometry(0.07, 0.3, 6, 12); G.thigh.translate(0, -0.22, 0);
  G.shin = new THREE.CapsuleGeometry(0.056, 0.32, 6, 12); G.shin.translate(0, -0.2, 0);
  G.sock = new THREE.CylinderGeometry(0.062, 0.05, 0.3, 12); G.sock.translate(0, -0.26, 0);
  const boot = new THREE.BoxGeometry(0.095, 0.07, 0.25, 2, 1, 3);
  const bp = boot.attributes.position;
  for (let i = 0; i < bp.count; i++) { const z = bp.getZ(i); if (z > 0.05) bp.setX(i, bp.getX(i) * 0.75); if (bp.getY(i) > 0 && z > 0.06) bp.setY(i, bp.getY(i) - 0.02); }
  boot.computeVertexNormals();
  boot.translate(0, -0.035, 0.05);
  G.boot = boot;
  G.glove = new THREE.SphereGeometry(0.058, 10, 8); G.glove.scale(0.9, 1.2, 0.6); G.glove.translate(0, -0.28, 0);
  // rambut
  G.hairCap = new THREE.SphereGeometry(0.127, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.42);
  G.hairCapLow = new THREE.SphereGeometry(0.128, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
  G.afro = new THREE.SphereGeometry(0.17, 20, 16);
  G.spike = new THREE.ConeGeometry(0.025, 0.08, 6);
  G.curl = new THREE.SphereGeometry(0.035, 8, 6);
  G.mohawk = new THREE.BoxGeometry(0.035, 0.07, 0.24);
  G.bun = new THREE.SphereGeometry(0.045, 12, 10);
  G.longHair = new THREE.CylinderGeometry(0.125, 0.13, 0.2, 18, 3, true, Math.PI * 0.55, Math.PI * 0.9);
  G.longHair.translate(0, -0.1, 0);
  G.tail = new THREE.CapsuleGeometry(0.025, 0.14, 4, 8); G.tail.translate(0, -0.09, 0);
  G.blob = new THREE.CircleGeometry(0.5, 20); G.blob.rotateX(-Math.PI / 2);
  return G;
}

// ===== Tekstur =====
const texCache = new Map();
function canvasTex(w, h, draw, key, aniso = 4) {
  if (key && texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (key) texCache.set(key, t);
  return t;
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  r = Math.max(0, Math.min(255, Math.round(r * f))); g = Math.max(0, Math.min(255, Math.round(g * f))); b = Math.max(0, Math.min(255, Math.round(b * f)));
  return `rgb(${r},${g},${b})`;
}
export { shade };

// Tekstur jersey (tanpa nomor) per tim & kit
function shirtBase(g, w, h, kit) {
  const { c1, c2, pat } = kit;
  g.fillStyle = c1; g.fillRect(0, 0, w, h);
  g.fillStyle = c2;
  if (pat === 's') for (let i = 0; i < 10; i++) g.fillRect((i * w) / 10 + w / 40, 0, w / 20, h);
  else if (pat === 'h') for (let i = 0; i < 6; i++) g.fillRect(0, (i * h) / 6 + h / 24, w, h / 12);
  else if (pat === 'v') g.fillRect(w / 2, 0, w / 2, h);
  else if (pat === 'c') g.fillRect(0, h * 0.25, w, h * 0.14);
  else if (pat === 'x') {
    g.save(); g.beginPath();
    for (const off of [0, w]) { g.moveTo(off - 30, 0); g.lineTo(off + 10, 0); g.lineTo(off + 60, h); g.lineTo(off + 20, h); g.closePath(); }
    g.fill(); g.restore();
  }
  // kerah & detail jahitan agar tidak polos
  g.fillStyle = kit.sleeve || c1; g.fillRect(0, 0, w, 7);
  g.globalAlpha = 0.08; g.fillStyle = '#000';
  for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
  g.globalAlpha = 0.15; g.fillRect(0, h - 10, w, 10);
  g.globalAlpha = 1;
}

export function shirtTexture(kit, num, name, numColor) {
  const key = `shirt|${kit.c1}|${kit.c2}|${kit.pat}|${num}|${name}`;
  return canvasTex(512, 256, (g, w, h) => {
    shirtBase(g, w, h, kit);
    // nomor punggung (tengah tekstur = punggung)
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 22px Arial'; g.fillStyle = numColor;
    g.fillText(String(name || '').toUpperCase().slice(0, 12), w / 2, 42);
    g.font = '900 104px Arial Black, Arial';
    g.lineWidth = 6; g.strokeStyle = shade(numColor === '#ffffff' ? '#000000' : '#ffffff', 1); g.globalAlpha = 0.35;
    g.strokeText(String(num), w / 2, 130); g.globalAlpha = 1;
    g.fillText(String(num), w / 2, 130);
    // nomor dada kecil + logo (depan = tepi tekstur)
    g.font = 'bold 30px Arial';
    g.fillText(String(num), 26, 78); g.fillText(String(num), w + 26 - 512, 78);
    g.beginPath(); g.arc(w - 40, 60, 14, 0, Math.PI * 2); g.fillStyle = numColor; g.fill();
    g.beginPath(); g.arc(w - 40, 60, 9, 0, Math.PI * 2); g.fillStyle = kit.c1; g.fill();
    // sponsor plesetan
    g.font = 'bold 22px Arial'; g.fillStyle = numColor; g.globalAlpha = 0.9;
    g.fillText('GBL', 60, 130); g.fillText('27', w - 38, 130);
    g.globalAlpha = 1;
  }, key, 8);
}

export function faceTexture(look) {
  const key = `face|${look.skin}|${look.hair}|${look.hairColor}|${look.beard}|${look.face}`;
  return canvasTex(512, 256, (g, w, h) => {
    const skin = SKIN_TONES[look.skin] || SKIN_TONES[2];
    const hair = HAIR_COLORS[look.hairColor] || HAIR_COLORS[0];
    g.fillStyle = skin; g.fillRect(0, 0, w, h);
    // shading lembut (pipi, rahang)
    const cx = w * 0.25;
    let gr = g.createRadialGradient(cx, h * 0.5, 10, cx, h * 0.5, 150);
    gr.addColorStop(0, 'rgba(255,255,255,0.06)'); gr.addColorStop(1, 'rgba(0,0,0,0.18)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // rambut dicat (garis rambut) kecuali botak
    if (look.hair !== 5) {
      g.fillStyle = hair;
      const top = look.hair === 0 ? 0.3 : 0.34;
      g.fillRect(0, 0, w, h * top);
      // garis dahi melengkung di depan
      g.beginPath(); g.moveTo(cx - 90, h * top);
      g.quadraticCurveTo(cx, h * (top - 0.1), cx + 90, h * top); g.lineTo(cx + 90, 0); g.lineTo(cx - 90, 0); g.fill();
      // belakang kepala lebih turun
      g.fillRect(cx + 110, 0, 190, h * 0.5);
      // cambang
      g.globalAlpha = 0.7; g.fillRect(cx - 84, h * top, 6, 18); g.fillRect(cx + 78, h * top, 6, 18); g.globalAlpha = 1;
      if (look.hair === 0) { g.globalAlpha = 0.25; g.fillStyle = skin; for (let i = 0; i < 400; i++) g.fillRect(Math.random() * w, Math.random() * h * top, 2, 2); g.globalAlpha = 1; }
    }
    const ey = h * 0.47, ex = 27 + look.face * 1.5;
    // alis
    g.strokeStyle = shade(hair, 0.9); g.lineWidth = 4 + (look.face % 2); g.lineCap = 'round';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * (ex - 12), ey - 13); g.quadraticCurveTo(cx + s * ex, ey - 18, cx + s * (ex + 13), ey - 12); g.stroke(); }
    // mata
    for (const s of [-1, 1]) {
      g.fillStyle = shade(skin, 0.75); g.beginPath(); g.ellipse(cx + s * ex, ey - 1, 11, 7, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#f4f1ea'; g.beginPath(); g.ellipse(cx + s * ex, ey, 9, 5, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = look.skin < 2 && look.face === 3 ? '#3b6ea5' : '#3a2618'; g.beginPath(); g.arc(cx + s * ex, ey, 4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#000'; g.beginPath(); g.arc(cx + s * ex, ey, 2, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.fillRect(cx + s * ex + 1, ey - 2, 2, 2);
      g.strokeStyle = shade(skin, 0.55); g.lineWidth = 2; g.beginPath(); g.ellipse(cx + s * ex, ey, 10, 6, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    }
    // hidung (bayangan)
    g.fillStyle = shade(skin, 0.86);
    g.beginPath(); g.ellipse(cx, h * 0.6, 7, 3, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = shade(skin, 0.62); g.beginPath(); g.arc(cx - 5, h * 0.605, 1.6, 0, 7); g.arc(cx + 5, h * 0.605, 1.6, 0, 7); g.fill();
    // mulut
    const my = h * 0.705;
    g.fillStyle = look.skin < 3 ? '#b8675a' : shade(skin, 0.62);
    g.beginPath(); g.moveTo(cx - 16, my); g.quadraticCurveTo(cx, my + 6 + look.face, cx + 16, my); g.quadraticCurveTo(cx, my - 2, cx - 16, my); g.fill();
    g.strokeStyle = shade(skin, 0.45); g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 15, my); g.quadraticCurveTo(cx, my + 3, cx + 15, my); g.stroke();
    // jenggot
    if (look.beard) {
      g.globalAlpha = look.beard === 1 ? 0.45 : 0.85; g.fillStyle = hair;
      g.beginPath(); g.moveTo(cx - 75, h * 0.5);
      g.quadraticCurveTo(cx - 70, h * 0.9, cx, h * 0.92); g.quadraticCurveTo(cx + 70, h * 0.9, cx + 75, h * 0.5);
      g.lineTo(cx + 60, h * 0.55); g.quadraticCurveTo(cx + 30, h * 0.78, cx + 18, my - 6); g.lineTo(cx - 18, my - 6);
      g.quadraticCurveTo(cx - 30, h * 0.78, cx - 60, h * 0.55); g.fill();
      g.fillStyle = skin; g.globalAlpha = 1;
      g.beginPath(); g.ellipse(cx, my + 1, 13, 4, 0, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
    }
    // bagian bawah (leher) sedikit gelap
    gr = g.createLinearGradient(0, h * 0.8, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)');
    g.fillStyle = gr; g.fillRect(0, h * 0.8, w, h * 0.2);
  }, key, 4);
}

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts) + (mat.hq ? 'h' : 'l');
  if (matCache.has(key)) return matCache.get(key);
  const m = mat.hq ? new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...opts }) : new THREE.MeshLambertMaterial({ color, ...opts });
  matCache.set(key, m);
  return m;
}
mat.hq = true;

// ===== Kelas Pemain =====
const lerpK = (cur, tgt, k, dt) => cur + (tgt - cur) * (1 - Math.exp(-k * dt));

export class Human {
  constructor(p, kit, opts = {}) {
    geo();
    this.p = p;
    this.root = new THREE.Group();
    const s = (p.height || 180) / 180;
    this.scale = s;
    this.root.scale.setScalar(s);
    const skinHex = SKIN_TONES[p.look.skin] || SKIN_TONES[2];
    const skin = mat(skinHex);
    const isGK = p.pos === 'GK' && opts.gk;
    const kc = kit;
    const numColor = kit.numColor;
    const shirtMat = mat.hq ? new THREE.MeshStandardMaterial({ map: shirtTexture(kc, p.num, p.name.split('. ').pop(), numColor), roughness: 0.8 }) : new THREE.MeshLambertMaterial({ map: shirtTexture(kc, p.num, p.name.split('. ').pop(), numColor) });
    const sleeveMat = mat(kc.sleeve || kc.c1);
    const shortsMat = mat(kc.shorts);
    const sockMat = mat(kc.socks);
    const bootMat = mat(['#111111', '#f5f5f5', '#ff3d00', '#00e5ff', '#ffea00', '#d500f9'][(p.num || 0) % 6], { roughness: 0.4 });
    const hairMat = mat(HAIR_COLORS[p.look.hairColor] || HAIR_COLORS[0], { roughness: 0.9 });
    const faceMat = mat.hq ? new THREE.MeshStandardMaterial({ map: faceTexture(p.look), roughness: 0.65 }) : new THREE.MeshLambertMaterial({ map: faceTexture(p.look) });
    const add = (parent, geom, m, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(geom, m); me.position.set(x, y, z); parent.add(me); this.meshes.push(me); return me; };
    this.meshes = [];
    const J = (this.j = {});
    J.hips = new THREE.Group(); J.hips.position.y = 0.95; this.root.add(J.hips);
    add(J.hips, G.pelvis, shortsMat, 0, 0, 0);
    J.spine = new THREE.Group(); J.spine.position.y = 0.06; J.hips.add(J.spine);
    add(J.spine, G.torso, shirtMat, 0, 0.3, 0);
    add(J.spine, G.chestTop, sleeveMat, 0, 0.578, 0);
    J.neck = new THREE.Group(); J.neck.position.y = 0.58; J.spine.add(J.neck);
    add(J.neck, G.neck, skin, 0, 0.03, 0);
    J.head = new THREE.Group(); J.head.position.y = 0.16; J.neck.add(J.head);
    const head = add(J.head, G.head, faceMat);
    head.rotation.y = 0; // wajah di +z (u=0.25 SphereGeometry)
    add(J.head, G.nose, skin, 0, -0.012, 0.112);
    add(J.head, G.ear, skin, -0.107, 0.0, -0.005); add(J.head, G.ear, skin, 0.107, 0.0, -0.005);
    this.buildHair(J.head, hairMat, p.look.hair);
    for (const side of [-1, 1]) {
      const n = side < 0 ? 'L' : 'R';
      const sh = new THREE.Group(); sh.position.set(side * 0.215, 0.5, 0); J.spine.add(sh);
      add(sh, G.shoulder, sleeveMat);
      add(sh, G.sleeve, sleeveMat);
      add(sh, G.upperArm, skin);
      const el = new THREE.Group(); el.position.y = -0.29; sh.add(el);
      add(el, G.foreArm, isGK ? sleeveMat : skin);
      add(el, isGK ? G.glove : G.hand, isGK ? mat('#e8ff3a') : skin);
      J['arm' + n] = sh; J['elbow' + n] = el;
      const th = new THREE.Group(); th.position.set(side * 0.095, -0.04, 0); J.hips.add(th);
      add(th, G.thighShort, shortsMat);
      add(th, G.thigh, skin);
      const kn = new THREE.Group(); kn.position.y = -0.44; th.add(kn);
      add(kn, G.shin, skin);
      add(kn, G.sock, sockMat);
      const ft = new THREE.Group(); ft.position.y = -0.45; kn.add(ft);
      add(ft, G.boot, bootMat);
      J['thigh' + n] = th; J['knee' + n] = kn; J['foot' + n] = ft;
    }
    if (opts.blob) {
      const b = new THREE.Mesh(G.blob, opts.blob); b.position.y = 0.012; b.renderOrder = 1; this.root.add(b); this.blob = b;
    }
    // state animasi
    this.cur = {}; this.phase = Math.random() * 6; this.facing = 0; this.prevFacing = 0;
    this.speed = 0; this.action = null; this.actionT = 0; this.lean = 0; this.hairAng = 0; this.hairVel = 0;
    this.prevVel = new THREE.Vector3(); this.accel = 0;
    for (const k of ['hipsY', 'spineX', 'spineY', 'spineZ', 'neckX', 'thighLX', 'thighRX', 'thighLZ', 'thighRZ', 'kneeLX', 'kneeRX', 'armLX', 'armRX', 'armLZ', 'armRZ', 'elbowLX', 'elbowRX', 'footLX', 'footRX', 'rootZ', 'rootX', 'hipsZ']) this.cur[k] = 0;
    this.cur.hipsY = 0.95;
  }

  setShadow(on) { for (const m of this.meshes) m.castShadow = on; }

  buildHair(head, m, style) {
    const add = (g, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(g, m); me.position.set(x, y, z); head.add(me); this.meshes.push(me); return me; };
    this.hairSwing = null;
    if (style === 1 || style === 2 || style === 4 || style === 7 || style === 8) { const c = add(G.hairCap, 0, 0.012, -0.004); c.rotation.x = -0.18; c.scale.set(0.93, 1.05, 1.05); }
    if (style === 2) for (let i = 0; i < 9; i++) { const sp = add(G.spike, Math.sin(i * 2.1) * 0.06, 0.12 + (i % 3) * 0.008, Math.cos(i * 1.7) * 0.06 - 0.01); sp.rotation.set(Math.cos(i) * 0.4 - 0.2, 0, Math.sin(i) * 0.4); }
    if (style === 3) { const a = add(G.afro, 0, 0.055, -0.025); a.scale.set(0.85, 0.78, 0.88); }
    if (style === 4) { const g = new THREE.Group(); g.position.set(0, 0.04, 0); head.add(g); const l = new THREE.Mesh(G.longHair, m); l.scale.set(0.94, 1, 1.02); g.add(l); this.meshes.push(l); this.hairSwing = g; }
    if (style === 6) { add(G.mohawk, 0, 0.125, -0.01); }
    if (style === 7) { const g = new THREE.Group(); g.position.set(0, 0.07, -0.12); head.add(g); const b = new THREE.Mesh(G.bun, m); g.add(b); this.meshes.push(b); const t = new THREE.Mesh(G.tail, m); g.add(t); this.meshes.push(t); this.hairSwing = g; }
    if (style === 8) for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; add(G.curl, Math.cos(a) * 0.075, 0.095 + Math.sin(i * 3) * 0.01, Math.sin(a) * 0.075); }
  }

  play(action, dur = 0.5, opts = {}) { this.action = action; this.actionT = 0; this.actionDur = dur; this.actionOpts = opts; }

  // vel: THREE.Vector3 (m/s), dt detik, wind: Vector3
  update(dt, vel, facingTarget, wind, mode = 'play') {
    const c = this.cur;
    const spd = Math.hypot(vel.x, vel.z);
    this.speed = lerpK(this.speed, spd, 10, dt);
    const s = this.speed;
    // putar badan halus
    let df = facingTarget - this.facing;
    while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
    const turnRate = 9 + (8 - Math.min(8, s));
    const step = Math.sign(df) * Math.min(Math.abs(df), turnRate * dt);
    this.facing += step;
    const angVel = step / Math.max(dt, 1e-4);
    this.root.rotation.y = this.facing;
    // percepatan (untuk condong badan)
    const acc = (spd - Math.hypot(this.prevVel.x, this.prevVel.z)) / Math.max(dt, 1e-4);
    this.accel = lerpK(this.accel, acc, 6, dt);
    this.prevVel.copy(vel);

    // ===== pose dasar: idle / lari =====
    const freq = s < 0.3 ? 0 : 0.85 + s * 0.2;
    this.phase += dt * freq * Math.PI * 2;
    const ph = this.phase;
    const amp = s < 0.3 ? 0 : Math.min(1.15, 0.3 + s * 0.1);
    const sp = Math.sin(ph), cp = Math.cos(ph);
    const T = {};
    const idleB = Math.sin(performance.now() * 0.002 + this.phase) * 0.012;
    const gkReady = mode === 'gkready';
    T.hipsY = 0.95 - Math.min(0.06, s * 0.008) + Math.abs(cp) * Math.min(0.045, s * 0.007) + idleB * (s < 0.3 ? 1 : 0) - (gkReady ? 0.12 : 0);
    T.spineX = 0.04 + s * 0.028 + Math.max(-0.15, Math.min(0.2, this.accel * 0.025)) + (gkReady ? 0.25 : 0);
    T.spineY = sp * 0.14 * Math.min(1, s / 6);
    T.spineZ = 0; T.neckX = -T.spineX * 0.6; T.hipsZ = 0;
    T.thighLX = -sp * amp - (gkReady ? 0.45 : 0); T.thighRX = sp * amp - (gkReady ? 0.45 : 0);
    T.thighLZ = gkReady ? -0.15 : 0.03; T.thighRZ = gkReady ? 0.15 : -0.03;
    const kb = 0.2 + s * 0.16;
    T.kneeLX = 0.08 + kb * (0.5 + 0.5 * Math.cos(ph - 0.6)) * (s < 0.3 ? 0 : 1) + (gkReady ? 0.7 : 0);
    T.kneeRX = 0.08 + kb * (0.5 + 0.5 * Math.cos(ph + Math.PI - 0.6)) * (s < 0.3 ? 0 : 1) + (gkReady ? 0.7 : 0);
    T.footLX = -0.1 * sp * Math.min(1, s / 4); T.footRX = 0.1 * sp * Math.min(1, s / 4);
    const armAmp = s < 0.3 ? 0.05 : Math.min(1.0, 0.25 + s * 0.09);
    T.armLX = sp * armAmp + (gkReady ? -0.6 : 0); T.armRX = -sp * armAmp + (gkReady ? -0.6 : 0);
    T.armLZ = -0.1 - (gkReady ? 0.5 : 0); T.armRZ = 0.1 + (gkReady ? 0.5 : 0);
    T.elbowLX = -(0.25 + Math.min(1.1, s * 0.13)) - (gkReady ? 0.6 : 0); T.elbowRX = T.elbowLX;
    T.rootZ = Math.max(-0.28, Math.min(0.28, -angVel * s * 0.012));
    T.rootX = 0;
    let k = 12;

    // ===== aksi =====
    if (this.action) {
      this.actionT += dt;
      const t = this.actionT, d = this.actionDur, u = Math.min(1, t / d);
      const o = this.actionOpts || {};
      const L = o.foot === 'L';
      const kT = L ? 'thighLX' : 'thighRX', kK = L ? 'kneeLX' : 'kneeRX', oT = L ? 'thighRX' : 'thighLX', oK = L ? 'kneeRX' : 'kneeLX';
      k = 22;
      if (this.action === 'kick') {
        const pw = o.power || 0.6;
        if (u < 0.35) { T[kT] = 0.5 + pw * 0.5; T[kK] = 1.2 + pw * 0.4; }
        else if (u < 0.65) { T[kT] = -0.9 - pw * 0.6; T[kK] = 0.05; k = 40; }
        else { T[kT] = -0.4; T[kK] = 0.4; }
        T[oT] = -0.1; T[oK] = 0.25;
        T.armLZ = -0.6 - pw * 0.3; T.armRZ = 0.6 + pw * 0.3; T.armLX = L ? -0.4 : 0.4; T.armRX = L ? 0.4 : -0.4;
        T.spineX = 0.1 - (u > 0.35 && u < 0.7 ? 0.15 : 0); T.spineY = (L ? 0.25 : -0.25) * (u < 0.4 ? 1 : -1);
        T.hipsY = 0.92;
      } else if (this.action === 'slide') {
        T.hipsY = u < 0.15 ? 0.6 : 0.32; T.spineX = -0.75; T[kT] = -1.45; T[kK] = 0.05; T[oT] = -0.5; T[oK] = 1.7;
        T.armLZ = -1.0; T.armRZ = 1.0; T.armLX = -0.4; T.armRX = 0.3; T.elbowLX = -0.3; T.elbowRX = -0.3; T.rootZ = L ? 0.25 : -0.25;
        k = 18;
      } else if (this.action === 'dive') {
        const dir = o.dir || 1; // 1 = ke kanan pemain (sumbu -x lokal)
        const up = Math.sin(Math.min(1, u * 1.6) * Math.PI) * 0.5;
        T.rootZ = -dir * Math.min(1.45, u * 3.2);
        T.hipsY = 0.75 + up - (u > 0.7 ? 0.25 : 0);
        T.armLX = -2.9; T.armRX = -2.9; T.armLZ = -0.2; T.armRZ = 0.2; T.elbowLX = -0.1; T.elbowRX = -0.1;
        T.thighLX = -0.3; T.thighRX = 0.2; T.kneeLX = 0.4; T.kneeRX = 0.6; T.spineX = 0;
        k = 16;
      } else if (this.action === 'header') {
        const up = Math.sin(u * Math.PI);
        T.hipsY = 0.95 + up * 0.45; T.spineX = -0.3 + u * 0.7; T.neckX = 0.3; T.armLZ = -0.7; T.armRZ = 0.7; T.kneeLX = 0.8; T.kneeRX = 0.5; T.thighLX = -0.4;
      } else if (this.action === 'celebrate') {
        T.armLX = -2.6 + Math.sin(t * 9) * 0.2; T.armRX = -2.6 - Math.sin(t * 9) * 0.2; T.armLZ = -0.4; T.armRZ = 0.4; T.elbowLX = -0.2; T.elbowRX = -0.2;
        if (o.slide && u > 0.25 && u < 0.85) { T.hipsY = 0.42; T.thighLX = 0.1; T.thighRX = 0.1; T.kneeLX = 1.9; T.kneeRX = 1.9; T.spineX = -0.35; T.footLX = 0.6; T.footRX = 0.6; }
        k = 10;
      } else if (this.action === 'throw') {
        T.armLX = u < 0.5 ? -3.0 : -1.6; T.armRX = T.armLX; T.elbowLX = u < 0.5 ? -1.2 : -0.1; T.elbowRX = T.elbowLX; T.spineX = u < 0.5 ? -0.35 : 0.25;
      } else if (this.action === 'catch') {
        T.armLX = -1.3; T.armRX = -1.3; T.elbowLX = -0.9; T.elbowRX = -0.9; T.armLZ = 0.15; T.armRZ = -0.15; T.spineX = 0.3; T.kneeLX = 0.4; T.kneeRX = 0.4;
      } else if (this.action === 'fall') {
        T.rootX = -Math.min(1.4, u * 3); T.hipsY = 0.95 - Math.min(0.55, u * 1.2); T.armLX = -1.5; T.armRX = -1.4;
      } else if (this.action === 'trap') {
        T[kT] = -0.5; T[kK] = 0.5; T.spineX = 0.2;
      }
      if (this.actionT >= d) this.action = null;
    }
    for (const key in T) c[key] = lerpK(c[key], T[key], k, dt);
    const J = this.j;
    J.hips.position.y = c.hipsY; J.hips.rotation.z = c.hipsZ;
    J.spine.rotation.set(c.spineX, c.spineY, c.spineZ);
    J.neck.rotation.x = c.neckX;
    J.thighL.rotation.set(c.thighLX, 0, c.thighLZ); J.thighR.rotation.set(c.thighRX, 0, c.thighRZ);
    J.kneeL.rotation.x = c.kneeLX; J.kneeR.rotation.x = c.kneeRX;
    J.footL.rotation.x = c.footLX - c.kneeLX * 0.3; J.footR.rotation.x = c.footRX - c.kneeRX * 0.3;
    J.armL.rotation.set(c.armLX, 0, c.armLZ); J.armR.rotation.set(c.armRX, 0, c.armRZ);
    J.elbowL.rotation.x = c.elbowLX; J.elbowR.rotation.x = c.elbowRX;
    this.root.rotation.z = 0;
    // root tilt: gunakan quaternion urutan YXZ
    this.root.rotation.order = 'YXZ';
    this.root.rotation.x = c.rootX; this.root.rotation.z = c.rootZ;
    // rambut bergoyang (pegas) karena lari & angin
    if (this.hairSwing) {
      const wf = wind ? (wind.x * Math.sin(this.facing) + wind.z * Math.cos(this.facing)) * -0.03 : 0;
      const target = Math.min(0.9, s * 0.09) + wf - this.accel * 0.02 + Math.sin(ph * 2) * 0.05 * Math.min(1, s / 3);
      this.hairVel += ((target - this.hairAng) * 60 - this.hairVel * 8) * dt;
      this.hairAng += this.hairVel * dt;
      this.hairSwing.rotation.x = -Math.max(-0.2, Math.min(1.0, this.hairAng));
    }
  }
}
