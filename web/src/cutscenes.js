// GBL27 — mesin cutscene + skrip: tanda tangan kontrak & perkenalan, latihan, kedatangan tim (Barracuda + suporter),
// negosiasi transfer antar manajemen klub. by OSCAR
import * as THREE from 'three';
import { stageShow, disposeScene, canvasTex } from './stage.js';
import { buildOffice, drawContract, buildTraining, buildArrival, person, SUIT, TRACK, BIB, randLook } from './sets.js';
import { Player3D, playerAssetReady } from './match/player3d.js';
import { ballTex } from './lobby3d.js';
import { I } from './icons.js';

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const ease = (x) => x * x * (3 - 2 * x);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ===== mesin =====
// cfg: { scene, camera, shots:[{dur, cam:[pos,look] | {from,to,lookFrom,lookTo} | fn(t), sub, who, title, start(), tick(t,dt)}], update(dt), interactive }
export function runCutscene(cfg) {
  return new Promise((resolve) => {
    const ui = document.createElement('div'); ui.className = 'cs';
    ui.innerHTML = `<div class="csbar top"></div><div class="csbar bot"></div><div class="cstitle"></div><div class="cssub"><b></b><span></span></div><div class="csflash"></div>
      <button class="csskip">${I('skip')} Lewati</button><div class="cspanel hidden"></div>`;
    document.body.appendChild(ui);
    const $ = (s) => ui.querySelector(s);
    let i = -1, t = 0, done = false, hold = false;
    const cam = cfg.camera;
    const finish = (res) => {
      if (done) return; done = true;
      ui.classList.add('out');
      setTimeout(() => { ui.remove(); }, 350);
      resolve(res);
    };
    const api = {
      ui, $,
      sub(who, text) { $('.cssub b').textContent = who ? who + ':' : ''; $('.cssub span').textContent = text || ''; $('.cssub').classList.toggle('on', !!text); },
      title(text) { $('.cstitle').innerHTML = text || ''; $('.cstitle').classList.toggle('on', !!text); },
      flash() { const f = $('.csflash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); },
      hold(v) { hold = v; }, finish, next() { t = 9999; }, goto(k) { begin(k); }, get shot() { return i; },
      panel(html) { const p = $('.cspanel'); if (html == null) { p.classList.add('hidden'); return p; } p.innerHTML = html; p.classList.remove('hidden'); return p; },
    };
    $('.csskip').onclick = () => { if (cfg.onSkip) { cfg.onSkip(api); return; } finish({ skipped: true }); };
    const begin = (k) => {
      i = k; t = 0;
      const S = cfg.shots[i];
      if (!S) { if (cfg.end) cfg.end(api); else finish({}); return; }
      api.sub(S.who, S.sub); api.title(S.title);
      if (S.start) S.start(api);
    };
    const obj = {
      scene: cfg.scene, camera: cam,
      update(dt) {
        if (done) return;
        if (i < 0) begin(0);
        const S = cfg.shots[i];
        if (cfg.update) cfg.update(dt);
        if (!S) return;
        if (!hold) t += dt;
        const u = Math.min(1, t / S.dur);
        if (S.tick) S.tick(t, dt, api);
        let pos, look;
        if (typeof S.cam === 'function') [pos, look] = S.cam(t, u);
        else if (Array.isArray(S.cam)) [pos, look] = S.cam;
        else { const e = ease(u); pos = V(S.cam.from).lerp(V(S.cam.to), e).toArray(); look = V(S.cam.lookFrom || S.cam.look).lerp(V(S.cam.lookTo || S.cam.look), e).toArray(); }
        cam.position.set(pos[0], pos[1], pos[2]); cam.lookAt(look[0], look[1], look[2]);
        if (S.fov && cam.fov !== S.fov) { cam.fov = S.fov; cam.updateProjectionMatrix(); }
        if (t >= S.dur && !hold) begin(i + 1);
      },
      dispose() { disposeScene(cfg.scene); },
    };
    stageShow(obj);
  });
}

function camera() { return new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.03, 300); }
const ZERO = new THREE.Vector3();
function tickActors(list, dt) { for (const a of list) if (a) a.update(dt, a._vel || ZERO, a.facing, null); }
function walkTo(a, x, z, sp, dt) {
  if (!a) return true;
  const dx = x - a.root.position.x, dz = z - a.root.position.z, d = Math.hypot(dx, dz);
  if (d < 0.05) { a._vel = ZERO; return true; }
  const s = Math.min(sp, d * 3);
  a._vel = new THREE.Vector3(dx / d * s, 0, dz / d * s);
  a.root.position.x += a._vel.x * dt; a.root.position.z += a._vel.z * dt;
  a.facing = Math.atan2(dx, dz); a.root.rotation.y = a.facing;
  return false;
}
function place(a, x, z, f) { if (!a) return; a.root.position.set(x, 0, z); a.facing = f; a.root.rotation.y = f; a._vel = ZERO; }

// jersey nama + nomor (dipegang direktur)
function jerseyTex(kit, name, num) {
  return canvasTex(512, 600, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.fillStyle = kit.c1;
    g.beginPath(); g.moveTo(120, 60); g.lineTo(200, 30); g.lineTo(312, 30); g.lineTo(392, 60); g.lineTo(500, 170); g.lineTo(420, 235); g.lineTo(400, 585); g.lineTo(112, 585); g.lineTo(92, 235); g.lineTo(12, 170); g.closePath(); g.fill();
    if (kit.pat === 's') { g.fillStyle = kit.c2; for (let x = 130; x < 400; x += 60) g.fillRect(x, 30, 24, 555); }
    if (kit.pat === 'h') { g.fillStyle = kit.c2; for (let y = 120; y < 585; y += 90) g.fillRect(92, y, 328, 36); }
    g.fillStyle = kit.sleeve || kit.c2; g.fillRect(200, 26, 112, 12);
    const nc = kit.numColor || (isLightHex(kit.c1) ? '#111111' : '#ffffff');
    g.fillStyle = nc; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 50px Arial'; g.fillText(String(name).toUpperCase().slice(0, 14), W / 2, 140);
    g.font = '900 250px Arial Black, Arial'; g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,0.25)'; g.strokeText(String(num), W / 2, 330); g.fillText(String(num), W / 2, 330);
  });
}
function isLightHex(h) { const n = parseInt(String(h).slice(1), 16); return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) > 160; }

// ===================== 1) TANDA TANGAN KONTRAK + PERKENALAN =====================
// info: { team, kit, player:{name, full, num, pos, age, height, look, pool}, years, wage, role }
export function csContract(info) {
  if (!playerAssetReady()) return Promise.resolve({});
  const scene = new THREE.Scene(), cam = camera();
  const O = buildOffice(scene, info.team);
  const P = info.player;
  const dirLook = randLook(() => 0.37);
  const director = person(scene, { ...dirLook, hair: 1, hairColor: 7, beard: 1 }, SUIT('#9c1a1a'), { x: 0, z: -1.75, f: 0, height: 182 });
  const casual = { c1: '#2a2d35', c2: '#e7e7e7', pat: 'p', sleeve: '#2a2d35', shorts: '#2a2d35', socks: '#2a2d35', style: 'tee', pants: '#3a3f4a', boots: '#f0f0f0' };
  const me = person(scene, P.look, casual, { x: 0.05, z: 0.08, f: Math.PI, height: P.height, pool: P.pool });
  const meKit = person(scene, P.look, { ...info.kit, numColor: info.kit.numColor || '#ffffff' }, { x: 0, z: 0, f: 0, height: P.height, pool: P.pool, name: P.name, num: P.num });
  if (meKit) meKit.root.visible = false;
  director && director.setPose('sit'); me && me.setPose('sit');
  const jt = jerseyTex(info.kit, P.name.split('. ').pop(), P.num);
  const jersey = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.73), new THREE.MeshStandardMaterial({ map: jt, transparent: true, side: THREE.DoubleSide, roughness: 0.7 }));
  jersey.visible = false; scene.add(jersey);
  const cinfo = { club: info.team.name, player: P.full || P.name, pos: P.pos, age: P.age, years: info.years, wage: info.wage, role: info.role };
  drawContract(O.paper, cinfo, 0);
  const desk = []; scene.traverse((o) => { if (o.isMesh && o.position.z > -2.2 && o.position.z < 0.5 && Math.abs(o.position.x) < 1.6 && o.position.y < 1.4 && o !== jersey) desk.push(o); });
  const actors = [director, me, meKit];
  const club = info.team.name;
  const shots = [
    { dur: 3.4, title: `${I('contract')} KONTRAK PROFESIONAL`, cam: { from: [0.32, 1.32, -0.2], to: [0.16, 1.16, -0.38], look: [0.05, 0.79, -0.66] },
      start: () => { me && me.setPose('sign'); }, tick: (t) => { drawContract(O.paper, cinfo, Math.min(1, Math.max(0, (t - 0.6) / 2.2))); } },
    { dur: 3.6, who: 'Direktur', sub: `Selamat datang di ${club}. Kami lihat potensimu — tapi tempat di tim utama harus kamu rebut sendiri.`,
      cam: { from: [2.3, 1.55, 1.2], to: [2.0, 1.45, 0.8], look: [0, 0.95, -0.8] }, start: () => { me && me.setPose('sit'); director && (director.setPose('sit'), director.talk(3.3)); } },
    { dur: 3.0, who: P.name, sub: 'Terima kasih atas kepercayaannya. Saya siap bekerja keras dari bawah.',
      cam: { from: [0.45, 1.32, -2.35], to: [0.35, 1.28, -2.2], look: [0.05, 1.05, 0.1] }, start: () => { me && me.talk(2.6); } },
    { dur: 3.0, title: `${I('handshake')} RESMI`, sub: `Kontrak ${info.years} musim · ${info.role}`,
      start: () => { place(director, 0.42, 0.75, -Math.PI / 2); place(me, -0.38, 0.75, Math.PI / 2); director.setPose('handshake'); me.setPose('handshake'); },
      cam: { from: [0.05, 1.5, 2.9], to: [0.05, 1.42, 2.5], look: [0.02, 1.15, 0.75] } },
    { dur: 3.6, title: `${esc(P.name.split('. ').pop().toUpperCase())} <b>#${P.num}</b>`,
      start: () => { place(director, 0.0, 0.6, 0); director.setPose('holdup'); place(me, -0.9, 1.3, 2.4); me.setPose(null); jersey.visible = true; director && director.talk(1.5); },
      tick: () => { if (director) { jersey.position.set(0.0, 1.3, 1.05); jersey.rotation.set(0, 0, 0); } },
      cam: { from: [0.1, 1.35, 2.7], to: [0.05, 1.32, 2.2], look: [0.0, 1.25, 0.9] } },
    { dur: 3.4, title: `${I('star')} ${esc(P.name)} resmi bergabung dengan ${esc(club)}`,
      start: (api) => { for (const o of desk) o.visible = false; jersey.visible = false; me.root.visible = false;
        place(meKit, -0.35, -2.55, 0); meKit.root.visible = true; meKit.setPose('holdup'); place(director, 0.45, -2.55, 0); director.setPose(null);
        setTimeout(() => api.flash(), 700); setTimeout(() => api.flash(), 1900); },
      cam: { from: [0.05, 1.5, 0.9], to: [0.05, 1.45, 0.5], look: [0.05, 1.5, -2.6] } },
  ];
  return runCutscene({ scene, camera: cam, shots, update: (dt) => tickActors(actors, dt) });
}

// ===================== 2) LATIHAN SEBELUM LAGA =====================
export function csTraining(info) {
  if (!playerAssetReady()) return Promise.resolve({});
  const scene = new THREE.Scene(), cam = camera();
  buildTraining(scene);
  const r = Math.random;
  const P = info.player;
  const bibs = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const h = person(scene, randLook(r), BIB(i % 2 ? '#c8ff2e' : '#2e6bff'), { x: Math.cos(a) * 5, z: Math.sin(a) * 5, f: a + Math.PI, height: 172 + r() * 18 });
    if (h) bibs.push({ h, a });
  }
  const me = person(scene, P.look, BIB('#c8ff2e'), { x: -3, z: 8, f: Math.PI, height: P.height, pool: P.pool });
  const coach = person(scene, { skin: 2, hair: 5, hairColor: 0, beard: 2, face: 1 }, TRACK(info.team), { x: 7, z: 2, f: -Math.PI / 2, height: 180 });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), new THREE.MeshStandardMaterial({ map: ballTex(), roughness: 0.5 }));
  ball.castShadow = true; scene.add(ball);
  let from = 0, to = 2, bt = 0, spin = 0;
  const update = (dt) => {
    spin += dt * 0.12;
    for (const b of bibs) {
      const a = b.a + spin;
      const tx = Math.cos(a) * 5, tz = Math.sin(a) * 5;
      walkTo(b.h, tx, tz, 2.2, dt);
      b.h.facing = Math.atan2(-tx, -tz); b.h.root.rotation.y = b.h.facing;
    }
    if (bibs.length > 2) {
      bt += dt / 0.9;
      const A = bibs[from].h.root.position, B = bibs[to].h.root.position;
      if (bt >= 1) { bt = 0; from = to; to = (to + 2 + Math.floor(Math.random() * 3)) % bibs.length; if (to === from) to = (to + 1) % bibs.length; bibs[from].h.play('kick', 0.38, {}); }
      ball.position.lerpVectors(A, B, bt); ball.position.y = 0.11; ball.rotation.x += dt * 10;
    }
    tickActors([...bibs.map((b) => b.h), me, coach], dt);
  };
  const shots = [
    { dur: 3.2, title: `${I('dumbbell')} SESI LATIHAN`, cam: { from: [-14, 7, 16], to: [-9, 5, 12], look: [0, 0.5, 0] } },
    { dur: 3.2, who: 'Pelatih', sub: info.coachLine || 'Intensitas! Siapa yang serius di latihan, dia yang main di laga.',
      start: () => { coach && (coach.setPose('talkhands'), coach.talk(3)); }, cam: { from: [4.6, 1.6, 4.2], to: [5.0, 1.55, 3.6], look: [7, 1.45, 2] } },
    { dur: 3.4, start: () => { place(me, -3, 9, Math.PI); },
      tick: (t, dt) => { if (me) { walkTo(me, -1.2, 2.5, 3.2, dt); } },
      cam: (t) => { const p = me ? me.root.position : new THREE.Vector3(); return [[p.x + 0.9, 1.55, p.z - 2.4], [p.x, 1.35, p.z]]; } },
    { dur: 3.0, start: () => { coach && (coach.setPose('clap'), coach.talk(0.8)); }, cam: { from: [0, 1.0, -9], to: [2, 1.2, -8], look: [0, 0.4, 0] } },
  ];
  return runCutscene({ scene, camera: cam, shots, update });
}

// ===================== 3) KEDATANGAN TIM: Barracuda + bus + suporter =====================
export function csArrival(info) {
  if (!playerAssetReady()) return Promise.resolve({});
  const scene = new THREE.Scene(), cam = camera();
  const S = buildArrival(scene, info.home, info.away);
  let x0 = -34;
  const update = (dt) => {
    x0 += dt * 5.5;
    S.barracuda.group.position.x = x0; S.barracuda.speed = 5.5;
    S.bus.group.position.x = x0 - 13; for (const w of S.bus.wheels) w.rotation.y += 5.5 * dt / 0.55;
    S.barracuda2.group.position.x = x0 - 28; S.barracuda2.speed = 5.5;
    S.update(dt);
  };
  const shots = [
    { dur: 3.6, title: `${I('bus')} HARI PERTANDINGAN`, cam: { from: [18, 9, -16], to: [10, 6, -14], lookFrom: [-6, 2, 2], lookTo: [-2, 2, 2] } },
    { dur: 3.0, cam: (t) => { const p = S.barracuda.group.position; return [[p.x + 7, 1.2, p.z + 4.5], [p.x + 1, 1.8, p.z]]; }, sub: 'Konvoi tim dikawal kendaraan taktis menembus lautan suporter.' },
    { dur: 3.2, cam: { from: [-6, 1.7, 4.2], to: [-3, 1.8, 4.6], look: [-4, 1.6, 7.5] }, sub: 'Drum, flare, dan bendera — atmosfer sudah membara!' },
    { dur: 3.4, title: `${esc(info.home.name)} <b>vs</b> ${esc(info.away.name)}`, cam: (t) => { const p = S.bus.group.position; return [[p.x + 9, 2.4, p.z - 7], [p.x, 2.2, p.z]]; } },
  ];
  return runCutscene({ scene, camera: cam, shots, update });
}

// ===================== 4) NEGOSIASI TRANSFER =====================
// info: { buyer, seller, player:{name, ovr, pos, age}, value (jt), mode:'ml'|'auto', fmt(v), myRole:'buyer'|'seller'|'player' }
// ML: user menawar (interaktif) → { ok, fee }. auto: manajemen klub bernegosiasi sendiri → { ok:true, fee }
export function csNego(info) {
  const fmt = info.fmt || ((v) => '€' + v.toFixed(1) + 'jt');
  if (!playerAssetReady()) {
    if (info.mode === 'auto') return Promise.resolve({ ok: true, fee: info.value });
    return Promise.resolve(fallbackNego(info));
  }
  const scene = new THREE.Scene(), cam = camera();
  buildOffice(scene, info.buyer);
  const A = person(scene, randLook(() => 0.21), SUIT(info.buyer.c1), { x: 0, z: -1.75, f: 0, height: 180 }); // klub pembeli (di balik meja)
  const B = person(scene, randLook(() => 0.73), SUIT(info.seller.c1), { x: 0.05, z: 0.08, f: Math.PI, height: 176 }); // klub penjual
  A && A.setPose('sit'); B && B.setPose('sit');
  const nA = `Direktur ${info.buyer.short || info.buyer.name}`, nB = `Direktur ${info.seller.short || info.seller.name}`;
  const pn = info.player.name;
  const camA = { from: [0.4, 1.3, -2.3], to: [0.3, 1.28, -2.15], look: [0.05, 1.05, 0.1] }; // menyorot B
  const camB = { from: [0.35, 1.35, 1.25], to: [0.25, 1.3, 1.0], look: [0, 1.05, -1.7] };   // menyorot A
  const wide = { from: [2.4, 1.6, 1.3], to: [2.1, 1.5, 1.0], look: [0, 0.9, -0.8] };
  const talk = (who, sec) => { const h = who === 'A' ? A : B; if (h) { h.talk(sec); h.setPose('talkhands'); setTimeout(() => h.setPose('sit'), sec * 1000); } };
  const update = (dt) => tickActors([A, B], dt);
  if (info.mode === 'auto') {
    const v = info.value, f1 = Math.round(v * 0.8 * 10) / 10, f2 = Math.round(v * 1.05 * 10) / 10;
    const shots = [
      { dur: 3.2, title: `${I('handshake')} NEGOSIASI TRANSFER`, cam: wide, who: nA, sub: `Terima kasih sudah datang. Kami serius menginginkan ${pn}.`, start: () => talk('A', 3) },
      { dur: 3.2, cam: camB, who: nA, sub: `Tawaran pertama kami ${fmt(f1)}.`, start: () => talk('A', 2.2) },
      { dur: 3.4, cam: camA, who: nB, sub: `${pn} pemain penting bagi kami. Angka itu terlalu rendah.`, start: () => { talk('B', 3); B && B.setPose('cross'); } },
      { dur: 3.2, cam: camB, who: nA, sub: `Baik. ${fmt(f2)} — tawaran terakhir.`, start: () => talk('A', 2.5) },
      { dur: 3.0, cam: wide, who: nB, sub: 'Sepakat. Kami akan siapkan dokumennya.', title: `${I('handshake')} DEAL: ${fmt(f2)}`, start: () => talk('B', 2) },
    ];
    return runCutscene({ scene, camera: cam, shots, update }).then(() => ({ ok: true, fee: f2 }));
  }
  // interaktif (Master League): pemain menawar
  let round = 0, fee = Math.round(info.value * 0.9 * 10) / 10, result = null;
  const ask = (api) => {
    api.hold(true);
    const min = Math.max(0.1, Math.round(info.value * 0.5 * 10) / 10), max = Math.round(Math.min(info.budget ?? info.value * 2, info.value * 2.2) * 10) / 10;
    if (max < min) { api.sub(nB, 'Dana klubmu tidak cukup untuk pemain ini.'); setTimeout(() => api.finish({ ok: false }), 1800); return; }
    fee = Math.min(max, Math.max(min, fee));
    const p = api.panel(`<div class="ngtitle">${I('money')} Tawaran untuk <b>${esc(pn)}</b> <small>(nilai pasar ${fmt(info.value)} · dana ${fmt(info.budget ?? 0)})</small></div>
      <div class="ngrow"><input type="range" id="ngfee" min="${min}" max="${max}" step="0.1" value="${fee}"><b id="ngv">${fmt(fee)}</b></div>
      <div class="ngbtn"><button data-n="go">${I('handshake')} Ajukan</button><button data-n="no">${I('close')} Batal</button></div>`);
    p.querySelector('#ngfee').oninput = (e) => { fee = +e.target.value; p.querySelector('#ngv').textContent = fmt(fee); };
    p.onclick = (e) => {
      const b = e.target.closest('[data-n]'); if (!b) return;
      api.panel(null);
      if (b.dataset.n === 'no') { api.sub(nA, 'Kami mundur dari negosiasi.'); talk('A', 1.5); setTimeout(() => api.finish({ ok: false }), 1600); return; }
      round++;
      talk('A', 1.8); api.sub(nA, `Kami tawarkan ${fmt(fee)} untuk ${pn}.`);
      setTimeout(() => {
        const ratio = fee / info.value;
        const pick = ratio >= 1.0 || (ratio >= 0.92 && Math.random() < 0.5);
        if (pick) {
          talk('B', 2); api.sub(nB, 'Tawaran diterima. Selamat, kita sepakat!'); api.title(`${I('handshake')} DEAL: ${fmt(fee)}`);
          A && A.setPose('clap'); setTimeout(() => api.finish({ ok: true, fee }), 2300);
        } else if (ratio >= 0.75 && round < 3) {
          const counter = Math.round(info.value * (1.12 - round * 0.04) * 10) / 10;
          talk('B', 2.5); B && B.setPose('cross'); api.sub(nB, `Belum cukup. Kami minta ${fmt(counter)}.`);
          fee = counter; setTimeout(() => ask(api), 2400);
        } else {
          talk('B', 2.6); B && B.setPose('protest'); api.sub(nB, round >= 3 ? 'Kami sudah buang waktu. Negosiasi selesai. Permisi.' : 'Itu bukan tawaran serius. Kami menolak.');
          if (round >= 3 || ratio < 0.6) setTimeout(() => api.finish({ ok: false }), 2600); else setTimeout(() => ask(api), 2600);
        }
      }, 1900);
    };
  };
  const shots = [
    { dur: 3.0, title: `${I('handshake')} RUANG NEGOSIASI`, cam: wide, who: nB, sub: `Kalian tertarik dengan ${pn}? Silakan, kami dengarkan.`, start: () => talk('B', 2.6) },
    { dur: 3.0, cam: camB, who: nA, sub: 'Kami punya proyek besar, dan dia bagian penting di dalamnya.', start: () => talk('A', 2.6) },
    { dur: 999, cam: camA, start: (api) => ask(api) },
  ];
  return runCutscene({ scene, camera: cam, shots, update, onSkip: (api) => { if (api.shot < 2) api.goto(2); } }).then((r) => r || { ok: false });
}

function fallbackNego(info) {
  const ok = confirm(`Tawar ${info.player.name} seharga nilai pasar?`);
  return { ok, fee: info.value };
}
