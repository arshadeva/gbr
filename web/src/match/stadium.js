// Stadion, lapangan, gawang+jaring, penonton (shader instanced), bendera angin
import * as THREE from 'three';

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
    this.time = 0;
  }

  buildPitch() {
    const { tex, TL, TW } = grassTexture(this.q);
    const m = new THREE.MeshLambertMaterial({ map: tex });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(TL, TW), m);
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    this.group.add(ground);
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
      [0, PITCH.HW + 3, PITCH.L + 10, 0], [0, -PITCH.HW - 3, PITCH.L + 10, Math.PI],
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
    for (const { sd } of tiers) {
      for (let r = 0; r < rows; r++) {
        for (let x = -sd.len / 2 + 1; x < sd.len / 2 - 1; x += spacing) {
          if (Math.random() < 0.08) continue;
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

  update(dt, wind, excite) {
    this.time += dt;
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
