// GBL27 — pemain 3D asli: mesh manusia ber-kerangka (skinned), animasi motion-capture,
// variasi wajah/badan (morph), kit HD, rambut, mata 3D. by OSCAR
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { SKIN_TONES, HAIR_COLORS } from '../names.js';

let ASSET = null;
let loading = null;

function fetchBuf(url) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest();
    x.open('GET', url, true);
    x.responseType = 'arraybuffer';
    x.onload = () => (x.status === 200 || x.status === 0) && x.response && x.response.byteLength > 1000 ? res(x.response) : rej(new Error('glb ' + x.status));
    x.onerror = () => rej(new Error('glb net'));
    x.send();
  });
}

export function playerAssetReady() { return !!ASSET; }
export function fanGeometry() { return ASSET ? ASSET.fan : null; }

export function loadPlayerAsset() {
  if (ASSET) return Promise.resolve(ASSET);
  if (loading) return loading;
  loading = fetchBuf('player.glb')
    .then((buf) => new Promise((res, rej) => new GLTFLoader().parse(buf, '', res, rej)))
    .then((g) => {
      const parts = {};
      g.scene.traverse((o) => { if (o.isSkinnedMesh) parts[o.name] = o; });
      const json = g.parser.json;
      const clips = {};
      g.animations.forEach((c, i) => { clips[c.name] = c; c.userData = (json.animations[i] && json.animations[i].extras) || {}; });
      const tex = {};
      const bm = parts.body.material;
      tex.mask = bm.map; tex.skinN = bm.normalMap;
      tex.fabricN = parts.shirt.material.normalMap;
      tex.hair = parts.hair_short.material.map;
      tex.eye = parts.eyes.material.map;
      tex.fabricN.wrapS = tex.fabricN.wrapT = THREE.RepeatWrapping;
      tex.hair.wrapS = tex.hair.wrapT = THREE.RepeatWrapping;
      for (const k in tex) tex[k].anisotropy = 4;
      let fan = null; if (g.scenes[1]) g.scenes[1].traverse((o) => { if (o.isMesh) fan = o.geometry; });
      if (fan) fan.__shared = true;
      ASSET = { gltf: g, parts, clips, tex, fan };
      return ASSET;
    })
    .catch((e) => { console.warn('player.glb gagal dimuat, pakai model cadangan', e); loading = null; throw e; });
  return loading;
}

// ===== tekstur kit HD (UV silinder: u=0/1 depan tengah, u=0.5 punggung, v=0 bahu, v=1 ujung baju) =====
const texCache = new Map();
function kitTexture(kit, num, name, numColor) {
  const key = `${kit.c1}|${kit.c2}|${kit.pat}|${kit.sleeve}|${num}|${name}|${numColor}`;
  if (texCache.has(key)) return texCache.get(key);
  const W = 1024, H = 1024;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const { c1, c2, pat } = kit;
  g.fillStyle = c1; g.fillRect(0, 0, W, H);
  g.fillStyle = c2;
  if (pat === 's') for (let i = 0; i < 12; i++) g.fillRect((i * W) / 12 + W / 48, 0, W / 24, H);
  else if (pat === 'h') for (let i = 0; i < 7; i++) g.fillRect(0, (i * H) / 7 + H / 28, W, H / 14);
  else if (pat === 'v') { g.fillRect(W * 0.25, 0, W * 0.5, H); }
  else if (pat === 'c') { g.fillRect(0, H * 0.28, W, H * 0.12); }
  else if (pat === 'x') {
    g.beginPath(); g.moveTo(W - 90, 0); g.lineTo(W, 0); g.lineTo(W, H * 0.15); g.lineTo(150, H); g.lineTo(40, H); g.lineTo(W - 90, 0); g.fill();
    g.beginPath(); g.moveTo(0, H * 0.15); g.lineTo(90, 0); g.lineTo(0, 0); g.fill();
  }
  // panel samping & kerah
  g.globalAlpha = 0.18; g.fillStyle = '#000'; g.fillRect(W * 0.22, 0, W * 0.06, H); g.fillRect(W * 0.72, 0, W * 0.06, H); g.globalAlpha = 1;
  g.fillStyle = kit.sleeve || c2; g.fillRect(0, 0, W, 16);
  // nama & nomor punggung
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = numColor;
  g.font = 'bold 54px Arial'; g.fillText(String(name || '').toUpperCase().slice(0, 12), W / 2, H * 0.17);
  g.font = '900 300px Arial Black, Arial';
  g.lineWidth = 12; g.strokeStyle = numColor === '#ffffff' ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.35)';
  g.strokeText(String(num), W / 2, H * 0.43); g.fillText(String(num), W / 2, H * 0.43);
  // depan: nomor dada, logo klub, sponsor plesetan
  g.font = 'bold 84px Arial';
  for (const x of [-W * 0.06, W * 0.94]) g.fillText(String(num), x, H * 0.36);
  g.font = 'bold 96px Arial Black, Arial';
  for (const x of [0, W]) g.fillText('GBL27', x, H * 0.5);
  g.beginPath(); g.arc(W * 0.065, H * 0.22, 30, 0, Math.PI * 2); g.fillStyle = numColor; g.fill();
  g.beginPath(); g.arc(W * 0.065, H * 0.22, 21, 0, Math.PI * 2); g.fillStyle = c2 === c1 ? '#ffd400' : c2; g.fill();
  // jahitan halus
  g.globalAlpha = 0.07; g.fillStyle = '#000';
  for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 2);
  g.globalAlpha = 1;
  // ujung baju sedikit gelap (lipatan)
  const gr = g.createLinearGradient(0, H * 0.9, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = gr; g.fillRect(0, H * 0.9, W, H * 0.1);
  const t = new THREE.CanvasTexture(cv);
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.wrapS = THREE.RepeatWrapping;
  texCache.set(key, t);
  if (texCache.size > 80) { const k0 = texCache.keys().next().value; texCache.get(k0).dispose(); texCache.delete(k0); }
  return t;
}

// ===== material =====
const matCache = new Map();
function cached(key, mk) { if (!matCache.has(key)) matCache.set(key, mk()); return matCache.get(key); }

function fabricMat(color, rough = 0.82, rep = 26) {
  return cached('fab' + color + rep, () => {
    const n = ASSET.tex.fabricN.clone(); n.repeat.set(rep, rep); n.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, normalMap: n, normalScale: new THREE.Vector2(0.25, 0.25) });
  });
}

function skinMat(look, gk) {
  const key = `skin|${look.skin}|${look.hair}|${look.hairColor}|${look.beard}|${look.face}|${gk ? 1 : 0}`;
  return cached(key, () => {
    const skin = new THREE.Color(SKIN_TONES[look.skin] ?? SKIN_TONES[2]);
    const hair = new THREE.Color(HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[0]);
    const lip = skin.clone().lerp(new THREE.Color(look.skin < 3 ? '#b05a50' : '#5a3026'), look.skin < 3 ? 0.45 : 0.35);
    const scalp = { 0: 0.85, 1: 0.6, 2: 0.6, 3: 0.6, 4: 0.6, 5: 0.0, 6: 0.35, 7: 0.6, 8: 0.6 }[look.hair] ?? 0.6;
    const m = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.58, metalness: 0, normalMap: ASSET.tex.skinN, normalScale: new THREE.Vector2(0.12, 0.12) });
    const U = {
      uMask: { value: ASSET.tex.mask }, uHair: { value: hair }, uLip: { value: lip },
      uBeard: { value: look.beard === 2 ? 0.92 : look.beard === 1 ? 0.5 : 0.08 }, uScalp: { value: scalp },
      uBrow: { value: 0.85 },
    };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uMask; uniform vec3 uHair; uniform vec3 uLip; uniform float uBeard; uniform float uScalp; uniform float uBrow;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec4 mk = texture2D(uMask, vNormalMapUv);
          diffuseColor.rgb = mix(diffuseColor.rgb, uLip, mk.r * 0.85);
          diffuseColor.rgb = mix(diffuseColor.rgb, uHair * 0.8, clamp(mk.b * uBeard, 0.0, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, uHair, mk.a * uScalp);
          diffuseColor.rgb = mix(diffuseColor.rgb, uHair * 0.7, mk.g * uBrow);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.35, mk.r);');
    };
    m.customProgramCacheKey = () => 'gbl27skin';
    return m;
  });
}

function hairMat(look) {
  return cached('hair' + look.hairColor, () => new THREE.MeshStandardMaterial({ color: new THREE.Color(HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[0]).multiplyScalar(1.15), map: ASSET.tex.hair, roughness: 0.55, metalness: 0 }));
}

const HAIR_MESH = { 0: null, 1: 'hair_short', 2: 'hair_medium', 3: 'hair_afro', 4: 'hair_long', 5: null, 6: 'hair_mohawk', 7: 'hair_long', 8: 'hair_curly' };

// ===== geometri per pemain (morph dipanggang di CPU, atribut lain dipakai bersama) =====
const geoCache = new Map();
function bakedGeo(src, w, key) {
  const k = src.name + key;
  if (geoCache.has(k)) return geoCache.get(k);
  const g0 = src.geometry;
  const g = new THREE.BufferGeometry();
  for (const a in g0.attributes) if (a !== 'position') g.setAttribute(a, g0.attributes[a]);
  g.setIndex(g0.index);
  const base = g0.attributes.position.array;
  const pos = new Float32Array(base);
  const ma = g0.morphAttributes.position || [];
  for (let m = 0; m < ma.length; m++) {
    const wt = w[m]; if (!wt) continue;
    const d = ma[m].array;
    for (let i = 0; i < pos.length; i++) pos[i] += d[i] * wt;
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.7);
  g.__shared = true;
  geoCache.set(k, g);
  if (geoCache.size > 600) { const k0 = geoCache.keys().next().value; geoCache.delete(k0); }
  return g;
}

const ASIAN = ['JPN', 'KOR', 'CHN', 'IDN', 'THA', 'VIE', 'MAS', 'UZB'];
function morphWeights(p) {
  const L = p.look || {};
  const sk = L.skin ?? 2;
  const h = ((p.id || p.name || '').toString().split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7) >>> 0) / 4294967296;
  let afr = Math.max(0, (sk - 3) / 2) * 0.9;
  let asi = ASIAN.includes(p.pool) ? 0.75 + h * 0.25 : 0;
  let cau = Math.max(0, 1 - afr - asi);
  // urutan morph: afr, asi, cau, muscle, slim
  return [afr - 1 / 3, asi - 1 / 3, cau - 1 / 3, ((L.face || 0) % 2) * 0.6 + h * 0.4, ((L.face || 0) >> 1) * 0.5 + (1 - h) * 0.3];
}

// ===== animasi =====
const LOCO = [['idle', 0], ['walk', 1.5], ['jog', 3.7], ['run', 5.6], ['sprint', 7.6]];
const lerpK = (cur, tgt, k, dt) => cur + (tgt - cur) * (1 - Math.exp(-k * dt));
const _q = new THREE.Quaternion(), _e = new THREE.Euler();

let blobGeo = null;

export class Player3D {
  constructor(p, kit, opts = {}) {
    const A = ASSET;
    this.p = p;
    this.root = new THREE.Group();
    const s = (p.height || 180) / 180;
    this.scale = s;
    this.root.scale.setScalar(s);
    const model = SkeletonUtils.clone(A.gltf.scene);
    model.scale.setScalar(1.8 / 1.767);
    this.root.add(model);
    this.model = model;
    const isGK = !!opts.gk;
    const look = p.look || { skin: 2, hair: 1, hairColor: 0, beard: 0, face: 0 };
    const w = morphWeights(p);
    const wkey = w.map((x) => x.toFixed(2)).join(',');
    const numColor = kit.numColor || '#ffffff';
    const lastName = String(p.name || '').split('. ').pop();
    const mats = {
      body: skinMat(look, isGK),
      shirt: cached(`shirt|${kit.c1}|${kit.c2}|${kit.pat}|${kit.sleeve}|${p.num}|${lastName}|${numColor}`, () => {
        const n = A.tex.fabricN.clone(); n.repeat.set(30, 30); n.needsUpdate = true;
        return new THREE.MeshStandardMaterial({ map: kitTexture(kit, p.num, lastName, numColor), roughness: 0.8, metalness: 0, normalMap: n, normalScale: new THREE.Vector2(0.25, 0.25) });
      }),
      sleeves: fabricMat(isGK ? kit.c1 : (kit.sleeve || kit.c1)),
      shorts: fabricMat(kit.shorts || '#ffffff'),
      socks: fabricMat(kit.socks || kit.c1, 0.9, 40),
      boots: cached('boot' + (p.num || 0) % 6, () => new THREE.MeshStandardMaterial({ color: ['#111111', '#f5f5f5', '#ff3d00', '#00b8d4', '#ffd600', '#aa00ff'][(p.num || 0) % 6], roughness: 0.32, metalness: 0.05 })),
      eyes: cached('eyes', () => new THREE.MeshStandardMaterial({ map: A.tex.eye, roughness: 0.08, metalness: 0 })),
      hair: hairMat(look),
    };
    const hairName = HAIR_MESH[look.hair] ?? 'hair_short';
    this.meshes = [];
    this.bones = {};
    const remove = [];
    model.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
      if (!o.isSkinnedMesh) return;
      if (o.name.startsWith('hair_') && o.name !== hairName) { remove.push(o); return; }
      const srcMesh = A.parts[o.name];
      o.geometry = bakedGeo(srcMesh, w, wkey);
      o.morphTargetInfluences = undefined; o.morphTargetDictionary = undefined;
      o.material = o.name.startsWith('hair_') ? mats.hair : mats[o.name] || mats.body;
      o.frustumCulled = true;
      this.meshes.push(o);
    });
    for (const o of remove) o.parent.remove(o);
    if (opts.blob) {
      if (!blobGeo) { blobGeo = new THREE.CircleGeometry(0.42, 20); blobGeo.rotateX(-Math.PI / 2); }
      const b = new THREE.Mesh(blobGeo, opts.blob); b.position.y = 0.012; b.renderOrder = 1; this.root.add(b); this.blob = b;
    }
    // animasi
    this.mixer = new THREE.AnimationMixer(model);
    this.loco = LOCO.map(([n, spd]) => {
      const c = A.clips[n];
      const a = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); a.timeScale = 0;
      return { n, spd, a, dur: c.duration, w: 0 };
    });
    // set dribel: menggantikan jog/run saat menguasai bola
    this.drib = {};
    for (const [n, alt] of [['jog', 'dribble'], ['run', 'dribblefast']]) {
      const c = A.clips[alt]; if (!c) continue;
      const a = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); a.timeScale = 0;
      this.drib[n] = { a, dur: c.duration };
    }
    this.ballW = 0;
    this.gkIdle = this.mixer.clipAction(A.clips.gkidle); this.gkIdle.play(); this.gkIdle.setEffectiveWeight(0); this.gkIdle.timeScale = 0;
    this.gkW = 0;
    this.phase = Math.random(); this.idleT = Math.random() * 2;
    this.facing = 0; this.speed = 0; this.action = null; this.actionT = 0; this.one = null;
    this.lean = 0; this.leanX = 0; this.prevSpeed = 0; this.accel = 0;
    this.proc = 0; // bobot overlay prosedural
    this.isGK = isGK;
  }

  setShadow(on) { for (const m of this.meshes) m.castShadow = on; }

  play(action, dur = 0.5, opts = {}) {
    this.action = action; this.actionT = 0; this.actionDur = dur; this.actionOpts = opts;
    const A = ASSET.clips;
    let clip = null, start = 0, ts = 1, len = dur;
    if (action === 'kick') {
      const shot = dur >= 0.42;
      clip = shot ? (Math.random() < 0.5 ? A.kick : A.kick2) : A.pass;
      const hit = clip.userData.hit || 0.9;
      ts = shot ? 1.35 : 1.5;
      start = Math.max(0, hit - 0.16 * ts);
      len = Math.min(clip.duration - start, 0.75 * ts) / ts;
    } else if (action === 'header' && A.header) {
      clip = A.header; ts = 1.25; start = 0; len = Math.min(dur * 1.6, clip.duration / ts);
    } else if (action === 'wave' && A.wave) {
      clip = A.wave; ts = 1; start = 0; len = Math.min(dur, clip.duration);
    } else if (action === 'highfive' && A.highfive) {
      clip = A.highfive; ts = 1.1; start = 0; len = Math.min(dur, clip.duration / ts);
    } else if (action === 'header') {
      clip = A.jump; ts = 1.4; start = Math.max(0, (clip.userData.peak || 1) - 0.45); len = 0.85 / ts * 1.4;
    } else if (action === 'celebrate') {
      clip = A.celebrate; ts = 1; start = 0; len = dur;
    } else if (action === 'fall') {
      clip = A.stumble; ts = 1.2; start = 0.2; len = dur;
    }
    if (this.one) { this.one.a.fadeOut(0.12); this.one = null; }
    if (clip) {
      const a = this.mixer.clipAction(clip);
      a.reset(); a.setLoop(action === 'celebrate' ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true;
      a.time = start; a.timeScale = ts; a.setEffectiveWeight(1); a.fadeIn(0.1); a.play();
      this.one = { a, end: len };
    }
  }

  update(dt, vel, facingTarget, wind, mode = 'play') {
    const spd = Math.hypot(vel.x, vel.z);
    this.speed = lerpK(this.speed, spd, 8, dt);
    const s = this.speed;
    let df = facingTarget - this.facing;
    while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
    const turnRate = 9 + (8 - Math.min(8, s));
    const step = Math.sign(df) * Math.min(Math.abs(df), turnRate * dt);
    this.facing += step;
    const angVel = step / Math.max(dt, 1e-4);
    this.root.rotation.order = 'YXZ';
    this.root.rotation.y = this.facing;
    const acc = (s - this.prevSpeed) / Math.max(dt, 1e-4); this.prevSpeed = s;
    this.accel = lerpK(this.accel, acc, 5, dt);
    // arah lari relatif badan (mundur/ke samping → langkah lebih pendek)
    const fwd = spd > 0.1 ? (vel.x * Math.sin(this.facing) + vel.z * Math.cos(this.facing)) / spd : 1;
    const back = fwd < -0.3;

    // --- bobot lokomotif
    const L = this.loco;
    const sv = Math.min(s, 8.5);
    let i = 0; while (i < L.length - 2 && sv > L[i + 1].spd) i++;
    const a0 = L[i], a1 = L[i + 1];
    const t = Math.max(0, Math.min(1, (sv - a0.spd) / (a1.spd - a0.spd)));
    for (const l of L) l.w = 0;
    a0.w = 1 - t; a1.w = t;
    // fase sinkron (siklus/detik)
    let cps = 0, wsum = 0;
    for (const l of L) if (l.w > 0 && l.n !== 'idle') { cps += l.w * (sv / l.spd) / l.dur; wsum += l.w; }
    if (wsum > 0) cps /= wsum; else cps = 0;
    if (L[1].w > 0 && sv < L[1].spd) cps = Math.max(cps, (1 / L[1].dur) * 0.6);
    this.phase = (this.phase + cps * dt * (back ? -1 : 1) + 1) % 1;
    this.idleT += dt;
    // aksi satu-kali
    let oneW = 0;
    if (!this.action && this.one) { this.one.a.stop(); this.one = null; }
    if (this.action) {
      this.actionT += dt;
      if (this.one) {
        const rem = this.one.end - this.actionT;
        oneW = Math.min(1, this.actionT / 0.1, Math.max(0, rem / 0.18));
        this.one.a.setEffectiveWeight(oneW);
        if (rem <= 0) { this.one.a.stop(); this.one = null; this.action = null; }
      } else if (this.actionT >= this.actionDur) this.action = null;
    }
    const gkTgt = mode === 'gkready' && s < 1 ? 1 : 0;
    this.gkW = lerpK(this.gkW, gkTgt, 6, dt);
    const locoScale = 1 - oneW;
    this.ballW = lerpK(this.ballW, mode === 'ball' ? 1 : 0, 6, dt);
    for (const l of L) {
      const D = this.drib[l.n];
      const bw = D ? this.ballW : 0;
      l.a.setEffectiveWeight(l.w * locoScale * (1 - this.gkW) * (1 - bw));
      l.a.time = l.n === 'idle' ? this.idleT % l.dur : this.phase * l.dur;
      if (D) { D.a.setEffectiveWeight(l.w * locoScale * (1 - this.gkW) * bw); D.a.time = this.phase * D.dur; }
    }
    this.gkIdle.setEffectiveWeight(this.gkW * locoScale);
    this.gkIdle.time = this.idleT % this.gkIdle.getClip().duration;
    this.mixer.update(dt);

    // --- condong badan (belok & akselerasi)
    const leanT = Math.max(-0.35, Math.min(0.35, -angVel * Math.min(s, 8) * 0.012));
    this.lean = lerpK(this.lean, leanT, 6, dt);
    this.leanX = lerpK(this.leanX, Math.max(-0.12, Math.min(0.18, this.accel * 0.025)), 4, dt);
    this.root.rotation.z = this.lean;
    this.root.rotation.x = this.leanX;
    this.root.position.y = 0;

    // --- overlay prosedural untuk aksi tanpa mocap
    this.procedural(dt);
  }

  rot(bone, x, y, z, w) {
    const b = this.bones[bone]; if (!b || w <= 0) return;
    _q.setFromEuler(_e.set(x * w, y * w, z * w));
    b.quaternion.multiply(_q);
  }

  procedural(dt) {
    const a = this.action; if (!a || this.one) { this.model.position.set(0, 0, 0); this.model.rotation.set(0, 0, 0); return; }
    const u = Math.min(1, this.actionT / Math.max(0.05, this.actionDur));
    const env = Math.min(1, u * 6, (1 - u) * 5 + 0.0001);
    const o = this.actionOpts || {};
    const m = this.model;
    m.position.set(0, 0, 0); m.rotation.set(0, 0, 0);
    if (a === 'dive') {
      const dir = o.dir || 1;
      const k = Math.min(1, u * 2.2);
      m.rotation.z = -dir * 1.35 * k * env;
      m.position.x = dir * 0.9 * k * env; m.position.y = Math.sin(Math.min(1, u * 1.6) * Math.PI) * 0.55 * env;
      this.rot('upperarm01L', 0, 0, 2.2, env); this.rot('upperarm01R', 0, 0, -2.2, env);
      this.rot('upperleg01L', 0.2, 0, 0.3 * dir, env); this.rot('upperleg01R', 0.2, 0, 0.3 * dir, env);
    } else if (a === 'slide') {
      const k = env;
      m.position.y = -0.55 * k; m.rotation.x = -0.75 * k;
      this.rot('upperleg01R', -1.1, 0, 0, k); this.rot('upperleg01L', -0.5, 0, 0, k);
      this.rot('lowerleg01L', 1.4, 0, 0, k); this.rot('lowerleg01R', 0.2, 0, 0, k);
      this.rot('upperarm01L', 0, 0, 0.7, k); this.rot('upperarm01R', 0, 0, -0.7, k);
    } else if (a === 'throw') {
      const up = u < 0.55 ? 1 : 1 - (u - 0.55) / 0.45 * 0.6;
      this.rot('upperarm01L', -2.6 * up, 0, -0.5, env); this.rot('upperarm01R', -2.6 * up, 0, 0.5, env);
      this.rot('lowerarm01L', -1.0, 0, 0, env * (u < 0.55 ? 1 : 0.3)); this.rot('lowerarm01R', -1.0, 0, 0, env * (u < 0.55 ? 1 : 0.3));
      this.rot('spine03', u < 0.55 ? -0.25 : 0.25, 0, 0, env);
    } else if (a === 'catch') {
      this.rot('upperarm01L', -1.3, 0, -0.5, env); this.rot('upperarm01R', -1.3, 0, 0.5, env);
      this.rot('lowerarm01L', -0.6, 0, 0, env); this.rot('lowerarm01R', -0.6, 0, 0, env);
      this.rot('spine03', 0.25, 0, 0, env);
    } else if (a === 'trap') {
      this.rot(o.foot === 'L' ? 'upperleg01L' : 'upperleg01R', -0.45, 0, 0, env);
      this.rot(o.foot === 'L' ? 'lowerleg01L' : 'lowerleg01R', 0.5, 0, 0, env);
    }
  }
}
