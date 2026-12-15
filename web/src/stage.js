// GBL27 — panggung 3D layar penuh di belakang menu (lobi & cutscene). by OSCAR
import * as THREE from 'three';

let R = null, canvas = null, cur = null, raf = 0, last = 0;
let quality = 2;

export function setStageQuality(q) { quality = q; if (R) resize(); }

function resize() {
  if (!R) return;
  const w = window.innerWidth, h = window.innerHeight;
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality >= 2 ? 1.5 : quality === 1 ? 1 : 0.75));
  R.setSize(w, h, false);
  if (cur && cur.camera) { cur.camera.aspect = w / h; cur.camera.updateProjectionMatrix(); }
}

function ensure() {
  if (R) return R;
  canvas = document.getElementById('stage');
  if (!canvas) { canvas = document.createElement('canvas'); canvas.id = 'stage'; document.body.prepend(canvas); }
  R = new THREE.WebGLRenderer({ canvas, antialias: quality >= 1, powerPreference: 'high-performance' });
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  R.shadowMap.enabled = quality >= 1; R.shadowMap.type = THREE.PCFSoftShadowMap;
  window.addEventListener('resize', resize);
  resize();
  return R;
}

function loop(now) {
  raf = requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  if (!cur) return;
  try { cur.update && cur.update(dt); } catch (e) { console.error(e); }
  if (cur.camera) R.render(cur.scene, cur.camera);
}

// show(sceneObj): { scene, camera, update(dt), dispose() }
export function stageShow(obj) {
  ensure();
  if (cur && cur !== obj && cur.dispose) cur.dispose();
  cur = obj;
  canvas.classList.remove('hidden');
  resize();
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
}
export function stageCurrent() { return cur; }
export function stageHide() {
  if (raf) cancelAnimationFrame(raf); raf = 0;
  if (canvas) canvas.classList.add('hidden');
}
// lepas GPU sepenuhnya (sebelum pertandingan)
export function stageRelease() {
  stageHide();
  if (cur && cur.dispose) cur.dispose();
  cur = null;
  if (R) { R.dispose(); R.forceContextLoss(); R = null; }
  if (canvas) { const c2 = canvas.cloneNode(false); canvas.replaceWith(c2); canvas = c2; canvas.classList.add('hidden'); }
}
export function stageRenderer() { return ensure(); }

// util: buang semua geometri/material scene (kecuali yang ditandai __shared)
export function disposeScene(scene) {
  scene.traverse((o) => {
    if (o.isSkinnedMesh || o.__player) return; // material/geo pemain dipakai bersama (cache)
    if (o.geometry && !o.geometry.__shared) o.geometry.dispose();
    if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (m.__keep) continue; if (m.map && m.map.__own) m.map.dispose(); m.dispose && !m.__shared && m.dispose(); }
  });
}

// tekstur kanvas sederhana
export function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.__own = true; t.anisotropy = 4;
  t.userData.cv = cv;
  return t;
}
