// GBL27 — lobi 3D: ruang pamer dengan layar besar, pemain menimang bola. by OSCAR
import * as THREE from 'three';
import { Player3D, playerAssetReady } from './match/player3d.js';
import { canvasTex, disposeScene } from './stage.js';
import { iconImage } from './icons.js';

export function makeLobby(opts = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0e12);
  scene.fog = new THREE.Fog(0x0c0e12, 9, 22);
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.05, 60);

  // cahaya
  scene.add(new THREE.HemisphereLight(0xdfe6ef, 0x1a1c20, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-3, 6, 4); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = -4; key.shadow.camera.right = 4; key.shadow.camera.top = 4; key.shadow.camera.bottom = -2;
  key.target.position.set(1, 0, -1); scene.add(key, key.target);
  const rim = new THREE.PointLight(0xcfe2ff, 18, 9); rim.position.set(3.2, 2.6, -2.6); scene.add(rim);

  const M = (c, r = 0.6, m = 0, e) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e || 0x000000 });
  const box = (w, h, d, mat, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); scene.add(o); return o; };
  // lantai mengilap & dinding beton terang
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), M(0x24272c, 0.28, 0.15));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wallM = M(0xcfd2d6, 0.85);
  box(16, 6, 0.3, wallM, 0, 3, -4.2);
  box(0.3, 6, 12, M(0x9a9ea4, 0.9), 6.5, 3, 0);
  // panel kaca miring di kiri + bingkai lampu
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fb4c8, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.25 });
  const lightM = M(0xffffff, 0.4, 0, 0xffffff);
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 4.6), glass); pane.position.y = 2.3; g.add(pane);
    for (const sx of [-1.1, 1.1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 4.6, 0.06), lightM); b.position.set(sx, 2.3, 0); g.add(b); }
    g.position.set(-5.2 + i * 0.9, 0, -2.6 + i * 1.6); g.rotation.y = 0.95;
    scene.add(g);
  }
  // garis lampu plafon
  for (let i = 0; i < 4; i++) box(0.08, 0.04, 9, lightM, -3 + i * 2.2, 5.2, -0.5);
  // layar besar di dinding (judul mode)
  const scr = canvasTex(1024, 512, () => {});
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 3.7), new THREE.MeshBasicMaterial({ map: scr, toneMapped: false }));
  screen.position.set(0.6, 2.55, -4.03); scene.add(screen);
  box(7.6, 0.05, 0.08, lightM, 0.6, 0.68, -4.0); box(7.6, 0.05, 0.08, lightM, 0.6, 4.42, -4.0);
  // alas pemain (lingkaran cahaya)
  const disc = new THREE.Mesh(new THREE.RingGeometry(0.85, 0.92, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }));
  disc.rotation.x = -Math.PI / 2; disc.position.set(1.35, 0.005, -1.0); scene.add(disc);

  // pemain + bola
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), new THREE.MeshStandardMaterial({ map: ballTex(), roughness: 0.45 }));
  ball.castShadow = true; scene.add(ball);
  let hero = null;
  const setHero = (p, kit) => {
    if (hero) { scene.remove(hero.root); hero = null; }
    if (!playerAssetReady()) return;
    hero = new Player3D(p, kit, { talk: true });
    hero.root.position.set(1.35, 0, -1.0); hero.facing = -0.35; hero.root.rotation.y = -0.35;
    hero.setShadow(true);
    hero.root.traverse((o) => { o.__player = true; });
    hero.setPose('juggle');
    scene.add(hero.root);
  };
  if (opts.hero) setHero(opts.hero.p, opts.hero.kit);

  // layar: ikon + judul + deskripsi
  let modeKey = '';
  const setMode = (title, icon, desc) => {
    if (modeKey === title) return; modeKey = title;
    const cv = scr.userData.cv, g = cv.getContext('2d');
    const draw = (img) => {
      const W = cv.width, H = cv.height;
      const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#f4f5f6'); gr.addColorStop(1, '#c9ccd0');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.globalAlpha = 0.07; g.fillStyle = '#000';
      for (let i = -H; i < W; i += 46) { g.beginPath(); g.moveTo(i, H); g.lineTo(i + H, 0); g.lineTo(i + H + 18, 0); g.lineTo(i + 18, H); g.fill(); }
      g.globalAlpha = 1;
      // ikon mode besar seperti lambang di latar, judul kecil di pojok kanan atas
      if (img && img.complete) g.drawImage(img, W * 0.5 - H * 0.36, H * 0.1, H * 0.72, H * 0.72);
      g.fillStyle = '#111'; g.font = '900 40px Arial Black, Arial'; g.textAlign = 'right';
      g.fillText(title.toUpperCase(), W - 40, 64);
      g.fillRect(W - 160, 78, 120, 5);
      g.font = '600 22px Arial'; g.fillStyle = '#444'; g.textAlign = 'center'; g.fillText('GBL27 · ' + desc, W * 0.5, H * 0.93);
      scr.needsUpdate = true;
    };
    const img = iconImage(icon, '#111', 512, 1.2);
    draw(null); img.onload = () => { if (modeKey === title) draw(img); };
  };

  let t = 0;
  const camBase = new THREE.Vector3(-0.35, 1.32, 3.7), look = new THREE.Vector3(0.75, 1.05, -1.3);
  const update = (dt) => {
    t += dt;
    if (hero) {
      hero.update(dt, new THREE.Vector3(), -0.35, null);
      // bola mengikuti ritme kaki (lihat gesture 'juggle': 1.6 siklus/detik, ganti kaki tiap siklus)
      const c = hero.clock * 1.6 - 0.25, m = Math.floor(c), sct = c - m;
      const f0 = m % 2 ? 0.1 : -0.1, f1 = -f0;
      const local = new THREE.Vector3(f0 + (f1 - f0) * sct, 0.34 + 2.2 * sct * (1 - sct), 0.3);
      local.applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.35);
      ball.position.copy(hero.root.position).add(local);
      ball.rotation.x += dt * 6;
    } else ball.position.set(1.35, 0.11, -0.6);
    camera.position.set(camBase.x + Math.sin(t * 0.13) * 0.35, camBase.y + Math.sin(t * 0.21) * 0.06, camBase.z + Math.cos(t * 0.11) * 0.2);
    camera.lookAt(look);
    disc.material.opacity = 0.4 + Math.sin(t * 2) * 0.15;
  };
  return { scene, camera, update, setMode, setHero, dispose: () => disposeScene(scene), get hero() { return hero; } };
}

let _ballTex = null;
export function ballTex() {
  if (_ballTex) return _ballTex;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = '#f7f7f7'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#111';
  for (let i = 0; i < 12; i++) { const x = (i % 6) * 86 + (i > 5 ? 43 : 0), y = i > 5 ? 170 : 70; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 - Math.PI / 2; g.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * 26); } g.fill(); }
  _ballTex = new THREE.CanvasTexture(cv); _ballTex.colorSpace = THREE.SRGBColorSpace;
  return _ballTex;
}
