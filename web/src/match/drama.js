// GBL27 — drama pertandingan: cek VAR oleh wasit (lari ke monitor pinggir lapangan), pemain ribut/dorong-dorongan,
// wasit digeruduk protes, tambahan waktu (babak 2 lebih lama), komentator suara, kamera POV Become a Legend,
// dan mulai laga di tengah pertandingan (pemain cadangan). by OSCAR
import * as THREE from 'three';
import { PITCH } from './stadium.js';
import { I } from '../icons.js';
import * as AU from '../audio.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

export function installDrama(Match) {
  const M = Match.prototype;

  M.say = function (k, force) { if (this.cfg.commentary !== false && this.running) AU.say(k, force); };

  // ---------- inisialisasi (dipanggil sebelum walkout) ----------
  const origWalkout = M.startWalkout;
  M.startWalkout = function () {
    // tambahan waktu: babak 1 = 1–3 menit, babak 2 = 3–7 menit (lebih banyak)
    this.addMin = [ri(1, 3), ri(3, 7)];
    this.addShown = [false, false];
    this.varSpots = 0;
    this.buildDramaHUD();
    if (this.cfg.balCam && this.cfg.balCam !== 'tv' && this.balEnt) this.setupPOV(this.cfg.balCam);
    const sm = this.cfg.startMin || 0;
    if (sm > 0) {
      // pemain cadangan: laga sudah berjalan, kamu masuk di menit sm
      if (this.cfg.startScore) this.score = this.cfg.startScore.slice();
      if (sm >= 45) { this.half = 2; for (const T of this.teams) T.dir *= -1; this.realT = (sm / 90) * this.durSec; }
      else this.realT = (sm / 90) * this.durSec;
      this.clock = sm;
      this.fade = 1;
      const T = this.teams[Math.random() < 0.5 ? 0 : 1];
      this.startRestart('throw', T, new V3(-T.dir * 8, 0, PITCH.HW));
      this.msgIcon(I('sub'), `Menit ${sm}' — ${this.balEnt ? this.balEnt.p.name : 'Kamu'} masuk ke lapangan!`, 3.2);
      return;
    }
    origWalkout.call(this);
  };
  const origEndWalkout = M.endWalkout;
  M.endWalkout = function () {
    const was = this.phase === 'walkout';
    origEndWalkout.call(this);
    if (was) setTimeout(() => this.say('opening', true), 600);
  };

  M.buildDramaHUD = function () {
    const d = document.createElement('div');
    d.className = 'varb hidden';
    d.innerHTML = `<div class="varb-i">${I('var')}</div><div class="varb-t"><b>CEK VAR</b><span></span></div><div class="varb-bar"><i></i></div>`;
    this.hud.appendChild(d);
    const a = document.createElement('div');
    a.className = 'addb hidden';
    this.hud.appendChild(a);
  };
  M.varBanner = function (title, sub, prog) {
    const b = this.$('.varb');
    if (title == null) { b.classList.add('hidden'); return; }
    b.classList.remove('hidden');
    b.querySelector('b').textContent = title;
    b.querySelector('span').textContent = sub || '';
    b.querySelector('i').style.width = Math.round(clamp(prog ?? 0, 0, 1) * 100) + '%';
  };
  M.showAddBoard = function (n) {
    const a = this.$('.addb');
    a.innerHTML = `<small>TAMBAHAN WAKTU</small><b>+${n}</b>`;
    a.classList.remove('hidden');
    clearTimeout(this.addTO); this.addTO = setTimeout(() => a.classList.add('hidden'), 4500);
    // ofisial keempat mengangkat papan
    if (this.linB) this.linB.h.play('holdup', 3);
  };

  // ---------- jam & tambahan waktu ----------
  M.tickClock = function (dt) {
    this.realT += dt;
    this.clock = (this.realT / this.durSec) * 90;
    const h = this.half - 1, base = this.half === 1 ? 45 : 90, add = this.addMin[h];
    if (!this.addShown[h] && this.clock >= base - 0.4) { this.addShown[h] = true; this.showAddBoard(add); this.msgIcon(I('clock'), `Tambahan waktu ${add} menit`, 2.4); }
    const extra = (add / 90) * this.durSec;
    if (this.half === 1 && this.clock >= 45 + add && (this.ballSafe() || this.realT > this.durSec / 2 + extra + 8)) { this.phase = 'half'; this.phaseT = 0; this.msg('Babak pertama selesai', 3); this.whistle(); return true; }
    if (this.half === 2 && this.clock >= 90 + add && (this.ballSafe() || this.realT > this.durSec + extra + 10)) { this.finish(false); return true; }
    return false;
  };
  M.clockText = function () {
    const base = this.half === 1 ? 45 : 90;
    if (this.clock >= base) { const over = this.clock - base; return `${base}+${Math.floor(over) + 1}'`; }
    const m = Math.floor(this.clock), s = Math.floor((this.clock % 1) * 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // ---------- keributan setelah pelanggaran keras & wasit digeruduk ----------
  M.startScuffle = function (by, on, card, red) {
    this.drama = { t: 0, list: [] };
    const ref = this.ref;
    // rekan korban mendorong pelaku
    const mates = on.team.ents.filter((e) => e !== on && !e.isGK).sort((a, b) => a.pos.distanceTo(by.pos) - b.pos.distanceTo(by.pos));
    const hot = card || Math.random() < 0.45;
    if (hot && mates[0] && mates[0].pos.distanceTo(by.pos) < 22) {
      this.drama.list.push({ e: mates[0], tgt: by, act: 'push', r: 0.9, did: false });
      this.drama.pushed = by;
      if (mates[1] && mates[1].pos.distanceTo(by.pos) < 25) this.drama.list.push({ e: mates[1], tgt: by, act: 'argue', r: 1.4, did: false });
    }
    // rekan pelaku menggeruduk wasit, protes keputusan
    if (ref) {
      const prot = by.team.ents.filter((e) => !e.isGK).sort((a, b) => a.pos.distanceTo(ref.pos) - b.pos.distanceTo(ref.pos));
      const n = card ? (red ? 4 : 3) : 2;
      const used = new Set(this.drama.list.map((x) => x.e));
      prot.filter((e) => !used.has(e)).slice(0, n).forEach((e, i) => this.drama.list.push({ e, tgt: ref, act: 'protest', r: 1.3 + i * 0.35, did: false, ang: i * 1.6 }));
      if (card) by.h.play('protest', 2.4);
      this.drama.refSpot = on.pos.clone().add(new V3(on.team.dir * -2.2, 0, 1.6));
    }
    this.drama.dur = hot || card ? 3.6 : 2.2;
  };
  M.dramaStep = function (dt) {
    const D = this.drama; if (!D) return;
    D.t += dt;
    for (const x of D.list) {
      const tp = x.tgt.pos.clone();
      if (x.ang != null) tp.add(new V3(Math.cos(x.ang + D.t * 0.2) * x.r, 0, Math.sin(x.ang + D.t * 0.2) * x.r));
      const d = Math.hypot(tp.x - x.e.pos.x, tp.z - x.e.pos.z);
      if (d > x.r + 0.25) this.goTo(x.e, tp, d > 6, x.r);
      else {
        x.e.want = x.e.want || new V3(); x.e.want.set(0, 0, 0);
        x.e.facing = Math.atan2(x.tgt.pos.x - x.e.pos.x, x.tgt.pos.z - x.e.pos.z);
        if (!x.did || (x.act !== 'push' && x.e.h.action == null)) {
          x.did = true;
          x.e.h.play(x.act, x.act === 'push' ? 0.9 : 1.8);
          if (x.act === 'push' && D.pushed) {
            D.pushed.h.play('pushed', 1.1); D.pushed.stunT = 1;
            const dir = D.pushed.pos.clone().sub(x.e.pos).setY(0).normalize();
            D.pushed.vel.addScaledVector(dir, 2.5);
            this.excite = 0.9;
            this.msgIcon(I('fight'), 'Pemain saling dorong! Wasit menengahi', 2);
          }
          if (x.act === 'protest') { x.e.facing = Math.atan2(x.tgt.pos.x - x.e.pos.x, x.tgt.pos.z - x.e.pos.z); }
        }
      }
    }
    if (this.ref && D.refSpot) {
      const r = this.ref; const d = r.pos.distanceTo(D.refSpot);
      if (d > 0.5) this.moveOfficial(r, D.refSpot, 6.5, dt, Math.atan2(D.refSpot.x - r.pos.x, D.refSpot.z - r.pos.z));
      else { r.vel.multiplyScalar(0.8); if (D.list[0]) r.facing = Math.atan2(D.list[0].e.pos.x - r.pos.x, D.list[0].e.pos.z - r.pos.z); }
    }
  };
  const origUpdateStop = M.updateStop;
  M.updateStop = function (dt) {
    const D = this.drama;
    if (D && D.t < D.dur) {
      this.dramaStep(dt);
      for (const e of this.all) { e.want = e.want || new V3(); if (!D.list.some((x) => x.e === e)) e.want.multiplyScalar(0.85); this.moveEnt(e, dt); }
      this.separate();
      if (!this.ball.owner) this.ball.step(dt, this.wind);
      this.recordStep(dt);
      this.phaseT = Math.min(this.phaseT, 0.5);
      return;
    }
    if (D) this.drama = null;
    return origUpdateStop.call(this, dt);
  };
  const origUpdOff = M.updateOfficials;
  M.updateOfficials = function (dt) {
    if (this.phase === 'var') return this.varOfficials(dt);
    if (this.drama && this.phase === 'stop') {
      const r = this.ref; const keep = r && r.pos.clone();
      origUpdOff.call(this, dt);
      if (r) { r.pos.copy(keep); this.dramaStep(0); }
      return;
    }
    origUpdOff.call(this, dt);
  };

  // ---------- CEK VAR ----------
  M.buildVarMonitor = function () {
    if (this.varMon) return this.varMon;
    const g = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.6, metalness: 0.4 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.25, 10), dark); pole.position.y = 0.62; g.add(pole);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.5), dark); base.position.y = 0.03; g.add(base);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.08), dark); box.position.y = 1.5; g.add(box);
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160;
    const x = cv.getContext('2d');
    x.fillStyle = '#1d6b2e'; x.fillRect(0, 0, 256, 160);
    x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineWidth = 3; x.strokeRect(14, 14, 228, 132); x.beginPath(); x.moveTo(128, 14); x.lineTo(128, 146); x.stroke();
    x.fillStyle = '#ffffff'; x.font = 'bold 30px sans-serif'; x.fillText('VAR', 18, 46);
    for (let i = 0; i < 6; i++) { x.fillStyle = i < 3 ? '#e8e8e8' : '#222'; x.beginPath(); x.arc(60 + i * 28, 100 + (i % 2) * 14, 6, 0, 7); x.fill(); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.54), new THREE.MeshBasicMaterial({ map: tex }));
    scr.position.set(0, 1.5, 0.045); g.add(scr);
    // tenda kecil (pembatas) di belakang monitor
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.7), dark); hood.position.set(0, 2.0, -0.12); g.add(hood);
    g.position.set(4, 0, PITCH.HW + 2.6);
    g.rotation.y = Math.PI; // layar menghadap lapangan
    g.visible = false;
    this.scene.add(g);
    this.varMon = g;
    return g;
  };
  // kind: 'goal' | 'pen'. cb(stands:boolean)
  M.startVar = function (kind, cb, benefitSide) {
    const mon = this.buildVarMonitor(); mon.visible = true;
    // monitor di pinggir lapangan terdekat dari wasit, jadi cek VAR hanya beberapa detik
    mon.position.x = this.ref ? clamp(this.ref.pos.x, -38, 38) : 4;
    const overturn = Math.random() < (kind === 'goal' ? 0.3 : 0.35);
    const review = 2 + Math.random() * 3; // cek VAR beberapa detik
    this.phase = 'var'; this.phaseT = 0;
    this.input.el.style.visibility = 'hidden'; this.$('.radar').style.visibility = 'hidden';
    this.varS = { kind, cb, overturn, review, st: 0, t: 0 };
    this.whistle();
    if (this.ref) this.ref.h.play('ear', 2.4);
    this.msgIcon(I('var'), kind === 'goal' ? 'Gol sedang dicek VAR…' : 'Penalti sedang dicek VAR…', 2.2);
    this.varBanner('CEK VAR', kind === 'goal' ? 'Kemungkinan pelanggaran sebelum gol' : 'Meninjau kontak di kotak penalti', 0);
    // pemain mengerubungi wasit
    const ref = this.ref;
    if (ref) {
      const opp = this.teams[1 - (benefitSide ?? 0)];
      this.drama = { t: 0, dur: 99, list: [] };
      opp.ents.filter((e) => !e.isGK).sort((a, b) => a.pos.distanceTo(ref.pos) - b.pos.distanceTo(ref.pos)).slice(0, 4)
        .forEach((e, i) => this.drama.list.push({ e, tgt: ref, act: 'protest', r: 1.5 + i * 0.3, did: false, ang: i * 1.5 }));
    }
    this.excite = 0.7;
  };
  M.varOfficials = function (dt) {
    const S = this.varS, r = this.ref; if (!S) return;
    if (!r) return;
    const mon = this.varMon.position;
    const spot = new V3(mon.x, 0, mon.z - 1.0);
    if (S.st === 1) {
      const d = r.pos.distanceTo(spot);
      this.moveOfficial(r, spot, 8.5, dt, Math.atan2(spot.x - r.pos.x, spot.z - r.pos.z));
      if (d < 0.5) { S.st = 2; S.t = 0; r.vel.set(0, 0, 0); r.facing = 0; r.h.play('tvsign', 1.6); }
    } else if (S.st >= 2) { r.vel.multiplyScalar(0.8); r.facing = 0; }
    else r.vel.multiplyScalar(0.85);
  };
  M.updateVar = function (dt) {
    const S = this.varS, b = this.ball;
    S.t += dt;
    // pemain: yang protes mengejar wasit, lainnya pelan berjalan
    if (this.drama && S.st < 2) this.dramaStep(dt);
    for (const e of this.all) {
      e.want = e.want || new V3();
      if (!this.drama || !this.drama.list.some((x) => x.e === e) || S.st >= 2) e.want.multiplyScalar(0.9);
      this.moveEnt(e, dt);
    }
    this.separate();
    if (!b.owner) { b.vel.multiplyScalar(0.96); b.step(dt, this.wind); }
    if (S.st === 0 && S.t > 1.8) { S.st = 1; S.t = 0; this.varBanner('CEK VAR', 'Wasit menuju monitor pinggir lapangan', 0.1); }
    if (S.st === 1 && S.t > 5) { S.st = 2; S.t = 0; if (this.ref) { this.ref.pos.set(this.varMon.position.x, 0, this.varMon.position.z - 1); this.ref.h.play('tvsign', 1.6); } }
    if (S.st === 2) {
      // wasit meninjau tayangan di monitor
      this.varBanner('CEK VAR', 'Wasit meninjau tayangan ulang…', 0.15 + 0.85 * Math.min(1, S.t / (S.review + 1.6)));
      if (S.t > 1.6 && this.ref && (this.ref.h.action == null) && Math.random() < dt * 0.6) this.ref.h.play('ear', 1.4);
      if (S.t > S.review + 1.6) {
        S.st = 3; S.t = 0;
        if (this.ref) this.ref.h.play('tvsign', 1.5);
        const txt = S.kind === 'goal' ? (S.overturn ? 'GOL DIANULIR' : 'GOL SAH') : (S.overturn ? 'PENALTI DIBATALKAN' : 'PENALTI TETAP');
        this.varBanner('KEPUTUSAN VAR', txt, 1);
        this.msgIcon(I('var'), txt, 2.4);
        this.excite = 1;
        this.whistle();
      }
    }
    if (S.st === 3 && S.t > 2.2) {
      this.varBanner(null);
      this.input.el.style.visibility = ''; this.$('.radar').style.visibility = '';
      this.drama = null;
      this.varMon.visible = false;
      this.varS = null;
      if (this.ref) this.ref.pos.set(this.varMon.position.x, 0, PITCH.HW - 4);
      this.phase = 'stop'; // keadaan transisi, cb akan mengatur fase berikutnya
      S.cb(!S.overturn);
    }
  };
  M.varCam = function (dt) {
    if (this.phase !== 'var' || !this.varS) return false;
    const r = this.ref; if (!r) return false;
    const S = this.varS;
    let pos, look;
    if (S.st >= 2) {
      // kamera dari sisi lapangan: wasit di depan monitor
      const m = this.varMon.position;
      pos = new V3(m.x - 3.2, 2.1, m.z - 3.6); look = new V3(m.x - 0.2, 1.35, m.z - 0.4);
    } else {
      const c = r.pos.clone();
      pos = c.clone().add(new V3(-5, 3.2, 6.5)); look = c.clone().add(new V3(0, 1.2, 0));
    }
    const k = 1 - Math.exp(-dt * 2.5);
    this.camPos.lerp(pos, k); this.camLook.lerp(look, k * 1.3);
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
    return true;
  };

  // ---------- kamera Become a Legend: POV mata pemain / belakang pemain ----------
  M.setupPOV = function (mode) {
    // kamera BAL selalu di belakang pemain (bukan dari mata). 'pov' lama = belakang dekat.
    mode = mode === 'far' ? 'far' : 'back';
    this.pov = { mode, yaw: this.balEnt.team.dir > 0 ? Math.PI / 2 : -Math.PI / 2, look: new V3(), pos: new V3(), init: false };
    const inp = this.input, od = inp.dir.bind(inp);
    inp.dir = () => {
      const d = od();
      if (this.pov && this.pov.active && d.active) {
        const fx = Math.sin(this.pov.yaw), fz = Math.cos(this.pov.yaw);
        const rx = -fz, rz = fx;
        const x = rx * d.x + fx * -d.z, z = rz * d.x + fz * -d.z;
        d.x = x; d.z = z;
      }
      return d;
    };
  };
  M.povCam = function (dt) {
    const P = this.pov, e = this.balEnt;
    const live = P && e && (this.phase === 'play' || this.phase === 'restart' || this.phase === 'stop');
    if (P) {
      P.active = !!live;
      if (e.h.root.visible !== !(live && P.mode === 'pov')) e.h.root.visible = !(live && P.mode === 'pov');
      const fov = live ? (P.mode === 'far' ? 48 : 58) : 36, near = live ? 0.2 : 0.5;
      if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.near = near; this.camera.updateProjectionMatrix(); }
    }
    if (!live) return false;
    const b = this.ball;
    // arah pandang: ke arah serangan, condong ke bola
    const toB = b.pos.clone().sub(e.pos); toB.y = 0;
    const atk = e.team.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    let want = atk;
    if (toB.length() > 0.5) {
      const by = Math.atan2(toB.x, toB.z);
      let dA = by - atk; while (dA > Math.PI) dA -= 2 * Math.PI; while (dA < -Math.PI) dA += 2 * Math.PI;
      want = atk + clamp(dA, -1.25, 1.25) * 0.75;
    }
    let dy = want - P.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    P.yaw += dy * (1 - Math.exp(-dt * 2.2));
    const f = new V3(Math.sin(P.yaw), 0, Math.cos(P.yaw));
    const sc = e.h.scale || 1;
    let pos, look;
    if (P.mode === 'pov') {
      pos = e.pos.clone().add(new V3(0, 1.64 * sc + Math.sin(performance.now() * 0.012) * Math.min(0.03, e.vel.length() * 0.004), 0)).addScaledVector(f, 0.16);
      look = pos.clone().addScaledVector(f, 12); look.y = 0.6;
      const bl = b.pos.clone(); if (bl.distanceTo(e.pos) < 30) look.lerp(bl, 0.35);
    } else {
      const far = P.mode === 'far';
      pos = e.pos.clone().addScaledVector(f, far ? -6.5 : -3.9).add(new V3(0, (far ? 3.3 : 2.15) * sc, 0));
      look = e.pos.clone().addScaledVector(f, far ? 7 : 5).add(new V3(0, 0.9, 0));
      const bl = b.pos.clone(); if (bl.distanceTo(e.pos) < 25) look.lerp(bl, 0.25);
    }
    if (!P.init) { P.pos.copy(pos); P.look.copy(look); P.init = true; }
    P.pos.lerp(pos, 1 - Math.exp(-dt * (P.mode === 'pov' ? 18 : 5)));
    P.look.lerp(look, 1 - Math.exp(-dt * 5));
    this.camera.position.copy(P.pos); this.camera.lookAt(P.look);
    this.camPos.copy(P.pos); this.camLook.copy(P.look);
    if (this.tri) this.tri.visible = false;
    if (P.mode === 'pov' && this.ring) this.ring.visible = false;
    return true;
  };
  const origExtra = M.extraCam;
  M.extraCam = function (dt) {
    if (origExtra.call(this, dt)) { if (this.pov) this.povCam(dt); return true; }
    if (this.varCam(dt)) { if (this.pov) { this.pov.active = false; this.balEnt.h.root.visible = true; if (this.camera.fov !== 36) { this.camera.fov = 36; this.camera.near = 0.5; this.camera.updateProjectionMatrix(); } } return true; }
    return this.povCam(dt);
  };
}
