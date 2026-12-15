// Stadion, lapangan, gawang+jaring, penonton (shader instanced), bendera angin
import * as THREE from 'three';
import { fanGeometry } from './player3d.js';

// penonton 3D (model manusia low-poly, instanced): duduk, berdiri, lompat, angkat tangan saat seru
function makeFans(list, U) {
  const base = fanGeometry();
  if (!base || !list.length) return null;
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  for (const k of ['position', 'normal', '_part', '_arm']) geo.setAttribute(k, base.attributes[k]);
  const n = list.length;
  const A = (k, sz) => new Float32Array(n * sz);
  const pos = A('p', 3), rot = A('r', 1), col = A('c', 3), skin = A('s', 3), hair = A('h', 3), ph = A('ph', 1), sc = A('sc', 1), calm = A('k', 1);
  let cx = 0, cz = 0;
  list.forEach((f, i) => {
    pos.set(f.p, i * 3); rot[i] = f.r; col.set([f.c.r, f.c.g, f.c.b], i * 3); skin.set([f.s.r, f.s.g, f.s.b], i * 3); hair.set([f.h.r, f.h.g, f.h.b], i * 3);
    ph[i] = f.ph; sc[i] = f.sc; calm[i] = f.calm || 0; cx += f.p[0]; cz += f.p[2];
  });
  geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3));
  geo.setAttribute('iRot', new THREE.InstancedBufferAttribute(rot, 1));
  geo.setAttribute('iCol', new THREE.InstancedBufferAttribute(col, 3));
  geo.setAttribute('iSkin', new THREE.InstancedBufferAttribute(skin, 3));
  geo.setAttribute('iHair', new THREE.InstancedBufferAttribute(hair, 3));
  geo.setAttribute('iPh', new THREE.InstancedBufferAttribute(ph, 1));
  geo.setAttribute('iSc', new THREE.InstancedBufferAttribute(sc, 1));
  geo.setAttribute('iCalm', new THREE.InstancedBufferAttribute(calm, 1));
  geo.instanceCount = n;
  cx /= n; cz /= n;
  let r = 0; for (const f of list) r = Math.max(r, Math.hypot(f.p[0] - cx, f.p[2] - cz));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, 4, cz), r + 6);
  const m = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `
      attribute float _part; attribute float _arm;
      attribute vec3 iPos; attribute float iRot; attribute vec3 iCol; attribute vec3 iSkin; attribute vec3 iHair; attribute float iPh; attribute float iSc; attribute float iCalm;
      uniform float uTime; uniform float uExcite;
      varying vec3 vCol; varying vec3 vN; varying float vFog;
      void main(){
        float ex = uExcite * (1.0 - iCalm * 0.7);
        vec3 p = position * iSc; vec3 nn = normal;
        float wave = 0.5 + 0.5 * sin(uTime * (3.0 + ex * 5.0) + iPh);
        float raise = clamp((ex - 0.35) * 2.2, 0.0, 1.0) * (0.55 + 0.45 * wave);
        raise = max(raise, step(0.93, fract(iPh * 3.7)) * (0.35 + 0.35 * wave) * (1.0 - iCalm));
        float sd = sign(_arm); float w = smoothstep(0.15, 0.8, abs(_arm));
        vec2 piv = vec2(sd * 0.17, 1.40) * iSc;
        float ang = sd * raise * 2.5 * w;
        float c = cos(ang), s = sin(ang);
        vec2 d = p.xy - piv;
        p.xy = piv + vec2(c * d.x - s * d.y, s * d.x + c * d.y);
        nn.xy = vec2(c * nn.x - s * nn.y, s * nn.x + c * nn.y);
        float stand = clamp((ex - 0.32) * 2.5, 0.0, 1.0) * (1.0 - iCalm);
        p.y += -0.94 + stand * 0.48 + max(0.0, sin(uTime * (4.0 + ex * 6.0) + iPh)) * ex * 0.22 * stand;
        p.x += sin(uTime * 1.3 + iPh) * 0.02;
        float cy = cos(iRot), sy = sin(iRot);
        vec3 wp = vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z) + iPos;
        vN = normalize(vec3(cy * nn.x + sy * nn.z, nn.y, -sy * nn.x + cy * nn.z));
        vCol = _part < 0.5 ? iCol : (_part < 1.5 ? iSkin : (_part < 2.5 ? iHair : vec3(0.12, 0.13, 0.16)));
        vec4 mv = modelViewMatrix * vec4(wp, 1.0);
        vFog = clamp(-mv.z / 230.0, 0.0, 1.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vCol; varying vec3 vN; varying float vFog;
      uniform vec3 uSun;
      void main(){
        float l = 0.42 + 0.58 * max(dot(normalize(vN), uSun), 0.0) + 0.12 * vN.y;
        vec3 c = vCol * l;
        gl_FragColor = vec4(mix(c, vec3(0.55, 0.6, 0.7), vFog * 0.3), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(geo, m);
}

// rumput 3D: beberapa lapis "shell" dengan helai yang makin jarang ke atas
function grassShells(TL, TW, layers, map) {
  const S = 256;
  const d = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) {
    const h = Math.random();
    d[i * 4] = 255 * h; d[i * 4 + 1] = 255 * Math.random(); d[i * 4 + 2] = 0; d[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(d, S, S); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true;
  const g = new THREE.Group();
  for (let i = 1; i <= layers; i++) {
    const h = i / layers;
    const m = new THREE.ShaderMaterial({
      uniforms: { uBright: { value: 1.0 }, uMap: { value: map }, uN: { value: tex }, uH: { value: h }, uRep: { value: new THREE.Vector2(TL / 0.09, TW / 0.09) }, uWind: { value: new THREE.Vector2() }, uTime: { value: 0 } },
      transparent: false,
      vertexShader: `varying vec2 vUv; varying float vD; uniform float uH; uniform vec2 uWind; uniform float uTime;
        void main(){ vUv = uv; vec3 p = position; vec4 mv = modelViewMatrix * vec4(p,1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uBright; uniform sampler2D uMap; uniform sampler2D uN; uniform float uH; uniform vec2 uRep; uniform vec2 uWind; uniform float uTime; varying vec2 vUv; varying float vD;
        void main(){
          if (vD > 42.0) discard;
          vec2 sway = uWind * uH * uH * 0.004 * (1.0 + 0.5 * sin(uTime * 2.0 + vUv.x * 300.0));
          vec4 n = texture2D(uN, vUv * uRep + sway * uRep);
          float fade = clamp((42.0 - vD) / 14.0, 0.0, 1.0);
          if (n.r < uH + (1.0 - fade) * 1.2) discard;
          vec3 base = texture2D(uMap, vUv).rgb;
          vec3 c = base * uBright * (0.7 + 0.45 * uH) * (0.85 + 0.3 * n.g);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(TL, TW), m);
    pl.rotation.x = -Math.PI / 2; pl.position.y = h * 0.035; pl.renderOrder = -1;
    g.add(pl);
  }
  return g;
}

export const PITCH = { L: 105, W: 68, HL: 52.5, HW: 34, GOAL_W: 7.32, GOAL_H: 2.44 };

function grassTexture(q) {
  const W = q >= 2 ? 2048 : 1024, H = Math.round(W * 0.66);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  // area termasuk margin 6m: total 117 x 80
  const TL = 117, TW = 80, sx = W / TL, sy = H / TW;
  const X = (x) => (x + TL / 2) * sx, Y = (y) => (y + TW / 2) * sy;
  const stripes = 18;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 ? '#3f8f3a' : '#4a9c43';
    g.fillRect(X(-PITCH.HL + (i * PITCH.L) / stripes), 0, (PITCH.L / stripes) * sx + 1, H);
  }
  g.fillStyle = '#3f8f3a'; g.fillRect(0, 0, X(-PITCH.HL), H); g.fillRect(X(PITCH.HL), 0, W - X(PITCH.HL), H);
  // noise rumput
  const img = g.getImageData(0, 0, W, H); const d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 18; d[i] += n * 0.5; d[i + 1] += n; d[i + 2] += n * 0.4; }
  g.putImageData(img, 0, 0);
  // garis
  g.strokeStyle = 'rgba(255,255,255,0.92)'; g.lineWidth = Math.max(2, 0.12 * sx);
  const rect = (x, y, w, h) => g.strokeRect(X(x), Y(y), w * sx, h * sy);
  rect(-PITCH.HL, -PITCH.HW, PITCH.L, PITCH.W);
  g.beginPath(); g.moveTo(X(0), Y(-PITCH.HW)); g.lineTo(X(0), Y(PITCH.HW)); g.stroke();
  g.beginPath(); g.ellipse(X(0), Y(0), 9.15 * sx, 9.15 * sy, 0, 0, Math.PI * 2); g.stroke();
  for (const s of [-1, 1]) {
    const gx = s * PITCH.HL;
    rect(s < 0 ? gx : gx - 16.5, -20.16, 16.5, 40.32);
    rect(s < 0 ? gx : gx - 5.5, -9.16, 5.5, 18.32);
    g.fillStyle = '#fff';
    g.beginPath(); g.ellipse(X(gx - s * 11), Y(0), 0.25 * sx, 0.25 * sy, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(X(gx - s * 11), Y(0), 9.15 * sx, 9.15 * sy, 0, s < 0 ? -0.93 : Math.PI - 0.93, s < 0 ? 0.93 : Math.PI + 0.93); g.stroke();
    for (const t of [-1, 1]) { g.beginPath(); g.ellipse(X(gx), Y(t * PITCH.HW), sx, sy, 0, 0, Math.PI * 2); g.stroke(); }
  }
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(X(0), Y(0), 0.3 * sx, 0.3 * sy, 0, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { tex: t, TL, TW };
}

function adTexture(home) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 64;
  const g = c.getContext('2d');
  const ads = ['GBL27', 'by OSCAR', 'GBL27 FOOTBALL', home, 'NUSANTARA COLA', 'GARUDA AIR', 'BOLA KITA', 'GBL27'];
  const cols = ['#0d47a1', '#c8102e', '#111', '#00695c', '#ff6f00', '#4a148c', '#1b5e20', '#b71c1c'];
  ads.forEach((a, i) => {
    g.fillStyle = cols[i]; g.fillRect(i * 128, 0, 128, 64);
    g.fillStyle = '#fff'; g.font = 'bold 20px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(a.slice(0, 12), i * 128 + 64, 32);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  return t;
}

function crowdAtlas() {
  // 4 variasi orang (badan+kepala) dalam satu atlas
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  for (let i = 0; i < 4; i++) {
    const ox = i * 64;
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(ox + 32, 40 + 14, 20, 22, 0, Math.PI, 0); g.fill(); // badan (diberi warna di shader)
    g.fillRect(ox + 12, 52, 40, 12);
    g.fillStyle = '#7f7f7f';
    g.beginPath(); g.arc(ox + 32, 22, 11, 0, Math.PI * 2); g.fill(); // kepala (dicampur warna kulit)
    if (i === 1) { g.fillStyle = '#ffffff'; g.fillRect(ox + 10, 6, 8, 30); g.fillRect(ox + 46, 6, 8, 30); } // tangan naik
    if (i === 3) { g.fillStyle = '#404040'; g.beginPath(); g.arc(ox + 32, 16, 11, Math.PI, 0); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Stadium {
  constructor(scene, quality, homeColors, awayColors, homeName) {
    this.scene = scene;
    this.q = quality;
    this.group = new THREE.Group(); scene.add(this.group);
    this.buildPitch();
    this.buildGoals();
    this.buildStands(homeColors, awayColors, homeName);
    this.buildFlags();
    this.buildTunnel(homeColors, awayColors);
    this.time = 0;
  }

  buildPitch() {
    const { tex, TL, TW } = grassTexture(this.q);
    const m = new THREE.MeshLambertMaterial({ map: tex });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(TL, TW), m);
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    this.group.add(ground);
    if (this.q >= 1) { this.shells = grassShells(TL, TW, this.q >= 2 ? 5 : 3, tex); this.group.add(this.shells); }
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(200, 160), new THREE.MeshLambertMaterial({ color: 0x2c6e2a }));
    outer.rotation.x = -Math.PI / 2; outer.position.y = -0.02; this.group.add(outer);
    // track
    const track = new THREE.Mesh(new THREE.RingGeometry(1, 2, 4), new THREE.MeshLambertMaterial({ color: 0x5a3b2e }));
    track.visible = false; this.group.add(track);
  }

  buildGoals() {
    this.goals = [];
    const postM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.1 });
    const netC = document.createElement('canvas'); netC.width = 64; netC.height = 64;
    const ng = netC.getContext('2d'); ng.strokeStyle = 'rgba(255,255,255,0.9)'; ng.lineWidth = 3;
    for (let i = 0; i <= 64; i += 16) { ng.beginPath(); ng.moveTo(i, 0); ng.lineTo(i, 64); ng.stroke(); ng.beginPath(); ng.moveTo(0, i); ng.lineTo(64, i); ng.stroke(); }
    const netTex = new THREE.CanvasTexture(netC); netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping;
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.x = s * PITCH.HL;
      const r = 0.06, hw = PITCH.GOAL_W / 2, h = PITCH.GOAL_H, depth = 2.2;
      const post = new THREE.CylinderGeometry(r, r, h, 12);
      for (const z of [-hw, hw]) { const p = new THREE.Mesh(post, postM); p.position.set(0, h / 2, z); p.castShadow = true; g.add(p); }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(r, r, PITCH.GOAL_W + r * 2, 12), postM);
      bar.rotation.x = Math.PI / 2; bar.position.y = h; bar.castShadow = true; g.add(bar);
      // jaring: back plane tersubdivisi (bisa melendut saat kena bola)
      const tm = netTex.clone(); tm.needsUpdate = true; tm.repeat.set(30, 10);
      const netMat = new THREE.MeshBasicMaterial({ map: tm, transparent: true, side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.2 });
      const back = new THREE.Mesh(new THREE.PlaneGeometry(PITCH.GOAL_W, h, 24, 10), netMat);
      back.material.map = netTex.clone(); back.material.map.repeat.set(30, 10); back.material.map.needsUpdate = true;
      back.rotation.y = Math.PI / 2; back.position.set(s * depth, h / 2, 0); g.add(back);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(depth, PITCH.GOAL_W), netMat.clone());
      top.material.map = netTex.clone(); top.material.map.repeat.set(9, 30); top.material.map.needsUpdate = true;
      top.rotation.x = Math.PI / 2; top.position.set((s * depth) / 2, h, 0); g.add(top);
      for (const z of [-hw, hw]) {
        const side = new THREE.Mesh(new THREE.PlaneGeometry(depth, h), netMat.clone());
        side.material.map = netTex.clone(); side.material.map.repeat.set(9, 10); side.material.map.needsUpdate = true;
        side.position.set((s * depth) / 2, h / 2, z); g.add(side);
      }
      this.group.add(g);
      const base = back.geometry.attributes.position.array.slice();
      this.goals.push({ s, back, base, bulge: 0, bz: 0, by: 1 });
    }
  }

  netHit(side, z, y, power) {
    const g = this.goals[side > 0 ? 1 : 0];
    g.bulge = Math.min(0.9, power * 0.05); g.bz = z; g.by = y;
  }

  buildStands(hc, ac, homeName) {
    const standM = new THREE.MeshLambertMaterial({ color: 0x3a3f4a });
    const roofM = new THREE.MeshLambertMaterial({ color: 0xd8dbe0, side: THREE.DoubleSide });
    const adM = new THREE.MeshBasicMaterial({ map: adTexture(homeName) });
    // papan iklan
    const ads = [
      [0, PITCH.HW + 3, PITCH.L + 10, 0], [-30.75, -PITCH.HW - 3, 53.5, Math.PI], [30.75, -PITCH.HW - 3, 53.5, Math.PI],
      [PITCH.HL + 4, 0, PITCH.W + 6, -Math.PI / 2], [-PITCH.HL - 4, 0, PITCH.W + 6, Math.PI / 2],
    ];
    for (const [x, z, w, ry] of ads) {
      const tex = adM.map.clone(); tex.needsUpdate = true; tex.repeat.set(w / 40, 1);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.9), new THREE.MeshBasicMaterial({ map: tex }));
      m.position.set(x, 0.45, z); m.rotation.y = ry + Math.PI; this.group.add(m);
      this.adBoards = this.adBoards || []; this.adBoards.push(tex);
    }
    // tribun bertingkat 4 sisi
    const rows = this.q >= 2 ? 22 : this.q === 1 ? 16 : 10;
    const tiers = [];
    const sides = [
      { cx: 0, cz: PITCH.HW + 6, len: PITCH.L + 20, ry: 0 },
      { cx: 0, cz: -PITCH.HW - 6, len: PITCH.L + 20, ry: Math.PI },
      { cx: PITCH.HL + 7, cz: 0, len: PITCH.W + 14, ry: Math.PI / 2 },
      { cx: -PITCH.HL - 7, cz: 0, len: PITCH.W + 14, ry: -Math.PI / 2 },
    ];
    const rowD = 0.9, rowH = 0.55;
    for (const sd of sides) {
      const g = new THREE.Group(); g.position.set(sd.cx, 0, sd.cz); g.rotation.y = sd.ry; this.group.add(g);
      // struktur bertingkat
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      for (let r = 0; r < rows; r++) { shape.lineTo(r * rowD, 1 + r * rowH); shape.lineTo((r + 1) * rowD, 1 + r * rowH); }
      shape.lineTo(rows * rowD, 0); shape.lineTo(0, 0);
      const ex = new THREE.ExtrudeGeometry(shape, { depth: sd.len, bevelEnabled: false });
      ex.translate(0, 0, -sd.len / 2); ex.rotateY(-Math.PI / 2);
      const st = new THREE.Mesh(ex, standM); st.receiveShadow = this.q >= 2; g.add(st);
      // atap
      const roof = new THREE.Mesh(new THREE.PlaneGeometry(sd.len, rows * rowD + 6), roofM);
      roof.rotation.x = -Math.PI / 2 + 0.12; roof.position.set(0, 1 + rows * rowH + 6, rows * rowD / 2 + 1); g.add(roof);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(sd.len, rows * rowH + 7), standM); back.position.set(0, (rows * rowH + 7) / 2, rows * rowD); back.rotation.y = Math.PI; g.add(back);
      tiers.push({ g, sd });
    }
    // penonton instanced dengan shader (bergoyang & bersorak)
    const pos = [], col = [], ph = [], vari = [];
    const palette = [hc[0], hc[1], hc[0], ac[0], '#ffffff', '#222222', hc[0], '#3a5fb0', '#d33', '#eee'].map((c) => new THREE.Color(c));
    const skins = ['#f1c9a5', '#d39b6c', '#a0693e', '#6b4226'].map((c) => new THREE.Color(c));
    const spacing = this.q >= 2 ? 0.75 : this.q === 1 ? 1.05 : 1.6;
    const fanU = { uTime: { value: 0 }, uExcite: { value: 0.2 }, uSun: { value: new THREE.Vector3(-0.4, 0.8, 0.45).normalize() } };
    this.fanU = fanU;
    const rows3D = fanGeometry() ? (this.q >= 2 ? 9 : this.q === 1 ? 5 : 0) : 0;
    const hairs = ['#1b1410', '#2e1f16', '#4a3020', '#7a5230', '#b38a4f', '#222222'].map((c) => new THREE.Color(c));
    for (const { sd } of tiers) {
      const fans = [];
      for (let r = 0; r < rows3D; r++) {
        for (let x = -sd.len / 2 + 0.8; x < sd.len / 2 - 0.8; x += 0.72) {
          if (Math.random() < 0.06) continue;
          if (sd.ry === Math.PI && Math.abs(x) < 5.5 && r < 6) continue; // terowongan
          const lx = x + (Math.random() - 0.5) * 0.12, ly = 1 + r * rowH + 0.45, lz = r * rowD + 0.4;
          const cs = Math.cos(sd.ry), sn = Math.sin(sd.ry);
          const c = Math.random() < 0.55 ? palette[Math.floor(Math.random() * 3)] : palette[Math.floor(Math.random() * palette.length)];
          fans.push({ p: [sd.cx + lx * cs + lz * sn, ly, sd.cz - lx * sn + lz * cs], r: sd.ry + Math.PI + (Math.random() - 0.5) * 0.3, c, s: skins[Math.floor(Math.random() * skins.length)], h: hairs[Math.floor(Math.random() * hairs.length)], ph: Math.random() * 6.28, sc: 0.92 + Math.random() * 0.14 });
        }
      }
      // pecah per blok 24 m agar frustum culling efektif
      const chunks = new Map();
      for (const f of fans) { const k = Math.floor((sd.ry % Math.PI === 0 ? f.p[0] : f.p[2]) / 24); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(f); }
      for (const list of chunks.values()) { const fm = makeFans(list, fanU); if (fm) this.group.add(fm); }
      for (let r = rows3D; r < rows; r++) {
        for (let x = -sd.len / 2 + 1; x < sd.len / 2 - 1; x += spacing) {
          if (Math.random() < 0.08) continue;
          if (sd.ry === Math.PI && Math.abs(x) < 5.5 && r < 6) continue;
          const lx = x + (Math.random() - 0.5) * 0.2, ly = 1 + r * rowH + 0.45, lz = r * rowD + 0.45;
          const cs = Math.cos(sd.ry), sn = Math.sin(sd.ry);
          const wx = sd.cx + lx * cs + lz * sn, wz = sd.cz - lx * sn + lz * cs;
          pos.push(wx, ly, wz);
          // tribun tuan rumah lebih banyak warna tim
          const c = Math.random() < 0.55 ? palette[Math.floor(Math.random() * 3)] : palette[Math.floor(Math.random() * palette.length)];
          const sk = skins[Math.floor(Math.random() * skins.length)];
          col.push(c.r, c.g, c.b, sk.r, sk.g, sk.b);
          ph.push(Math.random() * 6.28);
          vari.push(Math.floor(Math.random() * 4));
        }
      }
    }
    const n = pos.length / 3;
    const geo = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(0.7, 0.7);
    geo.index = base.index; geo.attributes.position = base.attributes.position; geo.attributes.uv = base.attributes.uv;
    geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(pos), 3));
    const cc = new Float32Array(n * 3), sk = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { cc.set(col.slice(i * 6, i * 6 + 3), i * 3); sk.set(col.slice(i * 6 + 3, i * 6 + 6), i * 3); }
    geo.setAttribute('iCol', new THREE.InstancedBufferAttribute(cc, 3));
    geo.setAttribute('iSkin', new THREE.InstancedBufferAttribute(sk, 3));
    geo.setAttribute('iPh', new THREE.InstancedBufferAttribute(new Float32Array(ph), 1));
    geo.setAttribute('iVar', new THREE.InstancedBufferAttribute(new Float32Array(vari), 1));
    geo.instanceCount = n;
    this.crowdMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uExcite: { value: 0.2 }, uMap: { value: crowdAtlas() } },
      vertexShader: `
        attribute vec3 iPos; attribute vec3 iCol; attribute vec3 iSkin; attribute float iPh; attribute float iVar;
        uniform float uTime; uniform float uExcite;
        varying vec2 vUv; varying vec3 vCol; varying vec3 vSkin; varying float vFog;
        void main(){
          float jump = max(0.0, sin(uTime*(4.0+uExcite*6.0)+iPh)) * (0.05 + uExcite*0.35);
          vec3 p = iPos + vec3(0.0, jump, 0.0);
          vec4 mv = modelViewMatrix * vec4(p,1.0);
          mv.xy += position.xy * vec2(1.0, 1.15);
          gl_Position = projectionMatrix * mv;
          float v = iVar; if (uExcite > 0.6 && mod(iPh*10.0,2.0) > 1.0) v = 1.0;
          vUv = vec2((uv.x + v) / 4.0, uv.y);
          vCol = iCol; vSkin = iSkin; vFog = clamp(-mv.z/220.0,0.0,1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uMap; varying vec2 vUv; varying vec3 vCol; varying vec3 vSkin; varying float vFog;
        void main(){
          vec4 t = texture2D(uMap, vUv);
          if (t.a < 0.5) discard;
          vec3 c = t.r > 0.9 ? vCol : (t.r > 0.4 ? vSkin : vSkin*0.35);
          c *= 0.82;
          gl_FragColor = vec4(mix(c, vec3(0.55,0.6,0.7), vFog*0.3), 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const crowd = new THREE.Mesh(geo, this.crowdMat); crowd.frustumCulled = false;
    this.group.add(crowd);
    this.crowdCount = n;
    // lampu stadion (visual)
    const poleM = new THREE.MeshLambertMaterial({ color: 0x777777 });
    const lampM = new THREE.MeshBasicMaterial({ color: 0xffffee });
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 40, 8), poleM);
      pole.position.set(x * (PITCH.HL + 22), 20, z * (PITCH.HW + 22)); this.group.add(pole);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(6, 4, 1), lampM);
      lamp.position.set(x * (PITCH.HL + 22), 40, z * (PITCH.HW + 22)); lamp.lookAt(0, 0, 0); this.group.add(lamp);
    }
  }

  // terowongan pemain + bench/dugout dengan pemain cadangan & pelatih
  buildTunnel(hc, ac) {
    const z0 = -PITCH.HW - 3.2, z1 = -PITCH.HW - 9.5;
    const dark = new THREE.MeshLambertMaterial({ color: 0x1c2028 });
    const trim = new THREE.MeshLambertMaterial({ color: new THREE.Color(hc[0]) });
    const inside = new THREE.MeshBasicMaterial({ color: 0x050608 });
    const L = z0 - z1, cz = (z0 + z1) / 2;
    for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.0, L), dark); w.position.set(sx * 3.2, 1.5, cz); this.group.add(w); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, L), dark); roof.position.set(0, 3.15, cz); this.group.add(roof);
    const band = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.5, 0.1), trim); band.position.set(0, 3.05, z0 + 0.05); this.group.add(band);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 3.0), inside); back.position.set(0, 1.5, z1 + 0.2); this.group.add(back);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6.0, L), new THREE.MeshLambertMaterial({ color: 0x2a2d33 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.01, cz); this.group.add(floor);
    this.tunnel = new THREE.Vector3(0, 0, z0 - 1.5);
    // dugout
    const glass = new THREE.MeshLambertMaterial({ color: 0xbfd7ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
    const seatM = new THREE.MeshLambertMaterial({ color: 0x30343c });
    const fans = [];
    const skins = ['#f1c9a5', '#d39b6c', '#a0693e', '#6b4226'].map((c) => new THREE.Color(c));
    const hair = new THREE.Color('#1b1410');
    [[-13, hc[0]], [13, ac[0]]].forEach(([x, col]) => {
      const zc = -PITCH.HW - 1.9;
      const bk = new THREE.Mesh(new THREE.BoxGeometry(7, 1.9, 0.15), new THREE.MeshLambertMaterial({ color: new THREE.Color(col).multiplyScalar(0.7) })); bk.position.set(x, 0.95, zc - 0.7); this.group.add(bk);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.45, 0.5), seatM); seat.position.set(x, 0.22, zc - 0.4); this.group.add(seat);
      const rf = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 7, 16, 1, true, -Math.PI / 2, Math.PI / 1.6), glass); rf.rotation.z = Math.PI / 2; rf.position.set(x, 0.6, zc - 0.6); this.group.add(rf);
      const c = new THREE.Color(col);
      for (let i = 0; i < 7; i++) fans.push({ p: [x - 2.9 + i * 0.95, 0.45, zc - 0.35], r: 0, c, s: skins[(i * 7 + (x > 0 ? 1 : 0)) % 4], h: hair, ph: Math.random() * 6, sc: 1.0, calm: 1 });
    });
    const fm = makeFans(fans, this.fanU || { uTime: { value: 0 }, uExcite: { value: 0.2 }, uSun: { value: new THREE.Vector3(0, 1, 0) } });
    if (fm) this.group.add(fm);
  }

  buildFlags() {
    this.flags = [];
    const poleM = new THREE.MeshLambertMaterial({ color: 0xeeeeee });
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6), poleM);
      pole.position.set(x * PITCH.HL, 0.75, z * PITCH.HW); this.group.add(pole);
      const geo = new THREE.PlaneGeometry(0.5, 0.35, 8, 2); geo.translate(0.25, 0, 0);
      const f = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xffd400, side: THREE.DoubleSide }));
      f.position.set(x * PITCH.HL, 1.3, z * PITCH.HW); this.group.add(f);
      this.flags.push({ f, base: geo.attributes.position.array.slice() });
    }
  }

  update(dt, wind, excite, sun) {
    this.time += dt;
    if (this.fanU) { this.fanU.uTime.value = this.time; this.fanU.uExcite.value += (excite - this.fanU.uExcite.value) * Math.min(1, dt * 2); }
    if (this.shells) for (const pl of this.shells.children) { pl.material.uniforms.uTime.value = this.time; pl.material.uniforms.uWind.value.set(wind.x, wind.z); }
    this.crowdMat.uniforms.uTime.value = this.time;
    this.crowdMat.uniforms.uExcite.value += (excite - this.crowdMat.uniforms.uExcite.value) * Math.min(1, dt * 2);
    // bendera sudut berkibar mengikuti arah angin
    const wa = Math.atan2(wind.z, wind.x), ws = Math.hypot(wind.x, wind.z);
    for (const { f, base } of this.flags) {
      f.rotation.y = -wa;
      const p = f.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3];
        p.setZ(i, Math.sin(this.time * (4 + ws) - x * 10) * x * (0.15 + ws * 0.04));
      }
      p.needsUpdate = true;
    }
    // iklan berjalan
    if (this.adBoards) for (const t of this.adBoards) t.offset.x = (this.time * 0.02) % 1;
    // jaring melendut kembali
    for (const g of this.goals) {
      if (g.bulge < 0.001 && !g.dirty) continue;
      const p = g.back.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const bx = g.base[i * 3], by = g.base[i * 3 + 1];
        const dz = bx + g.bz, dy = by - (g.by - PITCH.GOAL_H / 2);
        const f = Math.exp(-(dz * dz + dy * dy) * 0.8);
        p.setZ(i, g.base[i * 3 + 2] + f * g.bulge * g.s + Math.sin(this.time * 3 + bx) * 0.01 * ws);
      }
      p.needsUpdate = true;
      g.dirty = g.bulge > 0.001;
      g.bulge *= Math.exp(-dt * 3);
    }
  }
}
