// GBL27 — rambut 3D prosedural: helai-helai (hair cards) tumbuh dari kulit kepala asli model,
// bergoyang saat lari/lompat (pegas per pemain), dibuat dari parameter (preset / file .gblhair). by OSCAR
import * as THREE from 'three';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- parameter ----------
export const HAIR_DEFAULT = {
  name: 'Rambut', front: 0.06, top: 0.07, crown: 0.07, side: 0.035, back: 0.045,
  volume: 0.35, lift: 0.25, curl: 0, curlFreq: 2.5, messy: 0.25, part: 0, fringe: 0, swept: 0.5,
  fade: 0, strip: 0, bun: 0, gravity: 0.6, density: 0.8, width: 1, c1: '#1b1410', c2: '#2e1f16', shine: 0.35,
};
export const HAIR_PARAMS = [
  // [key, label, min, max, step]
  ['front', 'Panjang depan (poni)', 0, 0.3, 0.005], ['top', 'Panjang atas', 0, 0.32, 0.005], ['crown', 'Panjang ubun belakang', 0, 0.32, 0.005],
  ['side', 'Panjang samping', 0, 0.3, 0.005], ['back', 'Panjang belakang', 0, 0.4, 0.005],
  ['volume', 'Volume / tebal', 0, 1, 0.01], ['lift', 'Berdiri (spike/quiff)', 0, 1, 0.01], ['swept', 'Disisir ke belakang', 0, 1, 0.01],
  ['fringe', 'Arah poni (kiri ↔ kanan)', -1, 1, 0.01], ['part', 'Belahan (kiri ↔ kanan)', -1, 1, 0.01],
  ['curl', 'Keriting', 0, 1, 0.01], ['curlFreq', 'Rapat keriting', 1, 8, 0.1], ['messy', 'Acak-acakan', 0, 1, 0.01],
  ['gravity', 'Jatuh (berat rambut)', 0, 1, 0.01], ['fade', 'Tipis samping (fade/undercut)', 0, 1, 0.01], ['strip', 'Mohawk (lebar strip, 0 = mati)', 0, 1, 0.01],
  ['bun', 'Cepol / kuncir atas', 0, 1, 0.01], ['density', 'Kerapatan helai', 0.3, 1, 0.01], ['width', 'Lebar helai', 0.5, 1.8, 0.01], ['shine', 'Kilau', 0, 1, 0.01],
];
export const HAIR_PRESETS = {
  buzz: { name: 'Cepak', front: 0.008, top: 0.01, crown: 0.01, side: 0.006, back: 0.006, volume: 0.05, lift: 0.1, messy: 0.1, gravity: 0.1, density: 0.55 },
  short: { name: 'Pendek', front: 0.05, top: 0.06, crown: 0.05, side: 0.025, back: 0.03, volume: 0.3, lift: 0.2, swept: 0.55, messy: 0.25, gravity: 0.45 },
  spike: { name: 'Spike', front: 0.06, top: 0.075, crown: 0.06, side: 0.02, back: 0.025, volume: 0.45, lift: 0.95, messy: 0.55, gravity: 0.05, fade: 0.4 },
  afro: { name: 'Afro', front: 0.07, top: 0.09, crown: 0.09, side: 0.08, back: 0.08, volume: 0.9, lift: 0.9, curl: 1, curlFreq: 6, messy: 0.5, gravity: 0.05, density: 1, width: 1.5 },
  long: { name: 'Gondrong', front: 0.17, top: 0.24, crown: 0.26, side: 0.22, back: 0.3, volume: 0.45, lift: 0.05, swept: 0.35, part: 0.15, messy: 0.2, gravity: 0.9, fringe: 0.4, density: 0.95 },
  quiff: { name: 'Quiff', front: 0.11, top: 0.09, crown: 0.05, side: 0.01, back: 0.012, volume: 0.55, lift: 0.75, swept: 0.9, messy: 0.15, gravity: 0.15, fade: 0.85 },
  mohawk: { name: 'Mohawk', front: 0.08, top: 0.1, crown: 0.09, side: 0.003, back: 0.01, volume: 0.4, lift: 1, messy: 0.35, gravity: 0, fade: 1, strip: 0.35 },
  bun: { name: 'Cepol', front: 0.08, top: 0.09, crown: 0.06, side: 0.05, back: 0.05, volume: 0.15, lift: 0.05, swept: 1, messy: 0.08, gravity: 0.15, bun: 1 },
  curly: { name: 'Keriting', front: 0.07, top: 0.08, crown: 0.075, side: 0.05, back: 0.06, volume: 0.6, lift: 0.4, curl: 0.85, curlFreq: 4, messy: 0.45, gravity: 0.4, width: 1.25 },
  fringe: { name: 'Poni Lempar', front: 0.12, top: 0.09, crown: 0.06, side: 0.03, back: 0.035, volume: 0.4, lift: 0.15, swept: 0.1, fringe: 0.75, messy: 0.3, gravity: 0.6, fade: 0.3 },
  dreads: { name: 'Gimbal', front: 0.14, top: 0.18, crown: 0.2, side: 0.17, back: 0.24, volume: 0.5, lift: 0.3, curl: 0.25, curlFreq: 1.5, messy: 0.3, gravity: 0.75, density: 0.55, width: 1.7 },
  slick: { name: 'Klimis', front: 0.07, top: 0.08, crown: 0.06, side: 0.02, back: 0.025, volume: 0.12, lift: 0.05, swept: 1, part: -0.6, messy: 0.02, gravity: 0.2, fade: 0.5, shine: 0.85 },
};
// gaya rambut lama (indeks 0..8) → preset 3D
export const STYLE_TO_PRESET = { 0: 'buzz', 1: 'short', 2: 'spike', 3: 'afro', 4: 'long', 5: null, 6: 'mohawk', 7: 'bun', 8: 'curly' };
export function presetParams(id, c1, c2) {
  const p = { ...HAIR_DEFAULT, ...(HAIR_PRESETS[id] || {}) };
  if (c1) { p.c1 = c1; p.c2 = c2 || c1; }
  return p;
}
export function normParams(p) {
  const o = { ...HAIR_DEFAULT };
  for (const [k, , mn, mx] of HAIR_PARAMS) { const v = +p[k]; if (isFinite(v)) o[k] = clamp(v, mn, mx); }
  if (/^#[0-9a-f]{6}$/i.test(p.c1 || '')) o.c1 = p.c1;
  if (/^#[0-9a-f]{6}$/i.test(p.c2 || '')) o.c2 = p.c2;
  o.name = String(p.name || 'Rambut').slice(0, 40);
  return o;
}

// ---------- bentuk kepala (dari mesh badan, pose bind) ----------
const C0 = new V3(0, 1.655, 0.035); // pusat tengkorak
const NA = 64, NE = 32;
let headR = null;
function eIdx(e) { return clamp(Math.round((e / Math.PI + 0.5) * (NE - 1)), 0, NE - 1); }
function aIdx(a) { return ((Math.round((a / (Math.PI * 2)) * NA) % NA) + NA) % NA; }
export function initHeadShape(bodyGeom) {
  if (headR) return;
  const R = new Float32Array(NA * NE);
  const pos = bodyGeom.attributes.position;
  const v = new V3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (v.y < 1.53) continue;
    v.sub(C0);
    const r = v.length(); if (r < 0.02 || r > 0.2) continue;
    const a = Math.atan2(v.x, v.z), e = Math.asin(clamp(v.y / r, -1, 1));
    const k = eIdx(e) * NA + aIdx(a);
    if (r > R[k]) R[k] = r;
  }
  // isi sel kosong & haluskan (telinga & hidung diredam)
  for (let it = 0; it < 6; it++) {
    const N = new Float32Array(R);
    for (let ei = 0; ei < NE; ei++) for (let ai = 0; ai < NA; ai++) {
      const k = ei * NA + ai;
      let s = 0, n = 0;
      for (let de = -1; de <= 1; de++) for (let da = -1; da <= 1; da++) {
        const e2 = ei + de; if (e2 < 0 || e2 >= NE) continue;
        const v2 = R[e2 * NA + ((ai + da + NA) % NA)]; if (v2 > 0) { s += v2; n++; }
      }
      if (R[k] === 0 && n) N[k] = s / n;
      else if (n && it >= 3) N[k] = Math.min(R[k], s / n + 0.004);
    }
    R.set(N);
  }
  for (let i = 0; i < R.length; i++) if (!R[i]) R[i] = 0.095;
  headR = R;
}
function radiusAt(a, e) {
  if (!headR) return 0.095;
  const fe = clamp((e / Math.PI + 0.5) * (NE - 1), 0, NE - 1.001), fa = ((a / (Math.PI * 2)) * NA + NA * 4) % NA;
  const e0 = Math.floor(fe), a0 = Math.floor(fa), te = fe - e0, ta = fa - a0;
  const g = (ei, ai) => headR[ei * NA + (ai % NA)];
  return lerp(lerp(g(e0, a0), g(e0, a0 + 1), ta), lerp(g(e0 + 1, a0), g(e0 + 1, a0 + 1), ta), te);
}
function headRadius(p) { const d = p.clone().sub(C0); const r = d.length(); return radiusAt(Math.atan2(d.x, d.z), Math.asin(clamp(d.y / r, -1, 1))); }

// garis rambut: elevasi minimum menurut azimuth |a| (0 = dahi, π = tengkuk)
const HL = [[0, 0.52], [0.45, 0.48], [0.8, 0.36], [1.1, 0.16], [1.28, -0.12], [1.4, -0.12], [1.5, 0.12], [1.92, 0.12], [2.15, -0.38], [2.55, -0.62], [Math.PI, -0.7]];
function hairline(a) {
  const x = Math.abs(a);
  for (let i = 1; i < HL.length; i++) if (x <= HL[i][0]) { const [x0, y0] = HL[i - 1], [x1, y1] = HL[i]; return lerp(y0, y1, (x - x0) / (x1 - x0)); }
  return HL[HL.length - 1][1];
}

// ---------- generator geometri ----------
function rnd(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function regionLen(P, a, e) {
  const ca = Math.cos(a), sa = Math.sin(a);
  const wf = Math.max(0, ca) ** 2, wb = Math.max(0, -ca) ** 2, ws = sa * sa;
  const high = sstep(0.25, 1.0, e);
  const upper = wf * P.front + wb * P.crown + ws * P.top;
  const lower = wf * P.front + wb * P.back + ws * P.side;
  let L = lerp(lower, upper, high);
  if (P.fade > 0) L *= 1 - P.fade * (1 - sstep(0.15, 0.75, e)) * 0.92;
  if (P.strip > 0) { const x = Math.sin(a) * Math.cos(e); const w = 0.15 + P.strip * 0.45; L *= Math.abs(x) < w * 0.5 ? 1 : 0.06; }
  return L;
}
// tekstur helai (alpha) dipakai bersama
let strandTex = null;
function getStrandTex() {
  if (strandTex) return strandTex;
  const W = 256, H = 256, HW = 128;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, W, H);
  const r = rnd(7);
  for (let i = 0; i < 170; i++) {
    const x = 6 + r() * (HW - 12), w = 0.6 + r() * 1.6, len = H * (0.55 + r() * 0.45), b = 175 + r() * 70;
    const gr = g.createLinearGradient(0, 0, 0, len);
    gr.addColorStop(0, `rgba(${b},${b},${b},1)`); gr.addColorStop(0.75, `rgba(${b},${b},${b},0.9)`); gr.addColorStop(1, `rgba(${b},${b},${b},0)`);
    g.strokeStyle = gr; g.lineWidth = w;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 6, len * 0.4, x + (r() - 0.5) * 8, len * 0.7, x + (r() - 0.5) * 10, len); g.stroke();
  }
  // separuh kanan: bulu rapat untuk lapisan kulit kepala (alpha berbintik → garis rambut & fade alami)
  for (let x = HW; x < W; x++) for (let y = 0; y < H; y += 1) {
    if (r() < 0.5) continue;
    const b = 150 + r() * 80, a = 0.55 + r() * 0.45;
    g.fillStyle = `rgba(${b},${b},${b},${a})`; g.fillRect(x, y, 1, 2 + r() * 5);
  }
  const id = g.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = (y * W + x) * 4 + 3;
    if (x < HW) { const ex = Math.min(x, HW - 1 - x) / (HW * 0.12); id.data[k] *= Math.min(1, ex); }
    else if (id.data[k] < 140) id.data[k] = 140 + r() * 60;
  }
  g.putImageData(id, 0, 0);
  strandTex = new THREE.CanvasTexture(cv);
  strandTex.colorSpace = THREE.SRGBColorSpace; strandTex.anisotropy = 4;
  return strandTex;
}

const geoCache = new Map();
export function hairKey(P) { const o = {}; for (const [k] of HAIR_PARAMS) if (!['shine'].includes(k)) o[k] = Math.round((P[k] ?? 0) * 1000); return JSON.stringify(o); }

// lod: 0 ringan, 1 sedang, 2 penuh. Hasil dalam ruang model (pose bind).
export function buildHairGeometry(P, lod = 2) {
  const key = hairKey(P) + '|' + lod;
  if (geoCache.has(key)) return geoCache.get(key);
  const R = rnd(1234 + Math.round(P.top * 1e4) + Math.round(P.curl * 777));
  const segs = [3, 5, 7][lod];
  const baseN = [100, 190, 340][lod];
  const N = Math.round(baseN * P.density * (P.volume > 0.6 ? 1.15 : 1));
  const pos = [], nrm = [], uv = [], col = [], aT = [], aW = [], aPh = [], idx = [];
  const out = new V3(), d = new V3(), side = new V3(), tmp = new V3();
  // poni: ujung menempel di dahi tepat di atas alis (bukan mencuat seperti pet topi)
  const snapBrow = (q) => {
    q.y = Math.max(q.y, 1.678);
    tmp.copy(q).sub(C0).normalize();
    const hr = headRadius(q) + 0.007 + P.volume * 0.006;
    return q.copy(C0).addScaledVector(tmp, hr);
  };
  const addStrand = (root, n, L, dir0, width, ph, curlAmt, wide) => {
    const pts = [root.clone()];
    const dir = dir0.clone();
    const ds = L / segs;
    for (let s = 1; s <= segs; s++) {
      const p = pts[s - 1].clone().addScaledVector(dir, ds);
      // jangan masuk ke kepala
      const hr = headRadius(p) + 0.004 + P.volume * 0.012;
      tmp.copy(p).sub(C0); const rr = tmp.length();
      if (rr < hr) p.copy(C0).addScaledVector(tmp.normalize(), hr);
      else {
        // jangan mencuat seperti pet topi: di atas telinga rambut tetap memeluk kepala
        const maxR = hr + 0.01 + P.volume * 0.05 + P.lift * 0.09 + P.curl * 0.012;
        if (p.y > 1.62 && rr > maxR) { p.copy(C0).addScaledVector(tmp.normalize(), maxR); dir.addScaledVector(tmp, -dir.dot(tmp) * 0.8).normalize(); }
      }
      // jangan menutupi wajah: poni berhenti di alis, sisanya disibak ke samping
      if (p.z > C0.z + 0.03 && p.y < 1.72 && Math.abs(p.x) < 0.11) {
        if (Math.abs(p.x) < 0.088 && p.y < 1.68) {
          if ((P.fringe !== 0 && Math.abs(p.x) < 0.07) || Math.abs(root.x) < 0.065) { pts.push(snapBrow(p)); break; }
          p.x = Math.sign(p.x || root.x || 1) * 0.108; dir.set(Math.sign(p.x) * 0.25, -1, -0.25).normalize();
        }
      }
      pts.push(p);
      // gravitasi & kekakuan
      dir.y -= P.gravity * (0.35 + s / segs) * 0.9 * (1 - P.lift * 0.85);
      dir.normalize();
    }
    while (pts.length < segs + 1) pts.push(pts[pts.length - 1].clone().addScaledVector(dir, 0.0005 * pts.length));
    // keriting & acak
    const t0 = new V3(), b1 = new V3(), b2 = new V3();
    for (let s = 1; s <= segs; s++) {
      const t = s / segs;
      t0.copy(pts[s]).sub(pts[s - 1]).normalize();
      b1.copy(t0).cross(n).normalize(); if (b1.lengthSq() < 0.1) b1.set(1, 0, 0);
      b2.copy(t0).cross(b1).normalize();
      const ang = ph * 6.283 + t * P.curlFreq * 6.283;
      const amp = curlAmt * 0.018 * (0.3 + t) + P.messy * 0.006 * t;
      pts[s].addScaledVector(b1, Math.cos(ang) * amp).addScaledVector(b2, Math.sin(ang) * amp * 0.8);
      pts[s].addScaledVector(n, P.messy * (R() - 0.5) * 0.006 * t);
    }
    // kunci akhir: setelah keriting/acak tetap tidak menutupi mata
    for (let s = 1; s <= segs; s++) {
      const q = pts[s];
      if (q.z > C0.z + 0.03 && q.y < 1.678 && Math.abs(q.x) < 0.088) {
        if (Math.abs(root.x) < 0.07 && root.z > C0.z) snapBrow(q); else q.x = Math.sign(q.x || 1) * 0.1;
      }
    }
    const lenW = clamp(L / 0.12, 0, 1);
    const base = pos.length / 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const p = pts[s];
      d.copy(pts[Math.min(segs, s + 1)]).sub(pts[Math.max(0, s - 1)]).normalize();
      out.copy(p).sub(C0).normalize();
      side.copy(d).cross(out).normalize();
      if (side.lengthSq() < 0.1) side.set(1, 0, 0);
      const w = width * (wide ? 1 : 1 - t * 0.55);
      const nn = out.clone().lerp(n, 0.5).normalize();
      for (const sg of [-1, 1]) {
        pos.push(p.x + side.x * w * 0.5 * sg, p.y + side.y * w * 0.5 * sg, p.z + side.z * w * 0.5 * sg);
        nrm.push(nn.x, nn.y, nn.z);
        uv.push(0.02 + ph * 0.2 + (sg > 0 ? 0.26 : 0), t);
        const sh = 0.82 + R() * 0.3 - (1 - t) * 0.12;
        col.push(sh, sh, sh, 1);
        aT.push(t); aW.push(t * t * lenW); aPh.push(ph * 6.283);
      }
    }
    for (let s = 0; s < segs; s++) { const a = base + s * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  };

  // --- lapisan dasar (topi kulit kepala) dengan garis rambut berbulu
  const capA = [24, 36, 48][lod], capE = [10, 14, 18][lod];
  const capBase = pos.length / 3;
  const grid = [];
  for (let ei = 0; ei <= capE; ei++) {
    const row = [];
    for (let ai = 0; ai <= capA; ai++) {
      const a = (ai / capA) * Math.PI * 2 - Math.PI;
      // rambut depan panjang (poni) → dasar rambut turun menutup dahi supaya tidak bolong di sela poni
      const fr = Math.max(0, Math.cos(a)) ** 2 * clamp((regionLen(P, 0, 0.6) - 0.02) / 0.035, 0, 1) * (P.swept > 0.6 ? 0.3 : 1);
      const hlE = hairline(a) - 0.06 - fr * 0.22;
      const e = lerp(hlE, Math.PI / 2, ei / capE);
      const r = radiusAt(a, e) + 0.009 + Math.min(0.006, regionLen(P, a, e) * 0.04);
      const ce = Math.cos(e);
      const p = new V3(Math.sin(a) * ce * r, Math.sin(e) * r, Math.cos(a) * ce * r).add(C0);
      const n = p.clone().sub(C0).normalize();
      pos.push(p.x, p.y, p.z); nrm.push(n.x, n.y, n.z);
      uv.push(0.51 + (ai / capA) * 0.47, (ei / capE) * 0.98);
      const L = regionLen(P, a, e);
      // tepi: transparan → disaring alphaTest dengan tekstur jadi garis rambut halus; fade → tipis
      const edge = sstep(0, 0.09, e - hlE);
      const thin = clamp(0.85 + L * 6, 0.85, 1);
      col.push(0.8, 0.8, 0.8, edge * thin * (P.strip > 0 ? (regionLen(P, a, e) > 0.01 ? 1 : 0.6) : 1));
      aT.push(0); aW.push(0); aPh.push(0);
      row.push(capBase + ei * (capA + 1) + ai);
    }
    grid.push(row);
  }
  for (let ei = 0; ei < capE; ei++) for (let ai = 0; ai < capA; ai++) {
    const a = grid[ei][ai], b = grid[ei][ai + 1], c = grid[ei + 1][ai], e2 = grid[ei + 1][ai + 1];
    idx.push(a, c, b, b, c, e2);
  }

  // --- helai: titik akar tersebar merata (Fibonacci) di dalam garis rambut
  const golden = Math.PI * (3 - Math.sqrt(5));
  const tries = N * 3;
  let made = 0;
  for (let i = 0; i < tries && made < N; i++) {
    const y = 1 - (i + 0.5) / tries * 1.6; // fokus ke bagian atas bola
    const e = Math.asin(clamp(y, -1, 1));
    const a = ((i * golden) % (Math.PI * 2)) - Math.PI;
    if (e < hairline(a) + 0.02) continue;
    let L = regionLen(P, a, e) * (0.85 + R() * 0.3);
    if (L < 0.012) continue;
    made++;
    const r = radiusAt(a, e) + 0.008;
    const ce = Math.cos(e);
    const n = new V3(Math.sin(a) * ce, Math.sin(e), Math.cos(a) * ce);
    const root = n.clone().multiplyScalar(r).add(C0);
    // arah sisir di bidang singgung
    const comb = new V3(0, -1, 0);
    const front = Math.max(0, Math.cos(a)) * sstep(0.2, 0.9, e);
    comb.z += -P.swept * 1.6 * sstep(0.3, 1.2, e) + front * (1 - P.swept) * 0.7;
    comb.x += P.fringe * front * 1.2;
    // disisir ke belakang: rambut depan naik lalu ke belakang, bukan jatuh ke dahi
    const fa = Math.max(0, Math.cos(a)) * P.swept;
    if (fa > 0) { comb.y += fa * 1.3; comb.z -= fa * 1.6; }
    // rambut depan panjang tanpa poni → disibak ke samping
    if (!P.fringe && P.front > 0.09 && Math.cos(a) > 0.2) comb.x += Math.sign(Math.sin(a) || (R() - 0.5)) * 1.4 * Math.cos(a);
    const px = P.part * 0.6;
    if (Math.abs(P.part) > 0.05 && e > 0.6) comb.x += Math.sign(Math.sin(a) * ce - px * 0.3 || 1) * 0.9;
    comb.addScaledVector(n, -comb.dot(n)).normalize();
    const lift = clamp(P.lift + front * (P.swept > 0.6 ? P.lift * 0.4 : 0), 0, 1) * sstep(0.0, 0.7, e);
    const dir = n.clone().multiplyScalar(lift * 1.2 + 0.08).add(comb.multiplyScalar(1 - lift)).normalize();
    dir.x += (R() - 0.5) * P.messy * 0.6; dir.z += (R() - 0.5) * P.messy * 0.6; dir.normalize();
    const width = (0.017 + P.volume * 0.012) * P.width * (lod === 0 ? 1.5 : lod === 1 ? 1.2 : 1);
    addStrand(root, n, L, dir, width, R(), P.curl, P.width > 1.5);
  }
  // --- cepol di ubun-ubun belakang
  if (P.bun > 0.05) {
    const c = new V3(0, 1.75, -0.055);
    const nb = Math.round([25, 45, 80][lod] * P.bun);
    for (let i = 0; i < nb; i++) {
      const u = R() * 2 - 1, th = R() * 6.283, s = Math.sqrt(1 - u * u);
      const n = new V3(s * Math.cos(th), u * 0.8 + 0.2, s * Math.sin(th) - 0.3).normalize();
      const root = c.clone().addScaledVector(n, 0.022 * P.bun);
      addStrand(root, n, 0.03 + P.bun * 0.02, n.clone().cross(new V3(0, 1, 0)).normalize().lerp(n, 0.3).normalize(), 0.016, R(), 0.9, false);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1));
  g.setAttribute('aW', new THREE.Float32BufferAttribute(aW, 1));
  g.setAttribute('aPh', new THREE.Float32BufferAttribute(aPh, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  g.__shared = true;
  geoCache.set(key, g);
  if (geoCache.size > 120) geoCache.delete(geoCache.keys().next().value);
  return g;
}

// ---------- material (warna akar→ujung, kilau, goyang) ----------
export function hairMaterial(P) {
  const u = { uSway: { value: new V3() }, uTime: { value: 0 }, uWig: { value: 0 }, uC1: { value: new THREE.Color(P.c1) }, uC2: { value: new THREE.Color(P.c2) } };
  const m = new THREE.MeshPhongMaterial({ color: 0xffffff, map: getStrandTex(), vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6, shininess: 12 + P.shine * 40, specular: new THREE.Color(0.01 + P.shine * 0.05, 0.01 + P.shine * 0.045, 0.01 + P.shine * 0.04) });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT; attribute float aW; attribute float aPh; uniform vec3 uSway; uniform float uTime; uniform float uWig; varying float vT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vT = aT;
        transformed += uSway * aW + vec3(sin(uTime * 9.0 + aPh), sin(uTime * 13.0 + aPh * 1.7) * 0.5, cos(uTime * 7.5 + aPh * 1.3)) * uWig * aW;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uC1; uniform vec3 uC2; varying float vT;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= mix(uC1, uC2, smoothstep(0.0, 1.0, vT)) * (0.85 + 0.3 * vT);')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
    sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(normalize(position - vec3(0.0, 1.655, 0.035)), normal, 0.35));');
  };
  m.customProgramCacheKey = () => 'gbl27hair3d';
  m.userData.u = u;
  return m;
}

// ---------- pemasangan ke kepala + fisika pegas ----------
// bone: tulang kepala; skinned: mesh berkerangka (untuk matriks bind). Mengembalikan objek { mesh, update(dt, worldHeadPos) }
function headExtents(geom) {
  if (geom.userData.headExt) return geom.userData.headExt;
  const a = geom.attributes.position; let mx = 0, my = 0, mz = 0;
  for (let i = 0; i < a.count; i++) { const y = a.getY(i); if (y < 1.55) continue; const x = Math.abs(a.getX(i)), z = a.getZ(i); if (y > my) my = y; if (z < mz) mz = z; if (y > 1.6 && y < 1.72 && x > mx) mx = x; }
  return (geom.userData.headExt = { x: mx, y: my, z: mz });
}
export function attachHair(P, bone, skinned, lod, baseGeom) {
  const g = buildHairGeometry(P, lod);
  const sk = skinned.skeleton, bi = sk.bones.indexOf(bone);
  const M = new THREE.Matrix4().multiplyMatrices(sk.boneInverses[bi], skinned.bindMatrix);
  // sesuaikan dengan bentuk kepala pemain ini (morph wajah/kepala)
  if (baseGeom) {
    const b0 = headExtents(baseGeom), b1 = headExtents(skinned.geometry);
    const sy = clamp((b1.y - C0.y) / (b0.y - C0.y), 0.9, 1.4), sz = clamp((C0.z - b1.z) / (C0.z - b0.z), 0.9, 1.4), sx = clamp(b1.x / b0.x, 0.9, 1.4);
    const S = new THREE.Matrix4().makeTranslation(C0.x, C0.y, C0.z).multiply(new THREE.Matrix4().makeScale(sx * 1.02, sy * 1.02, sz * 1.02)).multiply(new THREE.Matrix4().makeTranslation(-C0.x, -C0.y, -C0.z));
    M.multiply(S);
  }
  const mat = hairMaterial(P);
  const mesh = new THREE.Mesh(g, mat);
  mesh.matrixAutoUpdate = false; mesh.matrix.copy(M);
  mesh.frustumCulled = false;
  mesh.name = 'hair3d';
  bone.add(mesh);
  const st = { s: new V3(), v: new V3(), prev: null, pv: new V3(), q: new THREE.Quaternion(), w: new V3(), t: Math.random() * 10 };
  const longF = clamp(Math.max(P.back, P.side, P.top, P.front) / 0.12, 0.15, 1.6);
  const update = (dt, wind) => {
    if (dt <= 0) return;
    bone.getWorldPosition(st.w);
    if (!st.prev) { st.prev = st.w.clone(); }
    const vel = st.w.clone().sub(st.prev).divideScalar(Math.max(dt, 1e-3)); st.prev.copy(st.w);
    if (vel.length() > 30) vel.set(0, 0, 0);
    const spd = vel.length();
    // rambut tertinggal melawan arah gerak + angin
    const tgt = vel.multiplyScalar(-0.012 * longF);
    if (wind) tgt.addScaledVector(wind, 0.004 * longF);
    tgt.clampLength(0, 0.09 * longF);
    const acc = tgt.sub(st.s).multiplyScalar(90).addScaledVector(st.v, -9);
    st.v.addScaledVector(acc, dt); st.s.addScaledVector(st.v, dt);
    st.s.clampLength(0, 0.1 * longF);
    // ke ruang lokal tulang kepala
    bone.getWorldQuaternion(st.q); st.q.invert();
    const ws = bone.getWorldScale(new V3()).x || 1;
    mat.userData.u.uSway.value.copy(st.s).applyQuaternion(st.q).divideScalar(ws);
    st.t += dt; mat.userData.u.uTime.value = st.t;
    mat.userData.u.uWig.value = Math.min(0.006, 0.0008 + spd * 0.0006) * longF;
  };
  return { mesh, update, mat };
}

// ---------- file .gblhair ----------
export function hairFileFromParams(P, meta) { return JSON.stringify({ format: 'gblhair', v: 1, params: normParams(P), ...meta }, null, 1); }
export function _dbgRadius(a, e) { return radiusAt(a, e); }
