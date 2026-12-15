// GBL27 — presentasi pertandingan: wasit & hakim garis, walkout dari terowongan, replay (gol/offside/pelanggaran),
// highlight akhir laga, offside, dan pergantian pemain (pemain keluar/masuk). by OSCAR
import * as THREE from 'three';
import { Player3D, playerAssetReady } from './player3d.js';
import { PITCH } from './stadium.js';
import { I, cardIcon } from '../icons.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const REC_HZ = 30, REC_MAX = 30 * 12;
const SLOW = 0.6;

export function installExtras(Match, Ent) {
  const M = Match.prototype;

  // ---------------- pesan dengan ikon ----------------
  M.msgIcon = function (iconHtml, text, dur = 2) {
    const m = this.$('.msg'); m.innerHTML = iconHtml + ' ' + esc(text); m.classList.add('on');
    clearTimeout(this.msgTO); this.msgTO = setTimeout(() => m.classList.remove('on'), dur * 1000);
  };

  // ---------------- wasit & hakim garis ----------------
  M.setupOfficials = function () {
    this.officials = [];
    if (!playerAssetReady() || this.q < 1) return;
    const kit = { c1: '#151515', c2: '#ffd400', pat: 'n', sleeve: '#151515', shorts: '#151515', socks: '#151515', numColor: '#ffd400' };
    const mk = (role, i) => {
      const p = { name: '', num: '', height: 178 + i * 3, pool: 'EUR', id: 'off_' + role, look: { skin: [1, 2, 3][i], hair: [5, 1, 0][i], hairColor: 0, beard: i === 1 ? 1 : 0, face: i } };
      const h = new Player3D(p, kit, {});
      h.setShadow(this.q >= 2);
      this.scene.add(h.root);
      const o = { role, h, p, pos: new V3(), vel: new V3(), facing: 0, isOfficial: true };
      this.officials.push(o);
      return o;
    };
    this.ref = mk('ref', 0); this.linA = mk('far', 1); this.linB = mk('near', 2);
    this.ref.pos.set(-8, 0, 10); this.linA.pos.set(20, 0, -PITCH.HW - 0.7); this.linB.pos.set(-20, 0, PITCH.HW + 0.7);
  };

  M.offsideLine = function (T) {
    // garis offside untuk tim penyerang T: pemain lawan kedua terakhir (dalam koordinat u = x*dir)
    const opp = this.teams[1 - T.side];
    const us = opp.ents.map((o) => o.pos.x * T.dir).sort((a, b) => b - a);
    return Math.max(0, us[1] ?? 0);
  };

  M.updateOfficials = function (dt) {
    if (!this.officials || !this.officials.length) return;
    const b = this.ball.pos;
    const live = this.phase === 'play' || this.phase === 'restart' || this.phase === 'stop';
    if (live) {
      // wasit: diagonal dari bola, tidak menghalangi
      const r = this.ref;
      const sx = Math.sign(b.x || 1);
      const tgt = new V3(clamp(b.x - sx * 7, -PITCH.HL + 6, PITCH.HL - 6), 0, clamp(b.z + (b.z > 0 ? -9 : 9), -PITCH.HW + 3, PITCH.HW - 3));
      this.moveOfficial(r, tgt, 7.2, dt, Math.atan2(b.x - r.pos.x, b.z - r.pos.z));
      // hakim garis: ikuti garis offside di setengah lapangannya
      for (const [o, s, z] of [[this.linA, 1, -PITCH.HW - 0.7], [this.linB, -1, PITCH.HW + 0.7]]) {
        const T = this.teams.find((t) => -t.dir === s); // tim yang bertahan di gawang sisi s
        const atk = this.teams[1 - T.side];
        let x = s * this.offsideLine(atk);
        if (b.x * s > x * s) x = b.x;
        x = s > 0 ? clamp(x, 0, PITCH.HL) : clamp(x, -PITCH.HL, 0);
        this.moveOfficial(o, new V3(x, 0, z), 7.5, dt, z < 0 ? 0 : Math.PI);
      }
    }
  };

  M.moveOfficial = function (o, tgt, maxS, dt, face) {
    const d = tgt.clone().sub(o.pos); d.y = 0;
    const dist = d.length();
    const want = dist > 0.4 ? d.normalize().multiplyScalar(Math.min(maxS, dist * 1.3)) : new V3();
    o.vel.lerp(want, 1 - Math.exp(-dt * 4));
    o.pos.addScaledVector(o.vel, dt);
    o.facing = face;
  };

  M.drawOfficials = function (dt) {
    if (!this.officials) return;
    const adt = this.phase === 'replay' ? dt * SLOW : dt;
    for (const o of this.officials) {
      o.h.root.position.copy(o.pos);
      o.h.update(adt, o.vel, o.facing, this.wind, 'play');
      o.h.root.position.y = 0;
    }
  };

  // ---------------- perekam (untuk replay & highlight) ----------------
  M.recList = function () {
    if (!this._recList) this._recList = [...this.all, ...(this.officials || [])];
    return this._recList;
  };
  M.recWrap = function (e) {
    const h = e.h;
    if (h._play) return;
    h._play = h.play.bind(h);
    h.play = (a, d, o) => { if (!this.replaying) this.rec.acts.push([this.rec.n, e, a, d, o]); return h._play(a, d, o); };
  };
  M.recInit = function () {
    this.rec = { frames: [], acts: [], acc: 0, n: 0 };
    this.highlights = [];
    for (const e of this.recList()) this.recWrap(e);
  };
  M.recordStep = function (dt) {
    const R = this.rec; if (!R) return;
    R.acc += dt;
    if (R.acc < 1 / REC_HZ) return;
    R.acc -= 1 / REC_HZ;
    const list = this.recList();
    const d = new Float32Array(list.length * 5);
    list.forEach((e, i) => { d.set([e.pos.x, e.pos.z, e.facing, e.vel.x, e.vel.z], i * 5); });
    const b = this.ball.pos;
    R.frames.push({ n: R.n, list, d, b: [b.x, b.y, b.z] });
    R.n++;
    if (R.frames.length > REC_MAX) R.frames.shift();
    if (R.acts.length && R.acts[0][0] < R.n - REC_MAX) R.acts = R.acts.filter((a) => a[0] >= R.n - REC_MAX);
    if (this.pendingHL && this.realT >= this.pendingHL.t) { this.addHighlight(this.pendingHL.label, 5, this.pendingHL.icon); this.pendingHL = null; }
  };
  M.makeClip = function (secs, label, icon) {
    const R = this.rec; if (!R || R.frames.length < 15) return null;
    const k = Math.min(R.frames.length, Math.round(secs * REC_HZ));
    const frames = R.frames.slice(R.frames.length - k);
    const f0 = frames[0].n;
    const acts = R.acts.filter((a) => a[0] >= f0);
    return { frames, acts, f0, label, icon: icon || 'replay', min: Math.max(1, Math.round(this.clock)) };
  };
  M.addHighlight = function (label, secs, icon) {
    const c = this.makeClip(secs, label, icon);
    if (!c) return null;
    this.highlights.push(c);
    if (this.highlights.length > 12) this.highlights.shift();
    return c;
  };

  // ---------------- replay ----------------
  M.startReplay = function (clip, cb, opts = {}) {
    if (!clip || clip.frames.length < 10) { cb && cb(); return; }
    this.rp = { clip, t: 0, fired: 0, cb, camA: opts.camA ?? 0.7, speed: SLOW };
    this.phase = 'replay'; this.phaseT = 0; this.replaying = true; this.fade = 1;
    this.input.el.style.visibility = 'hidden';
    const bd = this.$('.rbadge'); bd.classList.remove('hidden');
    bd.querySelector('span').textContent = `${clip.label || ''} · ${clip.min}'`;
    for (const e of this.recList()) { if (e.h) { e.h.action = null; } e.pending = null; }
    this.ball.owner = null;
  };
  M.updateReplay = function (dt) {
    const P = this.rp; if (!P) return;
    P.t += dt * P.speed;
    this.fade = Math.max(0, this.fade - dt * 3);
    const fr = P.clip.frames, fi = P.t * REC_HZ;
    if (fi >= fr.length - 1) return this.endReplay();
    const i0 = Math.floor(fi), a = fi - i0;
    const F0 = fr[i0], F1 = fr[i0 + 1];
    const same = F0.list === F1.list;
    F0.list.forEach((e, i) => {
      const o = i * 5, d0 = F0.d, d1 = same ? F1.d : F0.d;
      e.pos.set(d0[o] + (d1[o] - d0[o]) * a, 0, d0[o + 1] + (d1[o + 1] - d0[o + 1]) * a);
      e.facing = d0[o + 2]; e.vel.set(d0[o + 3], 0, d0[o + 4]);
      if (e.h && e.h.root && !e.h.root.parent) this.scene.add(e.h.root);
    });
    const b = this.ball;
    b.pos.set(F0.b[0] + (F1.b[0] - F0.b[0]) * a, F0.b[1] + (F1.b[1] - F0.b[1]) * a, F0.b[2] + (F1.b[2] - F0.b[2]) * a);
    b.vel.set((F1.b[0] - F0.b[0]) * REC_HZ, (F1.b[1] - F0.b[1]) * REC_HZ, (F1.b[2] - F0.b[2]) * REC_HZ);
    const acts = P.clip.acts;
    while (P.fired < acts.length && acts[P.fired][0] - P.clip.f0 <= fi) {
      const [, e, an, d, o] = acts[P.fired++];
      if (e.h && e.h._play) e.h._play(an, d, o);
    }
    // sembunyikan pemain yang belum/tidak ada di klip
    if (!P.hid) { P.hid = true; const inClip = new Set(F0.list); for (const e of this.recList()) if (!inClip.has(e) && e.h) e.h.root.visible = false; }
  };
  M.endReplay = function () {
    const P = this.rp; if (!P) return;
    this.rp = null; this.replaying = false;
    this.$('.rbadge').classList.add('hidden');
    this.input.el.style.visibility = '';
    for (const e of this.recList()) { if (e.h) { e.h.root.visible = true; e.h.action = null; } e.vel.set(0, 0, 0); }
    this.fade = 1;
    // kembalikan posisi terakhir (saat sebelum replay)
    const last = this.rec.frames[this.rec.frames.length - 1];
    if (last) last.list.forEach((e, i) => { e.pos.set(last.d[i * 5], 0, last.d[i * 5 + 1]); e.facing = last.d[i * 5 + 2]; });
    if (last) this.ball.pos.set(last.b[0], last.b[1], last.b[2]);
    this.ball.vel.set(0, 0, 0);
    this.phase = 'post'; this.phaseT = 0;
    P.cb && P.cb();
  };
  M.replayCam = function (dt) {
    const P = this.rp; if (!P) return false;
    const f = this.ball.pos.clone(); f.y = Math.min(f.y, 2) * 0.5;
    const ang = P.camA + P.t * 0.22;
    const tgtPos = f.clone().add(new V3(Math.sin(ang) * 9.5, 2.8, Math.cos(ang) * 9.5));
    if (P.t < 0.05) { this.camPos.copy(tgtPos); this.camLook.copy(f); }
    const k = 1 - Math.exp(-dt * 5);
    this.camPos.lerp(tgtPos, k); this.camLook.lerp(f.add(new V3(0, 0.7, 0)), k * 1.4);
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
    return true;
  };

  // ---------------- berhenti (peluit) → replay → lanjut ----------------
  M.stopThen = function (label, secs, cb, icon, hl = true) {
    this.phase = 'stop'; this.phaseT = 0;
    this.stopInfo = { label, secs, cb, icon, hl };
    this.whistle && this.whistle();
  };
  M.updateStop = function (dt) {
    for (const e of this.all) { e.want = e.want || new V3(); e.want.multiplyScalar(0.85); this.moveEnt(e, dt); }
    if (!this.ball.owner) this.ball.step(dt, this.wind);
    this.recordStep(dt);
    if (this.phaseT > 1.1) {
      const S = this.stopInfo; this.stopInfo = null;
      const clip = S.hl ? this.addHighlight(S.label, S.secs + 1.1, S.icon) : this.makeClip(S.secs + 1.1, S.label, S.icon);
      this.startReplay(clip, S.cb, { camA: this.ball.pos.z > 0 ? 0.6 : 2.5 });
    }
  };

  // ---------------- offside ----------------
  M.checkOffsideAtPass = function (passer, rec) {
    this.offside = null;
    if (!rec || rec.team !== passer.team) return;
    if (this.phase === 'restart' && this.restart && ['throw', 'corner', 'goalkick'].includes(this.restart.type)) return;
    const d = rec.team.dir;
    const u = rec.pos.x * d;
    if (u <= 0.3) return;
    const line = this.offsideLine(rec.team);
    if (u > line + 0.35 && u > this.ball.pos.x * d + 0.35) this.offside = { e: rec, spot: rec.pos.clone(), t: 0 };
  };
  M.callOffside = function () {
    const o = this.offside; this.offside = null;
    const def = this.teams[1 - o.e.team.side];
    this.ball.owner = null;
    this.events.push({ type: 'offside', team: o.e.team.side, name: o.e.p.name, min: Math.round(this.clock) });
    const lin = o.spot.x > 0 ? this.linA : this.linB;
    if (lin) lin.h.play('wave', 2.2);
    this.msgIcon(I('offside'), `OFFSIDE! ${o.e.p.name}`, 2);
    this.say && this.say('offside', true);
    const spot = new V3(clamp(o.spot.x, -PITCH.HL + 2, PITCH.HL - 2), 0, clamp(o.spot.z, -PITCH.HW + 1, PITCH.HW - 1));
    this.stopThen('OFFSIDE', 3.2, () => this.startRestart('free', def, spot), 'offside', true);
  };

  // ---------------- walkout: pemain keluar dari terowongan & berbaris ----------------
  M.startWalkout = function () {
    const tz = (this.stadium.tunnel ? this.stadium.tunnel.z : -PITCH.HW - 5);
    this.phase = 'walkout'; this.phaseT = 0; this.woWave = 0;
    const set = (e, x, z, lx, tx) => { e.pos.set(x, 0, z); e.vel.set(0, 0, 0); e.facing = 0; if (e.h) e.h.facing = 0; e.wo = { st: 0, lx, tx, tz: -3.2, done: false }; };
    this.teams.forEach((T, s) => T.ents.forEach((e, i) => {
      const lx = s === 0 ? -0.75 : 0.75;
      set(e, lx, tz - 0.6 - i * 0.95, lx, (s === 0 ? -1 : 1) * (1.3 + i * 1.0));
    }));
    if (this.officials) {
      const pl = [[this.ref, 0, tz + 1.6, 0, 0], [this.linA, -0.75, tz + 0.7, -0.75, -12.6], [this.linB, 0.75, tz + 0.7, 0.75, 12.6]];
      for (const [o, x, z, lx, tx] of pl) if (o) set(o, x, z, lx, tx);
    }
    this.ball.place(0, 0);
    this.input.el.style.visibility = 'hidden';
    const sk = this.$('.wskip'); if (sk) sk.classList.remove('hidden');
    this.msg(`${this.teams[0].t.name} vs ${this.teams[1].t.name}`, 4);
    this.camPos.set(0, 5, -PITCH.HW + 12); this.camLook.set(0, 1, -PITCH.HW - 3);
  };
  M.updateWalkout = function (dt) {
    const list = [...this.all, ...(this.officials || [])];
    this.fade = Math.max(0, this.fade - dt * 1.5);
    let arrived = 0;
    for (const e of list) {
      const w = e.wo; if (!w) { arrived++; continue; }
      const tgt = w.st === 0 ? new V3(w.lx, 0, -PITCH.HW + 0.8) : new V3(w.tx, 0, w.tz);
      const d = tgt.sub(e.pos); d.y = 0;
      const L = d.length();
      if (L < 0.25) {
        if (w.st === 0) w.st = 1; else { w.done = true; e.vel.set(0, 0, 0); e.facing = 0; arrived++; continue; }
      }
      const sp = Math.min(2.1, L * 2);
      e.vel.lerp(d.normalize().multiplyScalar(sp), 1 - Math.exp(-dt * 5));
      e.pos.addScaledVector(e.vel, dt);
      e.facing = Math.atan2(e.vel.x, e.vel.z);
    }
    if ((arrived === list.length || this.phaseT > 20) && !this.woWave) {
      this.woWave = this.phaseT;
      for (const e of list) { e.vel.set(0, 0, 0); e.facing = 0; if (e.h) e.h.play('wave', 2.4); }
      this.excite = 1;
      this.msgIcon(I('ball'), 'Selamat datang di stadion!', 2.2);
    }
    if (this.woWave && this.phaseT - this.woWave > 2.8) this.endWalkout();
  };
  M.endWalkout = function () {
    if (this.phase !== 'walkout') return;
    for (const e of [...this.all, ...(this.officials || [])]) { e.wo = null; e.vel.set(0, 0, 0); if (e.h) e.h.action = null; }
    if (this.officials) { this.ref.pos.set(-6, 0, 9); this.linA.pos.set(10, 0, -PITCH.HW - 0.7); this.linB.pos.set(-10, 0, PITCH.HW + 0.7); }
    this.input.el.style.visibility = '';
    const sk = this.$('.wskip'); if (sk) sk.classList.add('hidden');
    this.fade = 1;
    this.setupKickoff(0, true);
    this.excite = 0.5;
  };
  M.walkoutCam = function (dt) {
    if (this.phase !== 'walkout') return false;
    const list = [...this.all];
    const c = new V3(); let n = 0;
    for (const e of list) if (e.wo && !e.wo.done) { c.add(e.pos); n++; }
    if (!n) { c.set(0, 0, -3); n = 1; } else c.divideScalar(n);
    c.x *= 0.6;
    const tgtPos = c.clone().add(new V3(0, 3.4, 11.5)), tgtLook = c.clone().add(new V3(0, 1.1, -2));
    const k = 1 - Math.exp(-dt * 1.6);
    this.camPos.lerp(tgtPos, k); this.camLook.lerp(tgtLook, k);
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
    return true;
  };

  // ---------------- pergantian pemain ----------------
  M.queueSub = function (team, out, inP) {
    this.subQueue = this.subQueue || [];
    this.subsUsed = this.subsUsed || [0, 0];
    if (this.subsUsed[team.side] >= 5 || !inP || !out) return false;
    if (this.subQueue.some((q) => q.out === out || q.inP === inP)) return false;
    this.subQueue.push({ team, out, inP });
    this.subsUsed[team.side]++;
    team.bench = team.bench.filter((p) => p !== inP);
    return true;
  };
  M.cpuSubs = function () {
    for (const T of this.teams) {
      if (T === this.userTeam || !T.bench || !T.bench.length) continue;
      for (const th of [60, 72, 80]) {
        const key = 'cs' + T.side + th;
        if (this.clock < th || this[key]) continue;
        this[key] = true;
        const cand = T.ents.filter((e) => !e.isGK && e !== this.balEnt && !(this.subQueue || []).some((q) => q.out === e)).sort((a, b) => a.stamina - b.stamina)[0];
        if (!cand) continue;
        const same = T.bench.find((p) => p.pos === cand.p.pos) || T.bench.find((p) => p.pos !== 'GK');
        if (same) this.queueSub(T, cand, same);
      }
    }
  };
  M.beginSub = function (cb) {
    const Q = this.subQueue; this.subQueue = [];
    this.subAnim = [];
    Q.forEach((q, k) => {
      const T = q.team, out = q.out;
      const idx = T.ents.indexOf(out); if (idx < 0) return;
      const kit = idx === 0 ? T.gkKit : T.kit;
      const opts = { gk: idx === 0, blob: this.q < 2 ? this.blobMat : null };
      const h = this.makeHuman(q.inP, kit, opts);
      h.setShadow(this.q >= 2);
      this.scene.add(h.root);
      const ne = new Ent(this, q.inP, T, out.idx, out.slot, h);
      ne.pos.set((k - (Q.length - 1) / 2) * 1.6, 0, -PITCH.HW - 1.2);
      ne.facing = 0; h.facing = 0;
      T.ents[idx] = ne;
      if (this.user === out) this.user = ne;
      out.isOut = true;
      this.subbedOut = this.subbedOut || []; this.subbedOut.push(out);
      this.subAnim.push({ out, ne, hf: false, exit: new V3((k - (Q.length - 1) / 2) * 1.6 + 0.8, 0, -PITCH.HW - 1.6), into: new V3(clamp(out.pos.x * 0.3, -12, 12), 0, -PITCH.HW + 9) });
      this.recWrap(ne);
      this.msgIcon(I('sub'), `${T.t.short}: ${out.p.name} keluar, ${q.inP.name} masuk`, 3);
    });
    this.all = [...this.teams[0].ents, ...this.teams[1].ents];
    this._recList = null;
    this.subCb = cb;
    this.phase = 'sub'; this.phaseT = 0;
  };
  M.updateSub = function (dt) {
    this.fade = Math.max(0, this.fade - dt * 3);
    for (const e of this.all) { e.want = e.want || new V3(); e.want.multiplyScalar(0.8); if (!this.subAnim.some((s) => s.ne === e)) this.moveEnt(e, dt); }
    let done = true;
    const walk = (e, tgt, sp) => {
      const d = tgt.clone().sub(e.pos); d.y = 0; const L = d.length();
      if (L < 0.3) { e.vel.set(0, 0, 0); return true; }
      e.vel.lerp(d.normalize().multiplyScalar(Math.min(sp, L * 2)), 1 - Math.exp(-dt * 4));
      e.pos.addScaledVector(e.vel, dt); e.facing = Math.atan2(e.vel.x, e.vel.z);
      return false;
    };
    for (const s of this.subAnim) {
      const a = walk(s.out, s.exit, 1.6);
      const b = this.phaseT > 0.6 ? walk(s.ne, s.into, 3.4) : false;
      if (!s.hf && s.out.pos.distanceTo(s.ne.pos) < 1.5 && this.phaseT > 0.5) { s.hf = true; s.out.h.play('highfive', 1.5); s.ne.h.play('highfive', 1.5); }
      if (!a || !b) done = false;
      s.out.h.root.position.copy(s.out.pos);
      s.out.h.update(dt, s.out.vel, s.out.facing, this.wind, 'play');
    }
    if (done || this.phaseT > 9) {
      for (const s of this.subAnim) this.scene.remove(s.out.h.root);
      this.subAnim = [];
      const cb = this.subCb; this.subCb = null;
      this.phase = 'post';
      cb && cb();
    }
  };
  M.subCam = function (dt) {
    if (this.phase !== 'sub' || !this.subAnim || !this.subAnim.length) return false;
    const s = this.subAnim[0];
    const c = s.out.pos.clone().lerp(s.ne.pos, 0.5);
    const tgtPos = c.clone().add(new V3(0, 4.5, 13)), tgtLook = c.clone().add(new V3(0, 1, -1));
    const k = 1 - Math.exp(-dt * 2);
    this.camPos.lerp(tgtPos, k); this.camLook.lerp(tgtLook, k);
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
    return true;
  };
  // menu ganti pemain (dari menu jeda)
  M.openSubMenu = function () {
    const T = this.userTeam; if (!T) return;
    const box = this.$('.pbox');
    const used = (this.subsUsed || [0, 0])[T.side];
    let sel = null;
    const draw = () => {
      const xi = T.ents.map((e, i) => `<div class="sbr ${sel === e ? 'on' : ''} ${(this.subQueue || []).some((q) => q.out === e) ? 'q' : ''}" data-x="${i}"><b>${e.p.num}</b> ${esc(e.p.name)} <span>${e.p.pos}</span><i style="width:${Math.round(e.stamina * 100)}%"></i></div>`).join('');
      const bn = (T.bench || []).map((p, i) => `<div class="sbr" data-b="${i}"><b>${p.num}</b> ${esc(p.name)} <span>${p.pos}</span><em>${p.ovr}</em></div>`).join('') || '<p class="hint">Tidak ada cadangan.</p>';
      box.innerHTML = `<h2>${I('sub')} Ganti Pemain <small>(${used}/5)</small></h2><div class="subcols"><div><h4>Keluar ${sel ? '' : '— pilih'}</h4>${xi}</div><div><h4>Masuk ${sel ? '— pilih' : ''}</h4>${bn}</div></div><button data-a="subback">${I('back')} Kembali</button>`;
    };
    draw();
    box.onclick = (ev) => {
      const r = ev.target.closest('[data-x],[data-b],[data-a]'); if (!r) return;
      ev.stopPropagation();
      if (r.dataset.a === 'subback') { box.onclick = null; this.buildPauseBox(); return; }
      if (r.dataset.x !== undefined) { const e = T.ents[+r.dataset.x]; if (e === this.balEnt) { this.msg('Pemain Become a Legend tidak bisa diganti', 1.5); return; } sel = e; draw(); return; }
      if (r.dataset.b !== undefined && sel) {
        const p = T.bench[+r.dataset.b];
        if (this.queueSub(T, sel, p)) this.msgIcon(I('sub'), `Pergantian ${sel.p.name} → ${p.name} (saat bola mati)`, 2.5);
        else this.msg('Tidak bisa (maks 5 pergantian)', 1.5);
        box.onclick = null; this.buildPauseBox();
      }
    };
  };

  // ---------------- akhir laga: highlight ----------------
  M.showFulltime = function () {
    this.phase = 'fulltime'; this.phaseT = 0;
    this.input.el.style.visibility = 'hidden';
    const H = this.highlights;
    const el = document.createElement('div');
    el.className = 'ftm';
    const goals = this.events.filter((e) => e.type === 'goal');
    el.innerHTML = `<div class="ftbox"><h2>${I('whistle')} Pertandingan Selesai</h2>
      <div class="ftsc"><b>${esc(this.teams[0].t.short)}</b><span>${this.score[0]} - ${this.score[1]}</span><b>${esc(this.teams[1].t.short)}</b></div>
      <div class="ftg">${goals.map((g) => `<p>${I('ball')} ${g.min}' ${esc(g.name)}</p>`).join('')}</div>
      <div class="ftl">${H.map((h, i) => `<button data-h="${i}">${I(h.icon || 'replay')} ${h.min}' ${esc(h.label)}</button>`).join('')}</div>
      <div class="ftb"><button class="hl" data-ft="all">${I('highlight')} Tonton Semua Highlight</button><button class="go" data-ft="go">Lanjut ${I('play')}</button></div></div>`;
    this.hud.appendChild(el);
    this.ftEl = el;
    const playFrom = (i, single) => {
      if (i >= H.length || (single && i > single.i)) { el.classList.remove('hidden'); this.phase = 'fulltime'; this.input.el.style.visibility = 'hidden'; return; }
      el.classList.add('hidden');
      this.startReplay(H[i], () => playFrom(i + 1, single), { camA: i * 1.3 });
    };
    el.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.ft === 'go') { el.remove(); this.finish(false); }
      else if (b.dataset.ft === 'all') playFrom(0);
      else if (b.dataset.h !== undefined) playFrom(+b.dataset.h, { i: +b.dataset.h });
    });
  };

  M.extraCam = function (dt) {
    const on = this.replayCam(dt) || this.walkoutCam(dt) || this.subCam(dt);
    if (on !== this._camOn) { this._camOn = on; const r = this.$('.radar'); if (r) r.style.visibility = on ? 'hidden' : ''; }
    return on;
  };
}
