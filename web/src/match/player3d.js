// GBL27 — pemain 3D asli: mesh manusia ber-kerangka (skinned), animasi motion-capture,
// variasi wajah/badan (morph), kit HD, rambut, mata 3D. by OSCAR
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { SKIN_TONES, HAIR_COLORS } from '../names.js';
import { customTex, onTexReady, hair3DParams } from '../custom.js';
import { attachHair, initHeadShape, STYLE_TO_PRESET, normParams } from '../hair3d.js';
import { MeshoptSimplifier } from 'meshoptimizer/meshopt_simplifier.module.js';

// ===== LOD: mesh disederhanakan untuk HP kentang (0 = ringan, 1 = sedang, 2 = penuh) =====
let LOD = 2;
export function setPlayerLOD(l) { LOD = l; }
const LOD_RATIO = {
  0: { body: 0.16, shirt: 0.35, sleeves: 0.45, shorts: 0.4, socks: 0.35, boots: 0.12, eyes: 0.4, hair: 0.45 },
  1: { body: 0.38, shirt: 0.65, sleeves: 0.7, shorts: 0.7, socks: 0.6, boots: 0.3, eyes: 0.7, hair: 0.75 },
};
const lodCache = new Map();
let simpReady = false;
MeshoptSimplifier.ready.then(() => { simpReady = true; }, () => {});
function lodIndex(src, level) {
  const g = src.geometry;
  if (level >= 2 || !simpReady || !g.index) return g.index;
  const k = src.name + '|' + level;
  if (lodCache.has(k)) return lodCache.get(k);
  let out = g.index;
  try {
    const R = LOD_RATIO[level];
    const ratio = R[src.name.startsWith('hair_') ? 'hair' : src.name] ?? 0.5;
    const idx = new Uint32Array(g.index.array);
    const pos = g.attributes.position.array;
    const target = Math.max(36, Math.floor((idx.length / 3) * ratio) * 3);
    const [res] = MeshoptSimplifier.simplify(idx, pos instanceof Float32Array ? pos : new Float32Array(pos), 3, target, level === 0 ? 0.06 : 0.03);
    if (res.length >= 36) out = new THREE.BufferAttribute(res.length < 65536 * 3 && pos.length / 3 < 65536 ? new Uint16Array(res) : res, 1);
  } catch (e) { console.warn('lod', e); }
  lodCache.set(k, out);
  return out;
}

let ASSET = null;
let loading = null;

let progressCb = null;
function fetchBuf(url) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest();
    x.open('GET', url, true);
    x.onprogress = (e) => { if (progressCb) progressCb(e.total ? e.loaded / e.total : Math.min(0.95, e.loaded / 12.5e6)); };
    x.responseType = 'arraybuffer';
    x.onload = () => (x.status === 200 || x.status === 0) && x.response && x.response.byteLength > 1000 ? res(x.response) : rej(new Error('glb ' + x.status));
    x.onerror = () => rej(new Error('glb net'));
    x.send();
  });
}

export function playerAssetReady() { return !!ASSET; }
export function fanGeometry() { return ASSET ? ASSET.fan : null; }

export function loadPlayerAsset(onProgress) {
  if (onProgress) progressCb = onProgress;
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
export function kitTexture(kit, num, name, numColor) {
  const key = `${kit.c1}|${kit.c2}|${kit.pat}|${kit.sleeve}|${num}|${name}|${numColor}|${kit.style || ''}`;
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
  if (kit.style === 'suit' || kit.style === 'track' || kit.style === 'bib' || kit.style === 'tee') {
    // jas (kemeja + dasi di depan), jaket latihan, rompi latihan, kaos polos
    if (kit.style === 'suit') {
      for (const x0 of [0, W]) {
        g.fillStyle = '#f2f2f2'; g.beginPath(); g.moveTo(x0 - 70, 0); g.lineTo(x0 + 70, 0); g.lineTo(x0, H * 0.42); g.fill();
        g.fillStyle = kit.c2; g.beginPath(); g.moveTo(x0 - 14, 20); g.lineTo(x0 + 14, 20); g.lineTo(x0 + 20, H * 0.36); g.lineTo(x0, H * 0.42); g.lineTo(x0 - 20, H * 0.36); g.fill();
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x0 - 3, H * 0.42, 6, H * 0.58);
      }
    } else if (kit.style === 'track') {
      g.fillStyle = kit.c2; g.fillRect(W * 0.3, 0, W * 0.05, H); g.fillRect(W * 0.65, 0, W * 0.05, H);
      g.fillStyle = 'rgba(255,255,255,0.7)'; for (const x0 of [2, W - 2]) g.fillRect(x0 - 3, 0, 6, H);
      g.beginPath(); g.arc(W * 0.07, H * 0.2, 22, 0, Math.PI * 2); g.fillStyle = kit.c2; g.fill();
    } else if (kit.style === 'bib') {
      g.globalAlpha = 0.18; g.fillStyle = '#000';
      for (let y = 0; y < H; y += 10) for (let x = (y / 10) % 2 * 5; x < W; x += 10) g.fillRect(x, y, 3, 3);
      g.globalAlpha = 1;
    }
    g.globalAlpha = 0.07; g.fillStyle = '#000'; for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 2); g.globalAlpha = 1;
    const tt = new THREE.CanvasTexture(cv); tt.flipY = false; tt.colorSpace = THREE.SRGBColorSpace; tt.anisotropy = 8; tt.wrapS = THREE.RepeatWrapping;
    texCache.set(key, tt);
    return tt;
  }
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

// titik acuan pose-ikat (meter): mata ±0.030 @y1.6476, mulut y1.5767 z0.1526
const FACE_GLSL = `
  vec2 faceUV(vec3 p) { return vec2(0.5 + p.x * 6.04, 0.315 + (1.6476 - p.y) * 5.63); }
`;
let whiteTex = null;
function white() { if (!whiteTex) { whiteTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); whiteTex.needsUpdate = true; } return whiteTex; }

function skinMat(look, gk, unique) {
  const key = `skin|${look.skin}|${look.hair}|${look.hairColor}|${look.beard}|${look.face}|${gk ? 1 : 0}|${look.faceImg || ''}|${look.skinImg || ''}|${look.hairImg || ''}`;
  const make = () => {
    const skin = new THREE.Color(SKIN_TONES[look.skin] ?? SKIN_TONES[2]);
    const hair = new THREE.Color(HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[0]);
    const lip = skin.clone().lerp(new THREE.Color(look.skin < 3 ? '#b05a50' : '#5a3026'), look.skin < 3 ? 0.45 : 0.35);
    const scalp = { 0: 0.85, 1: 0.6, 2: 0.6, 3: 0.6, 4: 0.6, 5: 0.0, 6: 0.35, 7: 0.6, 8: 0.6 }[look.hair] ?? 0.6;
    const m = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.58, metalness: 0, normalMap: ASSET.tex.skinN, normalScale: new THREE.Vector2(0.12, 0.12) });
    const faceT = customTex(look.faceImg), skinT = customTex(look.skinImg), hairT = customTex(look.hairImg);
    const U = {
      uMask: { value: ASSET.tex.mask }, uHair: { value: hair }, uLip: { value: lip },
      uBeard: { value: look.beard === 2 ? 0.92 : look.beard === 1 ? 0.5 : 0.08 }, uScalp: { value: scalp },
      uBrow: { value: 0.85 }, uJaw: { value: 0 },
      uFace: { value: faceT || white() }, uFaceOn: { value: faceT ? 1 : 0 },
      uSkinT: { value: skinT || white() }, uSkinOn: { value: skinT ? 1 : 0 },
      uPants: { value: new THREE.Color(0x222222) }, uPantsOn: { value: 0 },
    };
    m.userData.U = U;
    // warna kulit badan menyesuaikan foto wajah / tekstur kulit
    const tone = faceT || skinT;
    if (tone) onTexReady(tone, (t) => { if (t.userData.avg) { m.color.copy(t.userData.avg); U.uLip.value = t.userData.avg.clone().lerp(new THREE.Color('#a85048'), 0.35); } });
    if (hairT) onTexReady(hairT, (t) => { if (t.userData.avg) U.uHair.value = t.userData.avg.clone().multiplyScalar(0.8); });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uJaw; attribute vec3 pos0; varying vec3 vBP; varying vec3 vBN;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vBP = pos0; vBN = normal;
          {
            float jw = smoothstep(1.5795, 1.5740, pos0.y) * smoothstep(1.500, 1.535, pos0.y) * smoothstep(0.035, 0.075, pos0.z) * smoothstep(0.08, 0.06, abs(pos0.x));
            float ja = uJaw * 0.11 * jw;
            vec3 pv = vec3(0.0, 1.615, 0.055);
            vec3 r = transformed - pv; float c = cos(ja), s = sin(ja);
            transformed = pv + vec3(r.x, r.y * c - r.z * s, r.y * s + r.z * c);
          }`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform sampler2D uMask; uniform vec3 uHair; uniform vec3 uLip; uniform float uBeard; uniform float uScalp; uniform float uBrow;
          uniform sampler2D uFace; uniform float uFaceOn; uniform sampler2D uSkinT; uniform float uSkinOn; uniform vec3 uPants; uniform float uPantsOn;
          varying vec3 vBP; varying vec3 vBN;` + FACE_GLSL)
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec4 mk = texture2D(uMask, vNormalMapUv);
          float fw = 0.0;
          if (uFaceOn > 0.5) {
            vec2 fuv = faceUV(vBP);
            fw = smoothstep(0.05, 0.4, normalize(vBN).z) * smoothstep(0.5, 0.41, abs(fuv.x - 0.5)) * smoothstep(-0.02, 0.07, fuv.y) * smoothstep(1.0, 0.9, fuv.y) * step(0.0, vBP.z) * step(1.49, vBP.y);
          }
          float nf = 1.0 - fw;
          diffuseColor.rgb = mix(diffuseColor.rgb, uLip, mk.r * 0.85 * nf);
          diffuseColor.rgb = mix(diffuseColor.rgb, uHair * 0.8, clamp(mk.b * uBeard * nf, 0.0, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, uHair, mk.a * uScalp * (1.0 - fw * 0.85));
          diffuseColor.rgb = mix(diffuseColor.rgb, uHair * 0.7, mk.g * uBrow * nf);
          if (uSkinOn > 0.5) {
            vec3 p = vec3(abs(vBP.x), vBP.y, vBP.z);
            vec3 A = vec3(0.17, 1.425, 0.018), B = vec3(0.352, 1.216, 0.016), C = vec3(0.49, 1.08, 0.215);
            vec3 ab = B - A, bc = C - B;
            float L1 = length(ab), L2 = length(bc);
            float t1 = clamp(dot(p - A, ab) / (L1 * L1), 0.0, 1.0), t2 = clamp(dot(p - B, bc) / (L2 * L2), 0.0, 1.0);
            vec3 q1 = A + ab * t1, q2 = B + bc * t2;
            float d1 = length(p - q1), d2 = length(p - q2);
            bool s1 = d1 < d2;
            vec3 ax = normalize(s1 ? ab : bc); vec3 rel = p - (s1 ? q1 : q2);
            vec3 rf = normalize(cross(ax, vec3(0.0, 0.0, 1.0))); vec3 rf2 = cross(ax, rf);
            float ang = atan(dot(rel, rf2), dot(rel, rf)) * sign(vBP.x + 1e-5);
            float along = (s1 ? t1 * L1 : L1 + t2 * L2) / (L1 + L2);
            float aw = smoothstep(0.08, 0.065, min(d1, d2)) * step(0.16, p.x);
            vec3 ac = texture2D(uSkinT, vec2(0.417 + 0.176 * (ang / 6.2832 + 0.5), 0.02 + along * 0.96)).rgb;
            diffuseColor.rgb = mix(diffuseColor.rgb, ac, aw);
          }
          if (uFaceOn > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uFace, faceUV(vBP)).rgb, fw);
          if (uPantsOn > 0.5 && vBP.y < 0.93 && vBP.y > 0.085) diffuseColor.rgb = uPants;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.35, mk.r);');
    };
    m.customProgramCacheKey = () => 'gbl27skin2';
    return m;
  };
  return unique ? make() : cached(key, make);
}

// mata: proyeksi foto wajah bila ada
function eyeMat(look) {
  const faceT = customTex(look.faceImg);
  if (!faceT) return cached('eyes', () => new THREE.MeshStandardMaterial({ map: ASSET.tex.eye, roughness: 0.08, metalness: 0 }));
  return cached('eyesF' + look.faceImg, () => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uFace = { value: faceT };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 pos0; varying vec3 vBP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBP = pos0;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uFace; varying vec3 vBP;' + FACE_GLSL)
        .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = texture2D(uFace, faceUV(vBP)).rgb;');
    };
    m.customProgramCacheKey = () => 'gbl27eyeF';
    return m;
  });
}

function hairMat(look) {
  const hairT = customTex(look.hairImg);
  if (!hairT) return cached('hair' + look.hairColor, () => new THREE.MeshStandardMaterial({ color: new THREE.Color(HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[0]).multiplyScalar(1.15), map: ASSET.tex.hair, roughness: 0.55, metalness: 0 }));
  // tekstur upload: proyeksi 3 arah (atas / samping / depan) dari satu gambar
  return cached('hairT' + look.hairImg, () => {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, alphaTest: 0.35, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uHT = { value: hairT };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 pos0; varying vec3 vBP; varying vec3 vBN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBP = pos0; vBN = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uHT; varying vec3 vBP; varying vec3 vBN;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec3 hn = abs(normalize(vBN)); hn = hn * hn * hn * hn; hn /= (hn.x + hn.y + hn.z);
          vec3 r = vBP - vec3(0.0, 1.66, 0.045);
          vec2 ut = vec2(mix(0.008, 0.477, clamp(r.x / 0.22 + 0.5, 0.0, 1.0)), mix(0.004, 0.6, clamp(0.5 - r.z / 0.25, 0.0, 1.0)));
          vec2 us = vec2(mix(0.5, 0.995, clamp(0.5 - r.z / 0.26, 0.0, 1.0)), mix(0.0, 0.53, clamp((1.80 - vBP.y) / 0.26, 0.0, 1.0)));
          vec2 uf = vec2(mix(0.0, 0.56, clamp(r.x / 0.23 + 0.5, 0.0, 1.0)), mix(0.615, 0.995, clamp((1.80 - vBP.y) / 0.25, 0.0, 1.0)));
          vec4 hc = texture2D(uHT, ut) * hn.y + texture2D(uHT, us) * hn.x + texture2D(uHT, uf) * hn.z;
          diffuseColor *= hc;`);
    };
    m.customProgramCacheKey = () => 'gbl27hairT';
    return m;
  });
}

const HAIR_MESH = { 0: null, 1: 'hair_short', 2: 'hair_medium', 3: 'hair_afro', 4: 'hair_long', 5: null, 6: 'hair_mohawk', 7: 'hair_long', 8: 'hair_curly' };

// ===== geometri per pemain (morph dipanggang di CPU, atribut lain dipakai bersama) =====
const geoCache = new Map();
function bakedGeo(src, w, key, level = 2) {
  const k = src.name + key + '|' + level;
  if (geoCache.has(k)) return geoCache.get(k);
  const g0 = src.geometry;
  const g = new THREE.BufferGeometry();
  for (const a in g0.attributes) if (a !== 'position') g.setAttribute(a, g0.attributes[a]);
  g.setIndex(lodIndex(src, level));
  const base = g0.attributes.position.array;
  const pos = new Float32Array(base);
  const ma = g0.morphAttributes.position || [];
  for (let m = 0; m < ma.length; m++) {
    const wt = w[m]; if (!wt) continue;
    const d = ma[m].array;
    for (let i = 0; i < pos.length; i++) pos[i] += d[i] * wt;
  }
  // dada/perut jangan terlalu membusung: ratakan sedikit bagian depan torso
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    if (z <= 0.02 || y < 0.98 || y > 1.5 || Math.abs(x) > 0.2) continue;
    const wy = Math.min(1, (y - 0.98) / 0.1, (1.5 - y) / 0.08), wx = Math.min(1, (0.2 - Math.abs(x)) / 0.06);
    const k = 0.3 * Math.max(0, wy) * Math.max(0, wx);
    pos[i + 2] = z - (z - 0.02) * k;
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('pos0', g0.attributes.position);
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
  return [afr - 1 / 3, asi - 1 / 3, cau - 1 / 3, ((L.face || 0) % 2) * 0.3 + h * 0.2, ((L.face || 0) >> 1) * 0.5 + (1 - h) * 0.3 + 0.15];
}

// ===== animasi =====
const LOCO = [['idle', 0], ['walk', 1.5], ['jog', 3.7], ['run', 5.6], ['sprint', 7.6]];
const POSTURE = [];
const lerpK = (cur, tgt, k, dt) => cur + (tgt - cur) * (1 - Math.exp(-k * dt));
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion(), _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const CHILD = {};
for (const sd of ['L', 'R']) Object.assign(CHILD, { ['upperarm01' + sd]: 'lowerarm01' + sd, ['lowerarm01' + sd]: 'wrist' + sd, ['upperleg01' + sd]: 'lowerleg01' + sd, ['lowerleg01' + sd]: 'foot' + sd });
Object.assign(CHILD, { spine01: 'neck01', neck01: 'head', spine03: 'spine02' });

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
      body: skinMat(look, isGK, !!(opts.talk || kit.pants)),
      shirt: cached(`shirt|${kit.c1}|${kit.c2}|${kit.pat}|${kit.sleeve}|${p.num}|${lastName}|${numColor}|${kit.style || ''}`, () => {
        const n = A.tex.fabricN.clone(); n.repeat.set(30, 30); n.needsUpdate = true;
        return new THREE.MeshStandardMaterial({ map: kitTexture(kit, p.num, lastName, numColor), roughness: 0.8, metalness: 0, normalMap: n, normalScale: new THREE.Vector2(0.25, 0.25) });
      }),
      sleeves: fabricMat(isGK ? kit.c1 : (kit.sleeve || kit.c1)),
      shorts: fabricMat(kit.shorts || '#ffffff'),
      socks: fabricMat(kit.socks || kit.c1, 0.9, 40),
      boots: cached('boot' + (kit.boots || (p.num || 0) % 6), () => new THREE.MeshStandardMaterial({ color: kit.boots || ['#111111', '#f5f5f5', '#ff3d00', '#00b8d4', '#ffd600', '#aa00ff'][(p.num || 0) % 6], roughness: 0.32, metalness: 0.05 })),
      eyes: eyeMat(look),
      hair: hairMat(look),
    };
    // rambut 3D prosedural (bergoyang) — preset dari gaya lama atau file .gblhair
    const hc = HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[0];
    const tip = '#' + new THREE.Color(hc).lerp(new THREE.Color('#c8a070'), 0.12).getHexString();
    const h3 = look.hairParams ? normParams(look.hairParams) : look.hair3d ? hair3DParams(look.hair3d, [hc, tip]) : (STYLE_TO_PRESET[look.hair ?? 1] ? hair3DParams('hp:' + STYLE_TO_PRESET[look.hair ?? 1], [hc, tip]) : null);
    const hairName = h3 ? '__none__' : look.hairImg && !HAIR_MESH[look.hair] ? 'hair_short' : (HAIR_MESH[look.hair] ?? '__none__');
    this.meshes = [];
    this.bones = {};
    const remove = [];
    model.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
      if (!o.isSkinnedMesh) return;
      if (o.name.startsWith('hair_') && o.name !== hairName) { remove.push(o); return; }
      const srcMesh = A.parts[o.name];
      o.geometry = bakedGeo(srcMesh, w, wkey, opts.lod ?? LOD);
      o.morphTargetInfluences = undefined; o.morphTargetDictionary = undefined;
      o.material = o.name.startsWith('hair_') ? mats.hair : mats[o.name] || mats.body;
      o.frustumCulled = true;
      this.meshes.push(o);
    });
    for (const o of remove) o.parent.remove(o);
    this.hair = null;
    if (h3 && this.bones.head) {
      const body = this.meshes.find((o) => o.name === 'body');
      if (body) { initHeadShape(A.parts.body.geometry); this.hair = attachHair(h3, this.bones.head, body, opts.lod ?? LOD, A.parts.body.geometry); }
    }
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
    this.skinU = mats.body.userData.U;
    if (kit.pants && this.skinU) { this.skinU.uPants.value = new THREE.Color(kit.pants); this.skinU.uPantsOn.value = 1; }
    this.pose = null; this.poseW = 0; this.poseName = null; this.talkUntil = 0; this.jaw = 0; this.clock = 0;
    if (opts.talk) {
      // rongga mulut gelap (terlihat saat bicara)
      const hb = this.bones.head;
      if (hb) {
        // posisi rongga mulut dihitung dari matriks bind kerangka (bukan pose diam node)
        let sk = null; model.traverse((o) => { if (!sk && o.isSkinnedMesh && o.skeleton.bones.includes(hb)) sk = o; });
        if (sk) {
          const mp = new THREE.Vector3(0, 1.574, 0.124).applyMatrix4(sk.bindMatrix).applyMatrix4(sk.skeleton.boneInverses[sk.skeleton.bones.indexOf(hb)]);
          const mo = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), cached('mouthIn', () => new THREE.MeshBasicMaterial({ color: 0x1a0806 })));
          mo.scale.set(1.25, 0.65, 0.9);
          mo.position.copy(mp);
          hb.add(mo);
        }
      }
    }
  }

  // bicara: rahang bergerak selama sec detik (perlu opts.talk)
  talk(sec) { this.talkUntil = this.clock + sec; }
  // ganti rambut 3D (Hair Studio / pratinjau)
  setHair(P, lod) {
    if (this.hair) { this.hair.mesh.parent.remove(this.hair.mesh); this.hair.mat.dispose(); this.hair = null; }
    for (const m of this.meshes) if (m.name.startsWith('hair_')) m.visible = false;
    const body = this.meshes.find((o) => o.name === 'body');
    if (!P || !body || !this.bones.head) return;
    initHeadShape(ASSET.parts.body.geometry);
    this.hair = attachHair(normParams(P), this.bones.head, body, lod ?? 2, ASSET.parts.body.geometry);
  }
  setPose(name) { if (name) this.poseName = name; this.pose = name; }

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
    this.clock += dt;
    if (this.skinU) {
      const tk = this.clock < this.talkUntil;
      const tgt = tk ? Math.max(0, Math.sin(this.clock * 17) * 0.55 + Math.sin(this.clock * 7.3) * 0.45) : 0;
      this.jaw = lerpK(this.jaw, tgt, 25, dt);
      this.skinU.uJaw.value = this.jaw;
    }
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
    if (!this._rest) { this._rest = []; for (const n of ['spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'head']) if (this.bones[n]) this._rest.push([this.bones[n], this.bones[n].quaternion.clone()]); }
    for (const [bn, q] of this._rest) bn.quaternion.copy(q);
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
    if (this.hair) this.hair.update(dt, wind);
  }

  rot(bone, x, y, z, w) {
    const b = this.bones[bone]; if (!b || w <= 0) return;
    _q.setFromEuler(_e.set(x * w, y * w, z * w));
    b.quaternion.multiply(_q);
  }

  procedural(dt) {
    // koreksi postur mocap: badan tidak melengkung ke belakang / dada tidak membusung, dagu tidak mendongak
    for (const [b, x] of POSTURE) this.rot(b, x, 0, 0, 1);
    this.poseW = lerpK(this.poseW, this.pose ? 1 : 0, 6, dt);
    const a = this.action;
    if (!a || this.one) { this.model.position.set(0, 0, 0); this.model.rotation.set(0, 0, 0); }
    if (this.poseW > 0.01 && this.poseName) this.gesture(this.poseName, this.poseW, this.clock, {});
    if (!a || this.one) return;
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
    } else this.gesture(a, env, this.actionT, o);
  }

  // arahkan tulang agar menunjuk ke arah d (ruang karakter: +x kiri, +y atas, +z depan), bobot w
  aim(bone, d, w) {
    const b = this.bones[bone], c = this.bones[CHILD[bone]];
    if (!b || !c || w <= 0.001) return;
    b.updateWorldMatrix(true, false);
    b.getWorldPosition(_v1); c.getWorldPosition(_v2);
    _v2.sub(_v1).normalize();
    _v3.set(d[0], d[1], d[2]).normalize().applyQuaternion(this.root.getWorldQuaternion(_q2));
    _q3.setFromUnitVectors(_v2, _v3); // rotasi dunia
    b.getWorldQuaternion(_q4); _q3.multiply(_q4); // dunia baru
    b.parent.getWorldQuaternion(_q4).invert(); _q4.multiply(_q3); // lokal baru
    b.quaternion.slerp(_q4, Math.min(1, w));
    b.updateMatrixWorld(true);
  }

  // gestur prosedural (dipakai sebagai aksi sementara atau pose menetap)
  gesture(a, w, t, o) {
    const A = (b, x, y, z, k = 1) => this.aim(b, [x, y, z], w * k);
    const AA = (b, x, y, z, k = 1) => { A(b + 'L', x, y, z, k); A(b + 'R', -x, y, z, k); }; // simetris
    const S = Math.sin;
    switch (a) {
      case 'protest': { // kedua tangan terbuka ke depan, protes
        const sh = S(t * 9) * 0.25;
        AA('upperarm01', 0.45, -0.35 + sh, 0.8); AA('lowerarm01', 0.4, 0.25 + sh, 0.9);
        A('spine01', 0, 1, 0.18); break;
      }
      case 'argue': { // menunjuk-nunjuk
        const sh = S(t * 8) * 0.25;
        A('upperarm01R', -0.25, 0.05 + sh, 1); A('lowerarm01R', -0.1, 0.25 + sh, 1);
        A('upperarm01L', 0.35, -0.9, -0.1); A('lowerarm01L', -0.5, -0.2, 0.5);
        A('spine01', 0, 1, -0.12); break;
      }
      case 'push': { // mendorong lawan
        const k = Math.min(1, t / 0.25);
        AA('upperarm01', 0.25, -0.05, 1); AA('lowerarm01', 0.05, 0.6 * (1 - k) + 0.05, 1);
        A('spine01', 0, 1, 0.35 * k); break;
      }
      case 'pushed': AA('upperarm01', 0.85, -0.2, 0.35); AA('lowerarm01', 0.8, 0.1, 0.5); A('spine01', 0, 1, -0.4); break;
      case 'ear': { // wasit: tangan di telinga (komunikasi VAR)
        A('upperarm01R', -0.9, -0.15, 0.25); A('lowerarm01R', 0.45, 0.88, 0.05); break;
      }
      case 'tvsign': { // gambar kotak layar TV
        const ph = (t * 0.8) % 1;
        const spread = ph < 0.25 ? ph * 4 : ph < 0.5 ? 1 : ph < 0.75 ? 1 - (ph - 0.5) * 4 : 0;
        const down = ph < 0.25 ? 0 : ph < 0.5 ? (ph - 0.25) * 4 : ph < 0.75 ? 1 : 1 - (ph - 0.75) * 4;
        AA('upperarm01', 0.25 + spread * 0.35, -0.2 - down * 0.35, 0.9); AA('lowerarm01', -0.25 + spread * 0.7, 0.35 - down * 0.6, 0.9); break;
      }
      case 'cardup': A('upperarm01R', -0.12, 1, 0.12); A('lowerarm01R', -0.05, 1, 0.1); break;
      case 'point': A('upperarm01R', -0.55, 0.05, 0.85); A('lowerarm01R', -0.55, 0.08, 0.85); break;
      case 'whistle': A('upperarm01R', -0.35, -0.55, 0.65); A('lowerarm01R', 0.55, 0.8, 0.25); break;
      case 'handshake': A('upperarm01R', -0.05, -0.75, 0.6); A('lowerarm01R', 0.08, -0.05 + S(t * 11) * 0.15, 1); break;
      case 'sign': { // menandatangani di meja
        A('spine01', 0, 1, 0.55); A('neck01', 0, 1, 0.7);
        A('upperarm01R', -0.12, -0.7, 0.6); A('lowerarm01R', 0.25 + S(t * 9) * 0.08, -0.35, 0.9);
        A('upperarm01L', 0.15, -0.75, 0.55); A('lowerarm01L', -0.3, -0.35, 0.9); break;
      }
      case 'holdup': AA('upperarm01', 0.3, -0.35, 0.9); AA('lowerarm01', -0.2, 0.45, 0.9); break;
      case 'clap': {
        const c = Math.abs(S(t * 9));
        AA('upperarm01', 0.22, -0.5, 0.8); AA('lowerarm01', -0.3 + c * 0.4, 0.25, 0.85); break;
      }
      case 'cross': AA('upperarm01', 0.25, -0.8, 0.45); AA('lowerarm01', -1, 0.08, 0.3); break;
      case 'talkhands': { // gestur bicara
        A('upperarm01L', 0.25, -0.85 + S(t * 3.1) * 0.15, 0.4); A('upperarm01R', -0.25, -0.85 + S(t * 2.6 + 1) * 0.15, 0.4);
        A('lowerarm01L', 0.1, 0.05 + S(t * 4.3) * 0.3, 1); A('lowerarm01R', -0.1, 0.05 + S(t * 3.7 + 2) * 0.3, 1); break;
      }
      case 'sit': {
        this.model.position.y = -0.47 * w; this.model.position.z = -0.06 * w;
        AA('upperleg01', 0.12, -0.05, 1); AA('lowerleg01', 0.05, -1, 0.08);
        AA('upperarm01', 0.2, -0.85, 0.42); AA('lowerarm01', 0.05, -0.3, 1); break;
      }
      case 'juggle': { // keepy-uppy (dipakai di lobi)
        const ph = (t * 1.6) % 2, left = ph >= 1, q = ph % 1;
        const lift = q < 0.5 ? Math.sin((q / 0.5) * Math.PI) : 0;
        A('upperleg01' + (left ? 'L' : 'R'), 0, -1, lift * 0.9); A('lowerleg01' + (left ? 'L' : 'R'), 0, -1, lift * 0.25);
        A('neck01', 0, 1, 0.45); AA('upperarm01', 0.45, -0.9, 0.05); break;
      }
      case 'drum': { const c = Math.max(0, S(t * 12)); A('upperarm01R', -0.2, -0.6, 0.7); A('lowerarm01R', 0, 0.5 - c * 0.7, 1); A('upperarm01L', 0.3, -0.6, 0.7); A('lowerarm01L', -0.4, 0, 1); break; }
      case 'cheer': { const c = S(t * 6) * 0.3; AA('upperarm01', 0.45, 1, c); AA('lowerarm01', 0.35, 1, c); break; }
      case 'wavehand': { const c = S(t * 7) * 0.35; A('upperarm01R', -0.55, 0.75, 0.1); A('lowerarm01R', -0.1 + c, 1, 0.1); break; }
      default: break;
    }
  }
}
