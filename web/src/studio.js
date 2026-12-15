// GBL27 Hair Studio — aplikasi pembuat rambut 3D (butuh key lisensi). Hasil: file .gblhair → upload di game
// (Studio Wajah → Rambut 3D). by OSCAR
import * as THREE from 'three';
import { Player3D, loadPlayerAsset } from './match/player3d.js';
import { HAIR_DEFAULT, HAIR_PARAMS, HAIR_PRESETS, presetParams, normParams, hairFileFromParams } from './hair3d.js';
import { checkKey } from './license.js';
import { I } from './icons.js';
import { SKIN_TONES } from './names.js';

const app = document.getElementById('app');
const KEY = 'gbl27_studio_key', WORK = 'gbl27_studio_work';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = (t, ms = 2200) => { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.classList.add('on'), 10); setTimeout(() => { d.classList.remove('on'); setTimeout(() => d.remove(), 400); }, ms); };

// ---------- layar key ----------
function gate(msg) {
  app.innerHTML = `<div class="hs-gate"><div class="logo">GBL<span>27</span></div><h2>HAIR STUDIO</h2>
    <p>Masukkan key lisensi untuk membuka aplikasi.</p>
    <textarea id="k" rows="4" placeholder="GBLH1.xxxxx.xxxxx" spellcheck="false"></textarea>
    ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
    <button class="big" id="go">${I('play')} BUKA STUDIO</button>
    <p class="hint">Belum punya key? Hubungi OSCAR.</p><div class="credit">GBL27 Hair Studio · Credit by OSCAR</div></div>`;
  document.getElementById('go').onclick = () => {
    const k = document.getElementById('k').value.trim();
    const r = checkKey(k);
    if (!r.ok) return gate(r.err);
    localStorage.setItem(KEY, k);
    editor(r);
  };
}

// ---------- editor ----------
let R, scene, cam, player, run = false, yaw = 0.5, pitch = 0.05, dist = 1.0, full = false, P, lic, t = 0;
function editor(license) {
  lic = license;
  try { P = normParams(JSON.parse(localStorage.getItem(WORK) || 'null') || presetParams('short')); } catch (e) { P = presetParams('short'); }
  app.innerHTML = `<div class="hs">
    <div class="hs-view"><canvas id="cv"></canvas>
      <div class="hs-vbar"><button id="run">${I('sprint')} Lari</button><button id="fullb">${I('camera')} Badan</button><button id="skin">${I('face')} Kulit</button></div>
      <div class="hs-lic">Lisensi: <b>${esc(lic.name || '-')}</b></div></div>
    <div class="hs-panel">
      <div class="hs-top"><div class="logo sm">GBL<span>27</span></div><b>HAIR STUDIO</b></div>
      <label>Nama rambut</label><input id="nm" maxlength="40" value="${esc(P.name)}">
      <label>Mulai dari preset</label><div class="seg wrap">${Object.keys(HAIR_PRESETS).map((k) => `<button data-pre="${k}">${esc(HAIR_PRESETS[k].name)}</button>`).join('')}</div>
      <label>Warna akar → ujung</label><div class="hs-cols"><input type="color" id="c1" value="${P.c1}"><input type="color" id="c2" value="${P.c2}">
        ${['#0e0b09', '#1b1410', '#3a2618', '#6b4426', '#a87a46', '#d9bf86', '#8a2a14', '#c9c9c9', '#f2f2f2', '#1f3fbf', '#c21f6a', '#2f9e44'].map((c) => `<span class="sw" style="background:${c}" data-c="${c}"></span>`).join('')}</div>
      <div id="sl">${HAIR_PARAMS.map(([k, l, mn, mx, st]) => `<div class="hs-row"><span>${esc(l)}</span><input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${P[k]}"><b data-v="${k}"></b></div>`).join('')}</div>
      <div class="two"><button class="big" id="save">${I('save')} SIMPAN .gblhair</button><label class="big alt filebtn">${I('folder')} BUKA FILE<input type="file" id="open" accept=".gblhair,application/json,*/*"></label></div>
      <p class="hint">File .gblhair di-upload di game: <b>Studio Wajah → Rambut 3D → Upload</b>. File menyimpan nama lisensimu sebagai pembuat.</p>
      <button class="mini" id="logout">Keluar / ganti key</button>
    </div></div>`;
  const vals = () => { for (const [k] of HAIR_PARAMS) { const b = app.querySelector(`[data-v="${k}"]`); if (b) b.textContent = (+P[k]).toFixed(k === 'curlFreq' ? 1 : 2); } };
  vals();
  let tmr = 0;
  const changed = (fast) => { clearTimeout(tmr); tmr = setTimeout(() => { player && player.setHair(P, 2); localStorage.setItem(WORK, JSON.stringify(P)); }, fast ? 0 : 120); vals(); };
  app.querySelectorAll('input[type=range]').forEach((r) => { r.oninput = () => { P[r.dataset.k] = +r.value; changed(); }; });
  app.querySelectorAll('[data-pre]').forEach((b) => { b.onclick = () => { const c1 = P.c1, c2 = P.c2; const nmEl = document.getElementById('nm'); const auto = !nmEl.value || Object.values(HAIR_PRESETS).some((x) => x.name === nmEl.value); P = presetParams(b.dataset.pre, c1, c2); if (auto) nmEl.value = P.name; else P.name = nmEl.value; app.querySelectorAll('input[type=range]').forEach((r) => { r.value = P[r.dataset.k]; }); changed(true); }; });
  const setC = (k, v) => { P[k] = v; document.getElementById(k).value = v; if (player && player.hair) player.hair.mat.userData.u[k === 'c1' ? 'uC1' : 'uC2'].value.set(v); localStorage.setItem(WORK, JSON.stringify(P)); };
  document.getElementById('c1').oninput = (e) => setC('c1', e.target.value);
  document.getElementById('c2').oninput = (e) => setC('c2', e.target.value);
  let pick = 'c1';
  app.querySelectorAll('[data-c]').forEach((s) => { s.onclick = () => { setC(pick, s.dataset.c); if (pick === 'c1') setC('c2', s.dataset.c); pick = pick === 'c1' ? 'c2' : 'c1'; }; });
  document.getElementById('nm').oninput = (e) => { P.name = e.target.value; localStorage.setItem(WORK, JSON.stringify(P)); };
  document.getElementById('run').onclick = (e) => { run = !run; e.currentTarget.classList.toggle('on', run); };
  document.getElementById('fullb').onclick = (e) => { full = !full; e.currentTarget.classList.toggle('on', full); };
  let skin = 2;
  document.getElementById('skin').onclick = () => { skin = (skin + 1) % SKIN_TONES.length; makePlayer(skin); };
  document.getElementById('logout').onclick = () => { if (confirm('Keluar dan hapus key dari perangkat ini?')) { localStorage.removeItem(KEY); gate(); } };
  document.getElementById('save').onclick = () => {
    const name = (P.name || 'rambut').replace(/[^a-z0-9_-]+/gi, '_').slice(0, 30);
    const txt = hairFileFromParams(P, { lic: localStorage.getItem(KEY), author: lic.name, created: new Date().toISOString() });
    const file = `GBL27_${name}.gblhair`;
    if (window.Android && window.Android.saveFile) { try { const w = window.Android.saveFile(file, txt); toast('Tersimpan: ' + (w || 'Download/GBL27/' + file), 3500); return; } catch (e) { /* fallback */ } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = file; document.body.appendChild(a); a.click(); a.remove();
    toast('File disimpan: ' + file);
  };
  document.getElementById('open').onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => { try { const d = JSON.parse(rd.result); if (d.format !== 'gblhair') throw 0; P = normParams(d.params); document.getElementById('nm').value = P.name; app.querySelectorAll('input[type=range]').forEach((r) => { r.value = P[r.dataset.k]; }); document.getElementById('c1').value = P.c1; document.getElementById('c2').value = P.c2; changed(true); toast('File dibuka'); } catch (er) { alert('Bukan file .gblhair'); } };
    rd.readAsText(f);
  };
  setup3D();
}

function makePlayer(skin) {
  if (player) scene.remove(player.root);
  player = new Player3D({ name: 'Studio', num: 10, height: 180, id: 'studio', pool: 'EUR', look: { skin, hair: 1, hairColor: 0, face: 0, hairParams: P } },
    { c1: '#f2f2f2', c2: '#111111', pat: 'p', shorts: '#111111', socks: '#f2f2f2', numColor: '#111111' }, { lod: 2 });
  player.setShadow && player.setShadow(true);
  scene.add(player.root);
}
function setup3D() {
  const cv = document.getElementById('cv');
  if (R) R.dispose();
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
  R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping;
  R.shadowMap.enabled = true;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x15171b);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x333333, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(2, 4, 3); key.castShadow = true; scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfd4ff, 1.6); rim.position.set(-3, 3, -3); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(60, 60, 0x3a3f47, 0x2b2f36); grid.position.y = 0.002; scene.add(grid);
  cam = new THREE.PerspectiveCamera(30, 1, 0.05, 100);
  makePlayer(2);
  // putar & zoom kamera dengan jari / mouse
  let drag = null;
  cv.onpointerdown = (e) => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = (e) => { if (!drag) return; yaw -= (e.clientX - drag[0]) * 0.01; pitch = Math.max(-0.6, Math.min(0.9, pitch + (e.clientY - drag[1]) * 0.006)); drag = [e.clientX, e.clientY]; };
  cv.onpointerup = () => { drag = null; };
  cv.onwheel = (e) => { dist = Math.max(0.45, Math.min(5, dist * (e.deltaY > 0 ? 1.1 : 0.9))); };
  const resize = () => { const w = cv.clientWidth, h = cv.clientHeight; R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  window.addEventListener('resize', resize); resize();
  let last = performance.now();
  const pos = new THREE.Vector3(), vel = new THREE.Vector3(), z = new THREE.Vector3();
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    // mode lari: berlari melingkar supaya goyangan rambut terlihat
    let face = 0;
    if (run) { const sp = 6.5, rr = 6; const a = t * sp / rr; pos.set(Math.sin(a) * rr, 0, Math.cos(a) * rr - rr); vel.set(Math.cos(a) * sp, 0, -Math.sin(a) * sp); face = Math.atan2(vel.x, vel.z); }
    else { vel.set(0, 0, 0); pos.lerp(z, 0.1); face = 0; }
    player.root.position.copy(pos);
    player.update(dt, vel, face, new THREE.Vector3(1.5, 0, 0.5), 'play');
    const d = full ? dist * 3.2 : dist;
    const ty = full ? 1.0 : 1.66;
    const c = pos.clone().add(new THREE.Vector3(0, ty, 0));
    const camYaw = yaw + (run ? face : 0);
    cam.position.set(c.x + Math.sin(camYaw) * Math.cos(pitch) * d * 1.4, c.y + Math.sin(pitch) * d, c.z + Math.cos(camYaw) * Math.cos(pitch) * d * 1.4);
    cam.lookAt(c);
    R.render(scene, cam);
  };
  requestAnimationFrame(loop);
}

(async function boot() {
  app.innerHTML = '<div class="hs-gate"><div class="logo">GBL<span>27</span></div><h2>HAIR STUDIO</h2><p>Memuat model 3D…</p></div>';
  try { await loadPlayerAsset(); } catch (e) { app.innerHTML = '<p>Gagal memuat model.</p>'; return; }
  const k = localStorage.getItem(KEY);
  const r = k ? checkKey(k) : null;
  if (r && r.ok) editor(r); else gate(k ? r.err : '');
})();
export { HAIR_DEFAULT };
