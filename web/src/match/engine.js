// Mesin pertandingan GBL27
import * as THREE from 'three';
import { Human, mat, shade } from './human.js';
import { Player3D, playerAssetReady, setPlayerLOD } from './player3d.js';
import { installDrama } from './drama.js';
import { I, cardIcon } from '../icons.js';
import { Stadium, PITCH } from './stadium.js';
import { Ball, BALL_R, groundPassSpeed, lobVelocity } from './ball.js';
import { Input } from './input.js';
import { isLight } from '../db.js';
import { installExtras } from './extras.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

const SLOT_UV = {
  '4-3-3': [[-1, 0], [-0.62, -0.78], [-0.72, -0.27], [-0.72, 0.27], [-0.62, 0.78], [-0.3, -0.38], [-0.45, 0], [-0.3, 0.38], [0.05, -0.72], [0.15, 0], [0.05, 0.72]],
  '4-4-2': [[-1, 0], [-0.62, -0.78], [-0.72, -0.27], [-0.72, 0.27], [-0.62, 0.78], [-0.25, -0.75], [-0.35, -0.2], [-0.35, 0.2], [-0.25, 0.75], [0.12, -0.18], [0.12, 0.18]],
  '4-2-3-1': [[-1, 0], [-0.62, -0.78], [-0.72, -0.27], [-0.72, 0.27], [-0.62, 0.78], [-0.45, -0.2], [-0.45, 0.2], [-0.05, -0.7], [-0.1, 0], [-0.05, 0.7], [0.18, 0]],
  '3-5-2': [[-1, 0], [-0.72, -0.4], [-0.75, 0], [-0.72, 0.4], [-0.35, -0.82], [-0.45, 0], [-0.28, -0.3], [-0.28, 0.3], [-0.35, 0.82], [0.12, -0.18], [0.12, 0.18]],
};

class Ent {
  constructor(match, p, team, idx, slot, human) {
    Object.assign(this, { match, p, team, idx, slot, h: human });
    this.pos = new V3(); this.vel = new V3(); this.facing = 0;
    this.stamina = 1; this.tackleCD = 0; this.lostCD = 0; this.kickCD = 0; this.thinkT = Math.random() * 0.3;
    this.receiving = 0; this.slideT = 0; this.stunT = 0; this.pending = null; this.decision = null;
    this.isGK = idx === 0;
    this.stats = { goals: 0, assists: 0, passes: 0, passOk: 0, shots: 0, tackles: 0 };
  }
  get a() { return this.p.attrs; }
  maxSpeed(sprint) {
    const base = 5.4 + this.a.spd * 0.033; // ~8.4 m/s di 90
    const st = 0.75 + this.stamina * 0.25;
    return (sprint ? base : base * 0.7) * st * (this.match.ball.owner === this ? 0.92 : 1);
  }
  dirTo(v) { return Math.atan2(v.x - this.pos.x, v.z - this.pos.z); }
}

export class Match {
  constructor(container, cfg) {
    this.cfg = cfg;
    this.container = container;
    this.settings = cfg.settings;
    this.q = cfg.settings.quality ?? 2;
    mat.hq = this.q >= 2;
    setPlayerLOD(this.q);
    this.wind = new V3(rnd(3), 0, rnd(3)); this.windT = new V3().copy(this.wind);
    this.night = Math.random() < 0.5;
    this.setupRenderer();
    this.setupScene();
    this.input = new Input(container);
    this.buildHUD();
    this.score = [0, 0]; this.events = []; this.shots = [0, 0]; this.possT = [0.01, 0.01];
    this.clock = 0; this.half = 1; this.realT = 0;
    this.durSec = (cfg.duration || 6) * 60;
    this.phase = 'intro'; this.phaseT = 0;
    this.teams[0].dir = 1; this.teams[1].dir = -1;
    this.kickoffTeam = 0;
    this.excite = 0.2;
    this.camPos = new V3(0, 30, 50); this.camLook = new V3();
    this.fade = 1;
    this.ballPath = []; this.ballPathT = 0; this.lastPasser = null;
    this.paused = false;
    this.last = performance.now();
    this.running = true;
    this.setupKickoff(0, true);
    this.recInit();
    this.startWalkout();
    this.loop = this.loop.bind(this);
    window.__match = this;
    requestAnimationFrame(this.loop);
  }

  // ===================== SETUP =====================
  setupRenderer() {
    const r = new THREE.WebGLRenderer({ antialias: this.q >= 1, powerPreference: 'high-performance' });
    const target = [380, 720, 1080][this.q] || 1080;
    const pr = Math.min(window.devicePixelRatio || 1, Math.max(this.q === 0 ? 0.8 : 1, target / Math.min(window.innerHeight, window.innerWidth)));
    r.setPixelRatio(pr);
    r.setSize(window.innerWidth, window.innerHeight);
    r.shadowMap.enabled = this.q >= 1;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    this.container.appendChild(r.domElement);
    r.domElement.className = 'gl';
    this.renderer = r;
    this.onResize = () => { r.setSize(window.innerWidth, window.innerHeight); this.camera.aspect = window.innerWidth / window.innerHeight; this.camera.updateProjectionMatrix(); };
    window.addEventListener('resize', this.onResize);
  }

  setupScene() {
    const s = (this.scene = new THREE.Scene());
    const sky = this.night ? [0x050a1a, 0x1a2540] : [0x6fa8dc, 0xcfe6ff];
    s.background = new THREE.Color(sky[0]);
    s.fog = new THREE.Fog(sky[1], 140, 320);
    this.camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.5, 600);
    const hemi = new THREE.HemisphereLight(this.night ? 0x8fa6ff : 0xdfefff, 0x3a5a2a, this.night ? 0.9 : 1.1);
    s.add(hemi);
    const sun = new THREE.DirectionalLight(this.night ? 0xfff6e0 : 0xfff2d6, this.night ? 1.8 : 2.4);
    sun.position.set(-30, 70, 40);
    sun.castShadow = this.q >= 1;
    sun.shadow.mapSize.set(this.q >= 2 ? 2048 : 1024, this.q >= 2 ? 2048 : 1024);
    const sc = sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 10; sc.far = 160;
    sun.shadow.bias = -0.0005;
    s.add(sun); s.add(sun.target);
    this.sun = sun;
    if (this.night) { const fill = new THREE.DirectionalLight(0xdde6ff, 0.8); fill.position.set(40, 60, -40); s.add(fill); }
    const H = this.cfg.home, A = this.cfg.away;
    this.stadium = new Stadium(s, this.q, [H.kit.c1, H.kit.c2], [A.kit.c1, A.kit.c2], H.team.short);
    this.ball = new Ball(s);
    // tim
    const blobMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false });
    this.blobMat = blobMat;
    this.teams = [H, A].map((T, side) => {
      const kit = { ...T.kit };
      kit.numColor = isLight(kit.c1) ? (isLight(kit.c2) ? '#111111' : kit.c2) : (isLight(kit.c2) ? kit.c2 : '#ffffff');
      kit.shorts = kit.shorts || (isLight(kit.c1) ? (isLight(kit.c2) ? '#1a1a2e' : kit.c2) : '#ffffff');
      if (kit.shorts === kit.c1 && !isLight(kit.c1)) kit.shorts = '#111111';
      kit.socks = kit.socks || kit.c1;
      const gkKit = side === 0 ? { c1: '#2ee6a6', c2: '#0b3d2e', pat: 'p', shorts: '#0b3d2e', socks: '#2ee6a6', numColor: '#0b3d2e' } : { c1: '#ff8a00', c2: '#2b1400', pat: 'p', shorts: '#2b1400', socks: '#ff8a00', numColor: '#2b1400' };
      const formation = T.formation || '4-3-3';
      const slots = SLOT_UV[formation] || SLOT_UV['4-3-3'];
      const team = { side, t: T.team, kit, gkKit, formation, slots, ents: [], dir: side === 0 ? 1 : -1, bench: (T.bench || []).slice() };
      T.xi.forEach((p, i) => {
        const hk = i === 0 ? gkKit : kit, ho = { gk: i === 0, blob: this.q < 2 ? blobMat : null };
        const h = this.makeHuman(p, hk, ho);
        h.setShadow(this.q >= 2);
        s.add(h.root);
        const e = new Ent(this, p, team, i, slots[i], h);
        team.ents.push(e);
      });
      return team;
    });
    this.all = [...this.teams[0].ents, ...this.teams[1].ents];
    // indikator pemain dikendalikan
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 32), new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: 0.9, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; s.add(ring); this.ring = ring;
    const tri = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.35, 3), new THREE.MeshBasicMaterial({ color: 0xffe14d }));
    tri.rotation.x = Math.PI; s.add(tri); this.tri = tri;
    // target operan
    const pr = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.5, 24), new THREE.MeshBasicMaterial({ color: 0x4dd2ff, transparent: true, opacity: 0.8, depthWrite: false }));
    pr.rotation.x = -Math.PI / 2; pr.position.y = 0.03; pr.visible = false; s.add(pr); this.passRing = pr;
    // user
    this.userSide = this.cfg.userSide;
    this.userTeam = this.userSide != null && this.userSide >= 0 ? this.teams[this.userSide] : null;
    this.balEnt = this.cfg.balPlayerId && this.userTeam ? this.userTeam.ents.find((e) => e.p.id === this.cfg.balPlayerId) : null;
    this.user = this.balEnt || (this.userTeam ? this.userTeam.ents[9] : null);
    this.autoPress = this.settings.autoPress !== false;
    this.setupOfficials();
  }

  makeHuman(p, kit, opts) { return playerAssetReady() ? new Player3D(p, kit, opts) : new Human(p, kit, opts); }

  buildPauseBox() {
    const assistNames = ['MANUAL', 'SEDANG', 'PENUH'];
    const camNames = ['Dekat', 'Normal', 'Lebar'];
    this.$('.pbox').innerHTML = `<h2>${I('pause')} Jeda</h2>
          <button data-a="resume">${I('play')} Lanjutkan</button>
          ${this.userTeam ? `<button data-a="sub">${I('sub')} Ganti Pemain</button>` : ''}
          <button data-a="ap">Auto Pres: ${this.autoPress ? 'ON' : 'OFF'}</button>
          <button data-a="assist">Bantuan Oper: ${assistNames[this.passAssist]}</button>
          <button data-a="cam">${I('camera')} Kamera: ${camNames[this.camMode]}</button>
          ${this.highlights && this.highlights.length ? `<button data-a="hl">${I('highlight')} Highlight (${this.highlights.length})</button>` : ''}
          <button data-a="quit">${I('close')} Keluar Pertandingan</button>`;
  }

  buildHUD() {
    const H = document.createElement('div');
    H.className = 'hud';
    const t0 = this.teams[0], t1 = this.teams[1];
    H.innerHTML = `
      <div class="sb">
        <span class="kc" style="background:${t0.kit.c1}"></span><b class="tn">${t0.t.short}</b>
        <b class="sc">0 - 0</b><b class="tn">${t1.t.short}</b><span class="kc" style="background:${t1.kit.c1}"></span>
        <span class="clk">00:00</span>
      </div>
      <div class="topr">
        <div class="hb pz">${I('pause')}</div>
      </div>
      <div class="wind">${I('wind')} <span></span></div>
      <div class="rbadge hidden">${I('replay')} <b>REPLAY</b> <span></span><button class="rskip">${I('skip')} Lewati</button></div>
      <div class="pname"><span class="nm"></span><div class="stam"><i></i></div></div>
      <div class="power"><i></i></div>
      <canvas class="radar" width="210" height="136"></canvas>
      <div class="msg"></div>
      <button class="wskip hidden">${I('skip')} Lewati</button>
      <div class="fade"></div>
      <div class="pausem hidden">
        <div class="pbox"></div>
      </div>`;
    this.container.appendChild(H);
    this.hud = H;
    this.$ = (s) => H.querySelector(s);
    this.radar = this.$('.radar').getContext('2d');
    const refreshAP = () => { this.$('[data-a=ap]').textContent = 'Auto Pres: ' + (this.autoPress ? 'ON' : 'OFF'); };
    const tap = (el, fn) => { el.addEventListener('click', fn); };
    tap(this.$('.pz'), () => this.setPause(true));
    const assistNames = ['MANUAL', 'SEDANG', 'PENUH'];
    const camNames = ['Dekat', 'Normal', 'Lebar'];
    this.camMode = this.settings.camera ?? 1;
    this.passAssist = this.settings.passAssist ?? 2;
    this.buildPauseBox();
    this.$('.wskip').addEventListener('click', () => this.endWalkout());
    this.$('.rskip').addEventListener('click', () => this.endReplay());
    this.$('.pausem').addEventListener('click', (e) => {
      const bt = e.target.closest && e.target.closest('[data-a]'); const a = bt && bt.dataset.a;
      if (a === 'resume') this.setPause(false);
      if (a === 'ap') { this.autoPress = !this.autoPress; refreshAP(); }
      if (a === 'assist') { this.passAssist = (this.passAssist + 1) % 3; this.buildPauseBox(); }
      if (a === 'cam') { this.camMode = (this.camMode + 1) % 3; this.buildPauseBox(); }
      if (a === 'sub') { this.openSubMenu(); return; }
      if (a === 'hl') {
        const H = this.highlights; let i = 0; const ph = this.phase, snap = this.snapshotState();
        this.setPause(false);
        const next = () => { if (i < H.length) this.startReplay(H[i++], next, { camA: i }); else { this.restoreState(snap); this.phase = ph; } };
        next(); return;
      }
      if (a === 'quit') { if (confirm('Keluar? Pertandingan dianggap kalah 0-3 di mode karier.')) this.finish(true); }
    });
    refreshAP();
    if (!this.userTeam) this.input.el.style.display = 'none';
  }

  setPause(p) { this.paused = p; this.$('.pausem').classList.toggle('hidden', !p); this.last = performance.now(); if (p) this.buildPauseBox(); }

  snapshotState() {
    return { ents: this.recList().map((e) => [e, e.pos.clone(), e.vel.clone(), e.facing]), ball: this.ball.pos.clone(), bvel: this.ball.vel.clone(), owner: this.ball.owner };
  }
  restoreState(S) {
    for (const [e, p, v, f] of S.ents) { e.pos.copy(p); e.vel.copy(v); e.facing = f; }
    this.ball.pos.copy(S.ball); this.ball.vel.copy(S.bvel); this.ball.owner = S.owner; this.fade = 0;
  }

  msg(text, dur = 2) { const m = this.$('.msg'); m.textContent = text; m.classList.add('on'); clearTimeout(this.msgTO); this.msgTO = setTimeout(() => m.classList.remove('on'), dur * 1000); }

  // ===================== POSISI =====================
  shapePos(e, out) {
    const T = e.team, d = T.dir;
    const b = this.ball.pos;
    const ballU = (b.x * d) / PITCH.HL;
    const owner = this.ball.owner;
    const attacking = owner ? owner.team === T : (this.ball.lastTouch === T.side);
    let u = e.slot[0] * 36 + ballU * 24 + (attacking ? 14 : -2);
    let v = e.slot[1] * (attacking ? 29 : 21) + b.z * d * (attacking ? 0.2 : 0.38);
    if (e.slot[0] <= -0.6) u = Math.min(u, attacking ? 18 : 10); // bek tidak terlalu maju
    if (e.slot[0] >= 0) u = Math.max(u, -12);
    // ruang di belakang bola saat bertahan
    if (!attacking) u = Math.min(u, ballU * PITCH.HL + 4 + e.slot[0] * 6);
    u = clamp(u, -PITCH.HL + 4, PITCH.HL - 6);
    v = clamp(v, -PITCH.HW + 2, PITCH.HW - 2);
    return out.set(u * d, 0, v * d);
  }

  gkPos(e, out) {
    const d = e.team.dir, gx = -d * PITCH.HL, b = this.ball.pos;
    const dist = Math.hypot(b.x - gx, b.z);
    const k = clamp(dist * 0.08, 0.6, 5);
    const ang = Math.atan2(b.z, (b.x - gx) * d);
    return out.set(gx + d * Math.cos(ang) * k, 0, clamp(Math.sin(ang) * k * 1.4, -2.8, 2.8));
  }

  // ===================== KICKOFF & RESTART =====================
  setupKickoff(teamSide, instant) {
    if (this.subQueue && this.subQueue.length && this.phase !== 'sub' && this.phase !== 'walkout') return this.beginSub(() => this.setupKickoff(teamSide, instant));
    this.restart = { type: 'kickoff', team: this.teams[teamSide], spot: new V3(0, 0, 0), t: 0, waitAI: 1.4 };
    this.phase = 'restart'; this.phaseT = 0;
    this.placeForRestart(instant);
    this.restartPlaced = true;
  }

  placeForRestart() {
    const R = this.restart, b = this.ball;
    b.owner = null; b.inGoal = false;
    b.place(R.spot.x, R.spot.z);
    this.shot = null; this.passInfo = null;
    for (const e of this.all) { e.receiving = 0; e.pending = null; e.slideT = 0; e.stunT = 0; e.h.action = null; }
    const tmp = new V3();
    for (const e of this.all) {
      if (e.isGK) this.gkPos(e, tmp); else this.shapePos(e, tmp);
      if (R.type === 'kickoff') {
        // semua di setengah lapangan sendiri
        const u = tmp.x * e.team.dir;
        if (u > -1.5) tmp.x = -e.team.dir * (1.5 + Math.random() * 3);
        if (e.team !== R.team && Math.hypot(tmp.x, tmp.z) < 9.5) tmp.z = Math.sign(tmp.z || 1) * 10;
      }
      e.pos.copy(tmp); e.vel.set(0, 0, 0);
      e.facing = e.team.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      e.h.facing = e.facing;
    }
    // pengambil
    let taker;
    if (R.type === 'goalkick') taker = R.team.ents[0];
    else {
      let best = 1e9;
      for (const e of R.team.ents) { if (e.isGK) continue; const d = e.pos.distanceTo(R.spot); if (d < best) { best = d; taker = e; } }
      if (R.type === 'kickoff') taker = R.team.ents[9];
      if (R.type === 'penalty') taker = R.team.ents.slice().sort((a, b) => b.a.sht - a.a.sht)[0];
    }
    R.taker = taker;
    const goalX = R.team.dir * PITCH.HL;
    const toward = new V3(R.type === 'throw' ? R.spot.x : goalX, 0, R.type === 'throw' ? 0 : 0).sub(R.spot);
    if (R.type === 'goalkick' || R.type === 'kickoff' || R.type === 'free' || R.type === 'penalty') toward.set(R.team.dir, 0, 0);
    if (R.type === 'corner') toward.set(-R.spot.x * 0.3, 0, -R.spot.z).normalize();
    if (R.type === 'throw') toward.set(R.team.dir * 0.5, 0, -Math.sign(R.spot.z)).normalize();
    toward.normalize();
    taker.pos.copy(R.spot).addScaledVector(toward, R.type === 'throw' ? 0.25 : -0.6);
    if (R.type === 'throw') taker.pos.z = R.spot.z;
    taker.facing = Math.atan2(toward.x, toward.z); taker.h.facing = taker.facing;
    if (R.type === 'kickoff') { const m = R.team.ents[10]; m.pos.set(-R.team.dir * 0.5, 0, 2.5); }
    if (R.type === 'penalty') {
      // semua keluar kotak
      for (const e of this.all) if (e !== taker && !(e.isGK && e.team !== R.team)) {
        if (Math.abs(e.pos.x - R.spot.x) < 20 && Math.abs(e.pos.z) < 22) { e.pos.x = R.spot.x - R.team.dir * 21; e.pos.z = (e.idx - 5) * 3; }
      }
      const gk = this.teams[1 - R.team.side].ents[0];
      gk.pos.set(R.team.dir * (PITCH.HL - 0.2), 0, 0);
    }
    // lawan minimal 9 m
    for (const e of this.all) {
      if (e.team === R.team || (R.type === 'penalty' && e.isGK)) continue;
      const d = e.pos.distanceTo(R.spot);
      if (d < 9.2 && R.type !== 'throw') { const dv = e.pos.clone().sub(R.spot).setY(0); if (dv.lengthSq() < 0.01) dv.set(-R.team.dir, 0, 0); dv.normalize(); e.pos.copy(R.spot).addScaledVector(dv, 9.3); }
      if (R.type === 'throw' && d < 2.5) e.pos.z -= Math.sign(R.spot.z) * 3;
      e.pos.x = clamp(e.pos.x, -PITCH.HL + 0.5, PITCH.HL - 0.5); e.pos.z = clamp(e.pos.z, -PITCH.HW + 0.5, PITCH.HW - 0.5);
    }
    for (const e of this.all) { e.h.root.position.copy(e.pos); }
    if (R.type === 'throw') b.place(taker.pos.x, taker.pos.z - Math.sign(R.spot.z) * 0.3, 2.1);
    if (this.userTeam && !this.balEnt) { if (R.team === this.userTeam) this.user = taker; else this.user = this.nearestTo(this.userTeam, R.spot, true); }
    R.t = 0;
  }

  nearestTo(team, p, noGK) {
    let best = null, bd = 1e9;
    for (const e of team.ents) { if (noGK && e.isGK) continue; const d = e.pos.distanceToSquared(p); if (d < bd) { bd = d; best = e; } }
    return best;
  }

  startRestart(type, team, spot) {
    if (this.phase === 'goal' || this.phase === 'end') return;
    if (this.subQueue && this.subQueue.length && this.phase !== 'sub') return this.beginSub(() => this.startRestart(type, team, spot));
    this.restart = { type, team, spot: spot.clone().setY(0), t: 0, waitAI: type === 'corner' ? 1.6 : type === 'penalty' ? 2 : 1.2 };
    this.phase = 'restart'; this.phaseT = 0; this.restartPlaced = false;
    const names = { throw: 'Lemparan ke dalam', corner: 'Tendangan sudut', goalkick: 'Tendangan gawang', free: 'Tendangan bebas', penalty: 'PENALTI!' };
    this.msg(`${names[type]} — ${team.t.short}`, 1.5);
  }

  // ===================== AKSI BOLA =====================
  kick(e, vel, spin, kind, opts = {}) {
    // windup kecil sebelum kontak, agar animasi natural
    if (e.pending) return;
    e.pending = { vel, spin: spin || new V3(), kind, t: kind === 'throw' ? 0.3 : kind === 'shot' ? 0.16 : 0.12, opts };
    const power = clamp(vel.length() / 30, 0.25, 1);
    if (kind === 'throw') e.h.play('throw', 0.6);
    else if (kind === 'header') e.h.play('header', 0.5);
    else e.h.play('kick', kind === 'shot' ? 0.45 : 0.38, { power, foot: e.p.foot === 'L' ? 'L' : 'R' });
    e.facing = Math.atan2(vel.x, vel.z);
  }

  releaseKick(e) {
    const P = e.pending; e.pending = null;
    const b = this.ball;
    if (b.owner !== e && P.kind !== 'header' && P.kind !== 'volley') return; // bola sudah direbut
    b.owner = null;
    b.vel.copy(P.vel); b.spin.copy(P.spin);
    if (P.kind === 'throw') b.pos.y = 2.0;
    else if (b.pos.y < BALL_R + 0.01) b.pos.y = BALL_R + (P.vel.y > 0.5 ? 0.03 : 0);
    b.lastTouch = e.team.side; b.lastToucher = e;
    e.lostCD = 0.45; e.kickCD = 0.3;
    this.passInfo = null;
    if (P.kind === 'pass' || P.kind === 'through' || P.kind === 'lob' || P.kind === 'throw' || P.kind === 'cross') {
      e.stats.passes++;
      const rec = P.opts.receiver;
      if (rec) { rec.receiving = 3.5; this.passInfo = { from: e, to: rec, t: 0, target: P.opts.target }; if (this.userTeam === e.team && !this.balEnt) this.user = rec; }
      this.checkOffsideAtPass(e, rec);
    } else if (P.kind === 'shot') this.offside = null;
    if (P.kind === 'shot') {
      e.stats.shots++; this.shots[e.team.side]++;
      this.evalShot(e, P.opts.quality || 0.5);
    }
    this.ballPathT = 0;
  }

  evalShot(e, quality) {
    const b = this.ball, opp = this.teams[1 - e.team.side], gk = opp.ents[0];
    const path = b.predict(3, this.wind);
    const gx = e.team.dir * PITCH.HL;
    let cross = null;
    for (let i = 0; i < path.length; i++) if (path[i].x * e.team.dir >= PITCH.HL) { cross = { p: path[i], t: (i + 1) / 30 }; break; }
    this.shot = null;
    this.missShot = { team: e.team, t: this.realT };
    if (!cross) return;
    const onTarget = Math.abs(cross.p.z) < PITCH.GOAL_W / 2 && cross.p.y < PITCH.GOAL_H;
    if (!onTarget) return;
    this.missShot = null;
    // titik intersep kiper: posisi di jalur saat x = posisi kiper
    let ip = null, it = 0;
    for (let i = 0; i < path.length; i++) if ((path[i].x - gk.pos.x) * e.team.dir >= -0.2) { ip = path[i]; it = (i + 1) / 30; break; }
    if (!ip) { ip = cross.p; it = cross.t; }
    const lateral = Math.hypot(ip.z - gk.pos.z, 0) - 0.5;
    const height = ip.y;
    const reach = 1.2 + it * (3.5 + gk.a.gk * 0.03);
    const gkSkill = (gk.a.gk || 60) / 100;
    let pSave = 0.25 + gkSkill * 0.6 - quality * 0.45 - Math.max(0, lateral - 1) * 0.12 - Math.max(0, height - 1.9) * 0.25;
    if (lateral > reach) pSave = 0.02;
    pSave = clamp(pSave * (this.cfg.difficulty >= 4 && opp === this.userTeam ? 0.9 : 1), 0.03, 0.93);
    const saved = Math.random() < pSave;
    this.shot = { team: e.team, by: e, ip, it, t: 0, saved, gk, cross, catch: saved && b.vel.length() < 24 && Math.random() < 0.55 };
    const dir = Math.sign((ip.z - gk.pos.z) * -e.team.dir) || 1;
    if (lateral > 0.4) gk.h.play('dive', 1.3, { dir: -dir });
    else gk.h.play('catch', 0.7);
    gk.diving = { target: new V3(ip.x, 0, ip.z), t: 0, dur: Math.max(0.25, it) };
  }

  // pilih penerima operan
  pickReceiver(e, dirV, through) {
    let best = null, bs = -1e9;
    const hasDir = dirV && dirV.lengthSq() > 0.01;
    const fwd = hasDir ? dirV.clone().normalize() : new V3(Math.sin(e.facing), 0, Math.cos(e.facing));
    for (const m of e.team.ents) {
      if (m === e) continue;
      const d = m.pos.clone().sub(e.pos); const dist = d.length();
      if (dist < 3) continue;
      d.normalize();
      const cos = d.dot(fwd);
      let s = cos * 3 - dist * 0.03;
      if (cos < 0.35) s -= 5;
      if (m.isGK) s -= 2.5;
      if (through) s += (m.pos.x - e.pos.x) * e.team.dir * 0.04;
      // jalur terblokir?
      const lane = this.laneOpen(e.pos, m.pos, e.team);
      s += Math.min(lane, 4) * 0.35;
      if (s > bs) { bs = s; best = m; }
    }
    return best;
  }

  laneOpen(a, b, team) {
    let mn = 99;
    const ab = b.clone().sub(a); const L2 = ab.lengthSq();
    for (const o of this.teams[1 - team.side].ents) {
      const t = clamp(o.pos.clone().sub(a).dot(ab) / L2, 0, 1);
      const p = a.clone().addScaledVector(ab, t);
      mn = Math.min(mn, p.distanceTo(o.pos));
    }
    return mn;
  }

  doPass(e, rec, kind, powerHold = 0) {
    const b = this.ball;
    if (!rec) return;
    const assist = e.team === this.userTeam && !e.aiKick ? this.passAssist : 2;
    let target = rec.pos.clone();
    let dist = target.distanceTo(b.pos);
    const lob = kind === 'lob' || kind === 'cross';
    // lead: posisi penerima ke depan
    let lead = rec.vel.clone();
    if (kind === 'through') {
      const ahead = new V3(e.team.dir, 0, 0).multiplyScalar(6 + dist * 0.12);
      ahead.z = clamp(rec.vel.z * 0.5, -3, 3);
      target.add(ahead);
    }
    for (let it = 0; it < 2; it++) {
      dist = target.distanceTo(b.pos);
      const tArr = lob ? 0.65 + dist * 0.028 : dist / (groundPassSpeed(dist, 5) * 0.75);
      if (kind !== 'through') target = rec.pos.clone().addScaledVector(lead, tArr * 0.8);
    }
    target.x = clamp(target.x, -PITCH.HL + 1, PITCH.HL - 1); target.z = clamp(target.z, -PITCH.HW + 1, PITCH.HW - 1);
    dist = target.distanceTo(b.pos);
    // akurasi
    const skill = e.a.pas / 100;
    const pressure = this.pressureOn(e);
    let err = (1.05 - skill) * 0.16 * (1 + pressure * 0.8);
    if (assist === 2) err *= 0.35; else if (assist === 1) err *= 0.65;
    if (assist === 0 && e.team === this.userTeam) {
      // manual: arah dari stick, kekuatan dari lama tahan
      const dv = this.input.dir();
      if (dv.active) { const ang = Math.atan2(dv.x, dv.z); const pd = clamp(8 + powerHold * 40, 8, 45); target = b.pos.clone().add(new V3(Math.sin(ang) * pd, 0, Math.cos(ang) * pd)); dist = pd; }
    }
    const ang = Math.atan2(target.x - b.pos.x, target.z - b.pos.z) + gauss() * err;
    let vel;
    if (lob) {
      const T = (kind === 'cross' ? 0.75 : 0.65) + dist * 0.028;
      const tgt = b.pos.clone().add(new V3(Math.sin(ang) * dist, 0, Math.cos(ang) * dist));
      vel = lobVelocity(b.pos, tgt, T);
    } else {
      const sp = groundPassSpeed(dist * (1 + gauss() * err * 0.5), clamp(3.5 + dist * 0.08, 3.5, 8));
      vel = new V3(Math.sin(ang) * sp, 0, Math.cos(ang) * sp);
    }
    const spin = new V3(0, rnd(lob ? 6 : 2), 0);
    this.kick(e, vel, spin, kind, { receiver: rec, target });
  }

  pressureOn(e) {
    let mn = 99;
    for (const o of this.teams[1 - e.team.side].ents) mn = Math.min(mn, o.pos.distanceTo(e.pos));
    return clamp((4 - mn) / 4, 0, 1);
  }

  doShoot(e, power, aimDir) {
    const d = e.team.dir, gx = d * PITCH.HL;
    const gk = this.teams[1 - e.team.side].ents[0];
    let tz;
    if (aimDir && aimDir.active && Math.abs(aimDir.z) > 0.25) tz = Math.sign(aimDir.z) * (PITCH.GOAL_W / 2 - 0.55);
    else tz = gk.pos.z > 0 ? -(PITCH.GOAL_W / 2 - 0.6) : PITCH.GOAL_W / 2 - 0.6;
    const p = clamp(power, 0.15, 1);
    let ty = 0.25 + p * 1.55;
    const dist = Math.hypot(gx - e.pos.x, tz - e.pos.z);
    const skill = e.a.sht / 100;
    const pres = this.pressureOn(e);
    const err = (1.08 - skill) * (0.5 + p * 0.9) * (1 + pres) * (0.5 + dist / 30);
    const tzE = tz + gauss() * err * 1.8, tyE = ty + gauss() * err * 0.9 + Math.max(0, p - 0.85) * 2.2;
    const vh = (15 + p * 15) * (0.75 + skill * 0.3);
    const T = dist / vh;
    const dx = gx - e.pos.x, dz = tzE - e.pos.z, L = Math.hypot(dx, dz);
    const vel = new V3((dx / L) * vh * 1.04, ((Math.max(0.15, tyE) - this.ball.pos.y) / T + (9.81 * T) / 2) * 1.04, (dz / L) * vh * 1.04);
    const spin = new V3(0, (tz > e.pos.z ? -1 : 1) * d * (p < 0.55 ? 9 : 3), 0);
    const quality = clamp(skill * 0.6 + p * 0.2 - dist / 80 - pres * 0.15 + 0.2, 0.05, 1);
    this.kick(e, vel, spin, 'shot', { quality });
  }

  // ===================== LOOP =====================
  loop(now) {
    if (!this.running) return;
    requestAnimationFrame(this.loop);
    let dt = (now - this.last) / 1000; this.last = now;
    if (dt > 0.1) dt = 0.1;
    if (this.input.pressed.pause) this.setPause(!this.paused);
    if (!this.paused) {
      // langkah fisika tetap
      this.acc = (this.acc || 0) + dt;
      const step = 1 / 60;
      let n = 0;
      const maxN = this.q === 0 ? 4 : 6;
      while (this.acc >= step && n < maxN) { this.update(step); this.acc -= step; n++; }
      if (n >= maxN) this.acc = 0;
      // HP ringan: gambar maksimal 30 fps (fisika tetap 60 Hz)
      this.visAcc = (this.visAcc || 0) + dt;
      if (this.q > 0 || this.visAcc >= 1 / 32) {
        this.updateVisuals(Math.min(0.1, this.visAcc)); this.visAcc = 0;
        this.input.endFrame();
        this.renderer.render(this.scene, this.camera);
        return;
      }
      this.input.endFrame();
      return;
    }
    this.input.endFrame();
    this.renderer.render(this.scene, this.camera);
  }

  update(dt) {
    this.phaseT += dt;
    // angin berubah perlahan
    if (Math.random() < dt * 0.2) this.windT.set(rnd(4), 0, rnd(4));
    this.wind.lerp(this.windT, dt * 0.3);
    for (const e of this.all) { e.tackleCD -= dt; e.lostCD -= dt; e.kickCD -= dt; e.receiving -= dt; e.stunT -= dt; }

    if (this.phase === 'walkout') return this.updateWalkout(dt);
    if (this.phase === 'replay') return this.updateReplay(dt);
    if (this.phase === 'stop') return this.updateStop(dt);
    if (this.phase === 'sub') return this.updateSub(dt);
    if (this.phase === 'var') return this.updateVar(dt);
    if (this.phase === 'fulltime' || this.phase === 'post') return;
    if (this.phase === 'intro') { if (this.phaseT > 0.1) this.phase = 'restart'; return; }
    if (this.phase === 'restart') return this.updateRestart(dt);
    if (this.phase === 'goal') return this.updateGoal(dt);
    if (this.phase === 'half') { if (this.phaseT > 3) { this.swapSides(); } return; }
    if (this.phase === 'end') return;

    // jam
    if (this.tickClock(dt)) return;

    this.playStep(dt);
  }

  ballSafe() { return !this.shot && Math.abs(this.ball.pos.x) < 35; }

  whistle() { this.excite = 0.3; }

  swapSides() {
    this.half = 2; this.realT = this.durSec / 2;
    for (const T of this.teams) T.dir *= -1;
    this.setupKickoff(1 - this.kickoffTeam);
    this.msg('Babak kedua', 2);
  }

  playStep(dt) {
    const b = this.ball;
    // input pengguna
    if (this.user) this.userControl(dt);
    // AI
    for (const e of this.all) if (e !== this.user || this.userIdle) this.ai(e, dt);
    // gerak pemain
    for (const e of this.all) this.moveEnt(e, dt);
    this.separate();
    // kick pending
    for (const e of this.all) if (e.pending) { e.pending.t -= dt; if (e.pending.t <= 0) this.releaseKick(e); }
    // bola
    if (b.owner) this.dribble(b.owner, dt);
    else {
      b.inGoal = Math.abs(b.pos.x) > PITCH.HL && Math.abs(b.pos.z) < PITCH.GOAL_W / 2 && b.pos.y < PITCH.GOAL_H;
      const ev = b.step(dt, this.wind);
      if (ev === 'post') { this.msg('MEMBENTUR TIANG!', 1.2); this.excite = 0.8; this.shot = null; }
      this.checkSave(dt);
      this.checkPickup();
    }
    if (b.owner) this.possT[b.owner.team.side] += dt;
    if (this.passInfo) { this.passInfo.t += dt; if (this.passInfo.t > 4) this.passInfo = null; }
    this.ballPathT -= dt;
    if (this.ballPathT <= 0) { this.ballPath = b.owner ? [] : b.predict(3, this.wind); this.ballPathT = 0.12; }
    this.checkOut();
    this.recordStep(dt);
    if (this.offside) { this.offside.t += dt; if (this.offside.t > 6) this.offside = null; }
    this.cpuSubs();
    this.excite = Math.max(0.15, this.excite - dt * 0.15);
    // kegembiraan penonton saat dekat gawang
    const near = PITCH.HL - Math.abs(b.pos.x);
    if (near < 20) this.excite = Math.max(this.excite, 0.35 + (20 - near) / 40);
  }

  // ---------- kontrol pengguna ----------
  userControl(dt) {
    const I = this.input, u = this.user, b = this.ball;
    const dv = I.dir();
    const attack = b.owner ? b.owner.team === this.userTeam : (b.lastTouch === this.userSide && this.passInfo && this.passInfo.from.team === this.userTeam);
    I.setLabels(!!attack || (b.owner && b.owner.team === this.userTeam));
    this.userIdle = !dv.active;
    // ganti pemain otomatis
    if (!this.balEnt) {
      if (b.owner && b.owner.team === this.userTeam) this.user = b.owner;
      else if (!b.owner && !(this.passInfo && this.passInfo.from.team === this.userTeam)) {
        const n = this.nearestTo(this.userTeam, b.pos, true);
        if (n !== this.user && n.pos.distanceTo(b.pos) + 4 < this.user.pos.distanceTo(b.pos)) { this.switchT = (this.switchT || 0) + dt; if (this.switchT > 0.4 && this.settings.autoSwitch !== false) { this.user = n; this.switchT = 0; } }
        else this.switchT = 0;
      }
    }
    const me = this.user;
    const hasBall = b.owner === me;
    if (dv.active) {
      const sprint = I.btn.sprint;
      const sp = me.maxSpeed(sprint) * dv.mag;
      me.want = new V3(dv.x, 0, dv.z).normalize().multiplyScalar(sp);
      me.sprinting = sprint;
    } else if (!this.userIdle) me.want = new V3();
    if (hasBall) {
      // operan
      // PASS: tekan = umpan datar; tahan lama = umpan lambung (di sayap sepertiga akhir otomatis jadi crossing)
      const inFinal = me.pos.x * me.team.dir > 25 && Math.abs(me.pos.z) > 14;
      if (I.released.pass !== undefined) {
        const lofted = I.released.pass > 0.55 || (inFinal && I.released.pass > 0.3);
        this.doPass(me, this.pickReceiver(me, dv.active ? new V3(dv.x, 0, dv.z) : null, false), lofted ? (inFinal ? 'cross' : 'lob') : 'pass', lofted ? Math.min(1, I.released.pass - 0.3) : I.released.pass);
      } else if (I.released.through !== undefined) {
        const rec = this.pickReceiver(me, dv.active ? new V3(dv.x, 0, dv.z) : null, true);
        this.doPass(me, rec, I.released.through > 0.6 && rec && rec.pos.distanceTo(me.pos) > 18 ? 'lob' : 'through', I.released.through);
      } else if (I.released.shoot !== undefined) this.doShoot(me, Math.min(1, 0.2 + I.released.shoot * 1.1), dv);
    } else if (b.owner && b.owner.team !== this.userTeam) {
      // bertahan
      if (I.pressed.pass && !this.balEnt) {
        let best = null, bd = 1e9;
        for (const e of this.userTeam.ents) { if (e === me || e.isGK) continue; const d = e.pos.distanceTo(b.pos); if (d < bd) { bd = d; best = e; } }
        if (best) this.user = best;
      }
      if (I.btn.press && me.pos.distanceTo(b.pos) < 30) { // PRESS: kejar & tekan pembawa bola
        const c = b.owner; const tgt = c.pos.clone().addScaledVector(c.vel, 0.25);
        const dir = tgt.sub(me.pos); dir.y = 0;
        if (dir.length() > 0.8) me.want = dir.normalize().multiplyScalar(me.maxSpeed(I.btn.sprint)); this.userIdle = false;
        if (me.pos.distanceTo(c.pos) < 1.4) this.tryTackle(me, c, false);
      }
      if (I.pressed.shoot) this.slide(me);
      this.pressMate = I.btn.through; // TEROBOSAN saat bertahan: rekan ikut menekan
    } else {
      // bola lepas / tim sendiri pegang (BAL)
      if (this.balEnt && b.owner && b.owner.team === this.userTeam && b.owner !== me) {
        if (I.pressed.pass || I.pressed.press || I.pressed.through) { b.owner.callFor = { e: me, through: I.pressed.through, t: 0.8 }; this.msg('Minta bola!', 0.8); }
      }
      // tendangan langsung (volley/header) saat bola dekat
      if ((I.pressed.shoot) && b.pos.distanceTo(me.pos) < 1.6 && !b.owner) {
        if (b.pos.y > 1.0) this.header(me, true); else { b.owner = me; this.doShoot(me, 0.7, dv); }
      }
      if (I.pressed.shoot && !b.owner && b.pos.distanceTo(me.pos) >= 1.6 && b.owner === null) this.slide(me);
    }
    // auto press: tanpa input & bertahan → otomatis kejar/rebut
    if (this.userIdle && b.owner && b.owner.team !== this.userTeam && this.autoPress) {
      me.autoPressing = true;
    } else me.autoPressing = false;
    // power bar
    const hold = I.holding('shoot') || I.holding('pass') || I.holding('through');
    this.powerShow = hasBall ? Math.min(1, hold * 1.1) : 0;
  }

  slide(e) {
    if (e.slideT > 0 || e.tackleCD > 0) return;
    e.slideT = 0.85; e.tackleCD = 1.4;
    const f = new V3(Math.sin(e.facing), 0, Math.cos(e.facing));
    e.vel.copy(f.multiplyScalar(Math.max(6.5, e.vel.length() + 2)));
    e.h.play('slide', 0.85, { foot: 'R' });
  }

  tryTackle(d, c, auto) {
    if (d.tackleCD > 0 || c.lostCD > 0) return false;
    d.tackleCD = auto ? 0.9 : 0.6;
    const diff = this.cfg.difficulty || 3;
    let p = 0.32 + (d.a.def - c.a.dri) / 120 + (d.a.phy - c.a.phy) / 400;
    if (d.team !== this.userTeam && this.userTeam) p += (diff - 3) * 0.06;
    if (c.team !== this.userTeam && this.userTeam && d.team === this.userTeam) p += 0.04;
    if (Math.random() < clamp(p, 0.08, 0.8)) {
      const b = this.ball;
      b.owner = null; c.lostCD = 0.7; c.pending = null;
      d.stats.tackles++;
      if (Math.random() < 0.55) { b.owner = d; b.lastTouch = d.team.side; d.h.play('trap', 0.25); }
      else { const k = new V3(Math.sin(d.facing), 0, Math.cos(d.facing)).multiplyScalar(4 + Math.random() * 3); k.x += rnd(2); b.vel.copy(k); b.lastTouch = d.team.side; }
      return true;
    }
    return false;
  }

  header(e, shoot) {
    const b = this.ball;
    if (e.kickCD > 0) return;
    const d = e.team.dir;
    let vel;
    if (shoot || (e.pos.x * d > PITCH.HL - 18 && Math.abs(e.pos.z) < 12)) {
      const tz = rnd(PITCH.GOAL_W / 2 - 0.4), gx = d * PITCH.HL;
      const dx = gx - b.pos.x, dz = tz - b.pos.z, L = Math.hypot(dx, dz);
      const sp = 11 + e.a.sht * 0.06;
      vel = new V3((dx / L) * sp, -1 + rnd(1.5), (dz / L) * sp);
      e.h.play('header', 0.5);
      b.owner = null; b.vel.copy(vel); b.lastTouch = e.team.side; b.lastToucher = e; e.kickCD = 0.5; e.lostCD = 0.4;
      e.stats.shots++; this.shots[e.team.side]++;
      this.evalShot(e, clamp(e.a.sht / 140 + 0.1, 0.1, 0.8));
    } else {
      const ang = Math.atan2(d, rnd(0.6));
      vel = new V3(Math.sin(ang) * 9, 3.5, Math.cos(ang) * 9);
      e.h.play('header', 0.5);
      b.owner = null; b.vel.copy(vel); b.lastTouch = e.team.side; b.lastToucher = e; e.kickCD = 0.5; e.lostCD = 0.3;
    }
  }

  // ---------- AI ----------
  ai(e, dt) {
    const b = this.ball, T = e.team, opp = this.teams[1 - T.side];
    const diff = this.cfg.difficulty || 3;
    const tmp = new V3();
    e.want = e.want || new V3();
    e.sprinting = false;
    if (e.stunT > 0 || e.slideT > 0) { e.want.set(0, 0, 0); return; }
    if (e === this.user && b.owner === e) {
      if (e.isGK) { e.idleHold = (e.idleHold || 0) + dt; if (e.idleHold > 3) return this.aiGK(e, dt); }
      e.want.set(0, 0, 0); return;
    }
    if (e === this.user) e.idleHold = 0;
    if (e.isGK) return this.aiGK(e, dt);
    const owner = b.owner;
    // penerima operan: lari ke titik intersep (auto-lari)
    if (e.receiving > 0 && !owner) {
      const ip = this.interceptPoint(e);
      if (ip) { this.chase(e, ip); if (e === this.user) this.passRing.position.set(ip.x, 0.03, ip.z); return; }
    }
    if (owner === e) return this.aiCarrier(e, dt);
    // pemain yang kita kendalikan: bola lepas (umpan meleset / bola liar) → otomatis kejar, bukan diam
    if (e === this.user && !owner && !this.balEnt && e.pos.distanceTo(b.pos) < 40) {
      const ip = this.interceptPoint(e) || b.pos.clone();
      return this.chase(e, ip);
    }
    if (owner && owner.team === T) {
      // menyerang tanpa bola
      if (e.callFor) e.callFor = null;
      this.shapePos(e, tmp);
      // gerakan lari ke depan untuk penyerang
      const u = owner.pos.x * T.dir;
      if (e.slot[0] >= -0.1 && u > -10) { tmp.x += T.dir * (4 + Math.sin(this.realT * 0.7 + e.idx) * 3); }
      // jaga jarak dari pembawa bola
      const dd = tmp.distanceTo(owner.pos);
      if (dd < 9) tmp.add(tmp.clone().sub(owner.pos).setY(0).normalize().multiplyScalar(9 - dd));
      tmp.x = clamp(tmp.x, -PITCH.HL + 2, PITCH.HL - 2); tmp.z = clamp(tmp.z, -PITCH.HW + 1.5, PITCH.HW - 1.5);
      return this.goTo(e, tmp, e.pos.distanceTo(tmp) > 10, 1.2);
    }
    if (owner && owner.team !== T) {
      // bertahan
      const ranked = T.ents.filter((x) => !x.isGK).sort((a, c) => a.pos.distanceToSquared(owner.pos) - c.pos.distanceToSquared(owner.pos));
      const rank = ranked.indexOf(e);
      const userPresses = this.user && this.user.team === T && !this.userIdle;
      if (e === this.user && !this.autoPress) { this.shapePos(e, tmp); return this.goTo(e, tmp, false, 1); }
      const isPresser = (rank === 0 && !(userPresses && this.user !== e) && !(this.user && this.user.team === T && this.user !== e && this.userIdle && this.autoPress)) || (e === this.user && e.autoPressing) || (rank === 1 && userPresses && this.user !== e && this.pressMate) || (rank === 1 && !this.userTeam);
      const isCover = !isPresser && (rank === 1 || (rank === 2 && userPresses));
      if (isPresser) {
        const lead = owner.vel.clone().multiplyScalar(0.3);
        tmp.copy(owner.pos).add(lead);
        const ownGoal = new V3(-T.dir * PITCH.HL, 0, 0);
        tmp.lerp(ownGoal, 0.03);
        const dist = e.pos.distanceTo(owner.pos);
        this.goTo(e, tmp, dist > 2, 0.2);
        // AI tim pengguna (bukan user) jarang tackle agresif; CPU sesuai kesulitan
        const react = T === this.userTeam ? 0.5 : 0.25 + diff * 0.1;
        if (dist < 1.35 && Math.random() < dt * 6 * react) this.tryTackle(e, owner, true);
        if (dist < 3 && dist > 1.6 && T !== this.userTeam && diff >= 4 && Math.random() < dt * 0.15 && e.tackleCD <= 0) this.slideAI(e, owner);
        return;
      }
      if (isCover) {
        const ownGoal = new V3(-T.dir * PITCH.HL, 0, 0);
        tmp.copy(owner.pos).lerp(ownGoal, 0.22);
        return this.goTo(e, tmp, true, 0.6);
      }
      this.shapePos(e, tmp);
      // marking: dekati lawan terdekat di zona
      let mk = null, md = 7;
      for (const o of opp.ents) { if (o === owner || o.isGK) continue; const d = o.pos.distanceTo(tmp); if (d < md) { md = d; mk = o; } }
      if (mk) tmp.lerp(mk.pos.clone().lerp(new V3(-T.dir * PITCH.HL, 0, 0), 0.06), 0.55);
      return this.goTo(e, tmp, e.pos.distanceTo(tmp) > 6, 0.8);
    }
    // bola lepas: dua pemain terdekat per tim mengejar
    const ranked = T.ents.filter((x) => !x.isGK).map((x) => ({ x, t: this.timeToBall(x) })).sort((a, c) => a.t - c.t);
    const r = ranked.findIndex((k) => k.x === e);
    const passToOther = this.passInfo && this.passInfo.from.team === T && this.passInfo.to !== e;
    if ((r === 0 && !passToOther) || (r === 0 && passToOther && this.passInfo.t > 1.5)) {
      const ip = this.interceptPoint(e) || b.pos.clone();
      return this.chase(e, ip);
    }
    if (r === 1 && !passToOther && this.passInfo && this.passInfo.from.team !== T) {
      const ip = this.interceptPoint(e) || b.pos.clone(); return this.chase(e, ip);
    }
    this.shapePos(e, tmp);
    return this.goTo(e, tmp, false, 1);
  }

  slideAI(e, c) {
    e.facing = Math.atan2(c.pos.x - e.pos.x, c.pos.z - e.pos.z); e.h.facing = e.facing;
    this.slide(e);
  }

  timeToBall(e) {
    const ip = this.interceptPoint(e);
    return ip ? ip.t : e.pos.distanceTo(this.ball.pos) / 6;
  }

  interceptPoint(e) {
    const path = this.ballPath;
    if (!path || !path.length) return null;
    const sp = e.maxSpeed(true) * 0.95;
    for (let i = 0; i < path.length; i += 2) {
      const p = path[i]; const t = (i + 1) / 30;
      if (p.y > 2.0) continue;
      const d = Math.hypot(p.x - e.pos.x, p.z - e.pos.z) - 0.6;
      if (d <= sp * (t + 0.05)) { const out = new V3(p.x, 0, p.z); out.t = t; return out; }
    }
    const last = path[path.length - 1];
    const out = new V3(last.x, 0, last.z); out.t = 3 + e.pos.distanceTo(last) / sp; return out;
  }

  chase(e, ip) {
    const b = this.ball;
    const d = Math.hypot(b.pos.x - e.pos.x, b.pos.z - e.pos.z);
    const tgt = d < 5 ? b.pos.clone().addScaledVector(b.vel, 0.12) : ip;
    tgt.y = 0;
    const dv = tgt.sub(e.pos); dv.y = 0;
    const L = dv.length();
    if (L < 0.05) { e.want.set(0, 0, 0); return; }
    e.want.copy(dv.multiplyScalar(e.maxSpeed(true) / L));
    e.sprinting = true;
  }

  goTo(e, target, sprint, arriveR = 0.5) {
    const d = target.clone().sub(e.pos); d.y = 0;
    const dist = d.length();
    if (dist < arriveR) { e.want.set(0, 0, 0); return; }
    const sp = e.maxSpeed(sprint) * clamp(dist / 3, 0.25, 1);
    e.want.copy(d.normalize().multiplyScalar(sp));
    e.sprinting = sprint && dist > 3;
  }

  aiCarrier(e, dt) {
    const T = e.team, b = this.ball, d = T.dir;
    e.thinkT -= dt;
    const goal = new V3(d * PITCH.HL, 0, 0);
    const distGoal = e.pos.distanceTo(goal);
    const diff = this.cfg.difficulty || 3;
    const userTeamAI = T === this.userTeam; // rekan setim user (mode legenda)
    // permintaan bola dari pemain user (Become a Legend)
    if (e.callFor && e.callFor.e && e.kickCD <= 0) {
      e.callFor.t -= dt;
      if (e.callFor.t < 0.5) { const c = e.callFor; e.callFor = null; e.aiKick = true; this.doPass(e, c.e, c.through ? 'through' : (e.pos.distanceTo(c.e.pos) > 30 ? 'lob' : 'pass')); e.aiKick = false; return; }
    }
    if (e.thinkT <= 0 && e.kickCD <= 0 && !e.pending) {
      e.thinkT = 0.25 + Math.random() * 0.25 + (5 - diff) * 0.05;
      const pres = this.pressureOn(e);
      const angleOk = Math.abs(e.pos.z) < 18 + Math.max(0, 25 - distGoal);
      // tembak
      if (distGoal < 26 && angleOk) {
        const pShoot = distGoal < 12 ? 0.85 : distGoal < 18 ? 0.45 : 0.15;
        if (Math.random() < pShoot + (e.a.sht - 70) / 200) { e.aiKick = true; this.doShoot(e, 0.45 + Math.random() * 0.4 + (distGoal > 18 ? 0.15 : 0), { active: Math.random() < 0.5, z: rnd(1) }); e.aiKick = false; return; }
      }
      // evaluasi operan
      let best = null, bs = -1e9, kind = 'pass';
      for (const m of T.ents) {
        if (m === e) continue;
        const dist = m.pos.distanceTo(e.pos);
        if (dist < 4 || dist > 50) continue;
        const gain = (m.pos.x - e.pos.x) * d;
        let open = 99; for (const o of this.teams[1 - T.side].ents) open = Math.min(open, o.pos.distanceTo(m.pos));
        const lane = this.laneOpen(e.pos, m.pos, T);
        let s = gain * 0.11 + Math.min(open, 8) * 0.18 + Math.min(lane, 5) * 0.5 - dist * 0.03 - Math.max(0, 2 - lane) * 1.5;
        if (m.isGK) s -= 1.5;
        if (this.balEnt && m === this.balEnt && userTeamAI) s += 0.6; // sesekali cari pemain user
        let k = 'pass';
        if (lane < 1.5 && dist > 22 && open > 4) { k = 'lob'; s += Math.max(0, 2 - lane) * 1.5 - 0.6; }
        if (m.pos.x * d > 30 && Math.abs(e.pos.z) > 18 && e.pos.x * d > 25) { k = 'cross'; s += 0.8; }
        else if (k === 'pass' && gain > 4 && m.slot[0] >= -0.35 && m.pos.x * d < PITCH.HL - 14) {
          // bola terobosan ke ruang kosong di depan penyerang
          const sp = m.pos.clone().add(new V3(d * 7, 0, 0));
          let free = 99; for (const o of this.teams[1 - T.side].ents) free = Math.min(free, o.pos.distanceTo(sp));
          if (free > 4.5) { k = 'through'; s += 0.6 + Math.min(free, 10) * 0.08; }
        }
        if (s > bs) { bs = s; best = m; kind = k; }
      }
      let space = 99; const ahead = e.pos.clone().add(new V3(d * 5, 0, 0));
      for (const o of this.teams[1 - T.side].ents) space = Math.min(space, o.pos.distanceTo(ahead));
      const dribbleScore = 0.6 + Math.min(space, 10) * 0.16 + (e.a.dri - 70) / 40 - pres * 2.2 + (e.slot[0] < -0.5 ? -0.6 : 0) + Math.random() * 0.6 + (e.pos.x * d > 20 ? 0.4 : 0);
      const passBias = 0.8 + Math.random() * 0.5;
      if (best && (bs + pres * 1.6 > dribbleScore + passBias || (pres > 0.6 && Math.random() < 0.6))) {
        e.aiKick = true; this.doPass(e, best, kind); e.aiKick = false; return;
      }
      // dribel: arah ke gawang dengan menghindar lawan
      const dir = goal.clone().sub(e.pos).normalize();
      if (e.slot[1] && Math.abs(e.slot[1]) > 0.6 && e.pos.x * d < 25) dir.set(d, 0, 0);
      for (const o of this.teams[1 - T.side].ents) {
        const rel = o.pos.clone().sub(e.pos); const dd = rel.length();
        if (dd < 6 && rel.dot(dir) > 0) { const side = Math.sign(rel.x * dir.z - rel.z * dir.x) || 1; dir.add(new V3(dir.z * side, 0, -dir.x * side).multiplyScalar((6 - dd) / 6 * 1.2)); }
      }
      if (Math.abs(e.pos.z) > PITCH.HW - 3) dir.z -= Math.sign(e.pos.z) * 0.8;
      e.dribDir = dir.normalize();
    }
    const dir = e.dribDir || new V3(d, 0, 0);
    e.want.copy(dir).multiplyScalar(e.maxSpeed(this.pressureOn(e) > 0.2 || Math.random() < 0.3));
    e.sprinting = true;
  }

  aiGK(e, dt) {
    const b = this.ball, T = e.team, tmp = new V3();
    if (e.diving) {
      e.diving.t += dt;
      const tg = e.diving.target;
      const dvec = tg.clone().sub(e.pos); dvec.y = 0;
      const L = dvec.length();
      e.want.copy(L > 0.1 ? dvec.normalize().multiplyScalar(Math.min(8, L / Math.max(0.05, e.diving.dur - e.diving.t + 0.05))) : new V3());
      if (e.diving.t > 1.3) e.diving = null;
      return;
    }
    if (b.owner === e) {
      // distribusi kiper
      e.holdT = (e.holdT || 0) + dt;
      e.want.set(0, 0, 0);
      if (e.holdT > 1.2 && !e.pending) {
        e.holdT = 0;
        let best = null, bs = -1e9;
        for (const m of T.ents) { if (m === e) continue; const lane = this.laneOpen(e.pos, m.pos, T); const s = lane * 0.6 + (m.pos.x * T.dir) * 0.02 - Math.abs(m.pos.distanceTo(e.pos) - 25) * 0.02; if (s > bs) { bs = s; best = m; } }
        const far = best && best.pos.distanceTo(e.pos) > 30;
        e.aiKick = true; this.doPass(e, best, far ? 'lob' : 'pass'); e.aiKick = false;
      }
      return;
    }
    e.holdT = 0;
    // keluar sapu bola lepas dalam kotak
    const gx = -T.dir * PITCH.HL;
    if (!b.owner && Math.abs(b.pos.x - gx) < 14 && Math.abs(b.pos.z) < 16 && !this.shot) {
      const ip = this.interceptPoint(e);
      if (ip && ip.t < 1.2 && Math.abs(ip.x - gx) < 16) return this.goTo(e, ip, true, 0.1);
    }
    this.gkPos(e, tmp);
    this.goTo(e, tmp, false, 0.15);
    e.gkReady = Math.abs(b.pos.x - gx) < 35;
  }

  // ---------- gerak pemain ----------
  moveEnt(e, dt) {
    const want = e.want || new V3();
    if (e.slideT > 0) {
      e.slideT -= dt;
      e.vel.multiplyScalar(Math.exp(-dt * 2.2));
      // sliding kena bola / lawan
      const b = this.ball;
      const foot = e.pos.clone().add(new V3(Math.sin(e.facing) * 0.9, 0, Math.cos(e.facing) * 0.9));
      if (b.pos.y < 0.6 && foot.distanceTo(b.pos) < 1.1 && e.lostCD <= 0) {
        const c = b.owner;
        if (c && c.team !== e.team) {
          const behind = new V3(Math.sin(c.facing), 0, Math.cos(c.facing)).dot(e.pos.clone().sub(c.pos).normalize()) < -0.5;
          if (behind && Math.random() < 0.55) return this.foul(e, c);
          c.lostCD = 0.8; c.stunT = 0.5; c.h.play('fall', 0.8); c.pending = null;
          e.stats.tackles++;
        }
        if (!c || c.team !== e.team) {
          b.owner = null; const k = new V3(Math.sin(e.facing), 0, Math.cos(e.facing)).multiplyScalar(6 + Math.random() * 4); k.z += rnd(2);
          b.vel.copy(k); b.lastTouch = e.team.side; e.lostCD = 0.5;
        }
      } else if (b.owner && b.owner.team !== e.team && b.owner.pos.distanceTo(foot) < 0.9 && b.owner.stunT <= 0 && Math.random() < 0.5) {
        this.foul(e, b.owner);
      }
    } else {
      // akselerasi halus
      const acc = 7.5 + e.a.spd * 0.03;
      const dv = want.clone().sub(e.vel); dv.y = 0;
      const L = dv.length(), mx = acc * dt * (dv.dot(e.vel) < 0 ? 1.6 : 1);
      if (L > mx) dv.multiplyScalar(mx / L);
      e.vel.add(dv);
    }
    e.pos.addScaledVector(e.vel, dt);
    e.pos.x = clamp(e.pos.x, -PITCH.HL - 3, PITCH.HL + 3); e.pos.z = clamp(e.pos.z, -PITCH.HW - 2.5, PITCH.HW + 2.5);
    const sp = e.vel.length();
    if (e.sprinting && sp > 5.5) e.stamina = Math.max(0, e.stamina - dt * 0.012);
    else e.stamina = Math.min(1, e.stamina + dt * 0.006);
    // arah hadap
    if (this.ball.owner === e && sp < 0.5 && e.pending) { /* tetap */ }
    else if (sp > 0.4) e.facing = Math.atan2(e.vel.x, e.vel.z);
    else if (!e.pending) e.facing = e.dirTo(this.ball.pos);
  }

  separate() {
    const A = this.all;
    for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
      const a = A[i], b = A[j];
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d2 = dx * dx + dz * dz;
      if (d2 < 0.6 * 0.6 && d2 > 1e-6) {
        const d = Math.sqrt(d2), push = (0.6 - d) / 2;
        a.pos.x -= (dx / d) * push; a.pos.z -= (dz / d) * push; b.pos.x += (dx / d) * push; b.pos.z += (dz / d) * push;
      }
    }
  }

  dribble(e, dt) {
    const b = this.ball;
    const f = new V3(Math.sin(e.facing), 0, Math.cos(e.facing));
    const sp = e.vel.length();
    // sentuhan: bola didorong ke depan, makin jauh saat sprint (lebih natural)
    const touch = 0.45 + sp * 0.07 + Math.sin(this.realT * (4 + sp)) * 0.05 * Math.min(1, sp / 4);
    const tgt = e.pos.clone().addScaledVector(f, touch);
    const nv = tgt.sub(b.pos).multiplyScalar(10).add(e.vel);
    nv.y = 0;
    b.vel.lerp(nv, 1 - Math.exp(-dt * 18));
    b.pos.addScaledVector(b.vel, dt);
    b.pos.y = BALL_R;
    b.lastTouch = e.team.side; b.lastToucher = e;
    if (b.pos.distanceTo(e.pos) > 2.2) { b.owner = null; }
  }

  checkPickup() {
    const b = this.ball;
    if (b.owner) return;
    let best = null, bd = 1e9;
    for (const e of this.all) {
      if (e.lostCD > 0 || e.slideT > 0 || e.stunT > 0) continue;
      const intended = (this.passInfo && this.passInfo.to === e) || e.receiving > 0;
      const reachY = e.isGK && this.inOwnBox(e) ? 2.5 : intended ? 1.85 : 1.0;
      const d = Math.hypot(b.pos.x - e.pos.x, b.pos.z - e.pos.z);
      if (d < (e.isGK ? 1.0 : 0.85) && b.pos.y < reachY) { if (d < bd) { bd = d; best = e; } }
      // sundulan
      if (!e.isGK && d < 0.9 && b.pos.y >= reachY && b.pos.y < 2.4 && e.kickCD <= 0) {
        const isUserHead = e === this.user && this.input.btn.shoot;
        if (e !== this.user || isUserHead || this.userIdle) {
          if (this.offside) { if (this.offside.e === e) return this.callOffside(); this.offside = null; }
          this.header(e, isUserHead); return;
        }
      }
    }
    if (!best) return;
    const e = best;
    if (this.passInfo && this.passInfo.from.team !== e.team && this.passInfo.t < 3 && !e.isGK && (this.passInfo.from.team === this.userTeam || Math.random() < 0.25)) this.say('badpass');
    if (this.offside) { if (this.offside.e === e) return this.callOffside(); this.offside = null; }
    const speed = b.vel.length();
    if (this.shot && this.shot.team !== e.team && !e.isGK && speed > 15 && Math.random() < 0.5) {
      // blok tembakan
      b.vel.multiplyScalar(-0.3).add(new V3(rnd(3), 2, rnd(3))); b.lastTouch = e.team.side; this.shot = null; e.lostCD = 0.4; return;
    }
    // kontrol bola (first touch)
    const ctrl = (e.a.dri + e.a.pas) / 200;
    if (speed > 24 && Math.random() > ctrl * 0.85 && !e.isGK) {
      b.vel.multiplyScalar(0.35); b.vel.x += rnd(2); b.vel.z += rnd(2); b.lastTouch = e.team.side; e.lostCD = 0.25; return;
    }
    if (this.passInfo && this.passInfo.to === e && this.passInfo.from.team === e.team) {
      this.passInfo.from.stats.passOk++;
      this.lastPasser = { e: this.passInfo.from, t: this.realT };
    } else if (this.passInfo && this.passInfo.from.team !== e.team) this.lastPasser = null;
    b.owner = e; b.lastTouch = e.team.side; b.lastToucher = e;
    if (b.pos.y > 0.5) { b.pos.y = BALL_R; }
    e.thinkT = 0.35 + Math.random() * 0.55;
    this.shot = null; this.passInfo = null;
    for (const x of this.all) x.receiving = 0;
    if (e.isGK && this.inOwnBox(e)) { e.h.play('catch', 0.5); b.vel.set(0, 0, 0); }
    else e.h.play('trap', 0.2, { foot: e.p.foot });
  }

  inOwnBox(e) {
    const gx = -e.team.dir * PITCH.HL;
    return Math.abs(e.pos.x - gx) < 16.5 && Math.abs(e.pos.z) < 20.16;
  }

  checkSave(dt) {
    const S = this.shot, b = this.ball;
    if (!S) return;
    S.t += dt;
    const gk = S.gk;
    if (S.saved && !S.done) {
      const hands = gk.pos.clone(); hands.y = 1.0;
      const d = Math.hypot(b.pos.x - gk.pos.x, b.pos.z - gk.pos.z);
      if (d < 1.6 || S.t >= S.it) {
        S.done = true;
        b.lastTouch = gk.team.side; b.lastToucher = gk;
        if (S.big !== false) this.say('save');
        if (S.catch) { b.owner = gk; b.vel.set(0, 0, 0); b.pos.copy(gk.pos).setY(1); this.msg('Ditangkap kiper!', 1.2); }
        else {
          const out = new V3(gk.team.dir * (3 + Math.random() * 5), 1.5 + Math.random() * 3, (Math.sign(b.pos.z) || 1) * (4 + Math.random() * 6));
          b.vel.copy(out); b.pos.x = gk.pos.x + gk.team.dir * 0.3; this.msgIcon(I('save2'), 'PENYELAMATAN!', 1.2); this.pendingHL = { t: this.realT + 1.0, label: 'PENYELAMATAN', icon: 'save2' };
          gk.lostCD = 0.6;
        }
        this.excite = 0.85; this.shot = null;
      }
    }
    if (S && S.t > 3) this.shot = null;
  }

  checkOut() {
    const b = this.ball, p = b.pos;
    if (this.phase !== 'play' && this.phase !== 'restart') { }
    // gol?
    if (Math.abs(p.x) > PITCH.HL + BALL_R) {
      const side = Math.sign(p.x);
      if (Math.abs(p.z) < PITCH.GOAL_W / 2 && p.y < PITCH.GOAL_H) {
        const scorerTeam = this.teams.find((T) => T.dir === side);
        return this.goal(scorerTeam);
      }
      const attackT = this.teams.find((T) => T.dir === side), defT = this.teams[1 - attackT.side];
      if ((this.shot && this.shot.team === attackT) || (this.missShot && this.missShot.team === attackT && this.realT - this.missShot.t < 5)) { this.missShot = null; this.say('miss'); this.msgIcon(I('shot'), 'Tembakan melenceng!', 1.4); } else this.say('out');
      this.shot = null;
      if (b.lastTouch === attackT.side) this.startRestart('goalkick', defT, new V3(side * (PITCH.HL - 5.5), 0, Math.sign(p.z) * 5));
      else this.startRestart('corner', attackT, new V3(side * (PITCH.HL - 0.4), 0, Math.sign(p.z) * (PITCH.HW - 0.4)));
      return;
    }
    if (Math.abs(p.z) > PITCH.HW + BALL_R) {
      const t = this.teams[1 - (b.lastTouch ?? 0)];
      this.say('out');
      this.startRestart('throw', t, new V3(clamp(p.x, -PITCH.HL + 1, PITCH.HL - 1), 0, Math.sign(p.z) * PITCH.HW));
    }
  }

  foul(by, on) {
    by.slideT = 0;
    on.h.play('fall', 1.0); on.stunT = 0.9;
    const b = this.ball;
    b.owner = null;
    const spot = on.pos.clone();
    const atkGoalX = on.team.dir * PITCH.HL;
    const inBox = Math.abs(spot.x - atkGoalX) < 16.5 && Math.abs(spot.z) < 20.16;
    const card = Math.random() < (inBox ? 0.6 : 0.3);
    if (card) {
      by.yellow = (by.yellow || 0) + 1;
      const red = by.yellow >= 2;
      this.events.push({ type: 'card', red, team: by.team.side, name: by.p.name, min: Math.round(this.clock) });
      this.msgIcon(cardIcon(red), `${red ? 'Kartu merah' : 'Kartu kuning'}: ${by.p.name}`, 2.2);
      this.say(red ? 'red' : 'yellow', true);
    } else this.msgIcon(I('whistle'), `Pelanggaran oleh ${by.p.name}!`, 1.6);
    if (inBox) setTimeout(() => this.say('penalty', true), card ? 2600 : 200);
    if (this.ref) this.ref.h.play(card ? 'cardup' : 'whistle', card ? 2.2 : 1.6);
    const red = card && by.yellow >= 2;
    const penGo = () => this.startRestart('penalty', on.team, new V3(on.team.dir * (PITCH.HL - 11), 0, 0));
    const go = inBox ? (this.settings.var !== false && Math.random() < 0.3 ? () => this.startVar('pen', (ok) => (ok ? penGo() : this.startRestart('goalkick', by.team, new V3(-on.team.dir * -1 * (PITCH.HL - 5.5), 0, 5))), on.team.side) : penGo)
      : () => this.startRestart('free', on.team, new V3(clamp(spot.x, -PITCH.HL + 2, PITCH.HL - 2), 0, clamp(spot.z, -PITCH.HW + 1, PITCH.HW - 1)));
    if (card || inBox || Math.random() < 0.3) this.startScuffle(by, on, card, red);
    if (card || inBox || this.drama) this.stopThen(inBox ? 'PENALTI' : 'PELANGGARAN', 3.2, go, inBox ? 'whistle' : 'card', !!(card || inBox));
    else go();
  }

  goal(T) {
    if (this.phase === 'goal') return;
    this.score[T.side]++;
    const b = this.ball;
    let scorer = b.lastToucher && b.lastToucher.team === T ? b.lastToucher : null;
    const og = !scorer;
    if (!scorer) scorer = b.lastToucher;
    if (scorer && !og) scorer.stats.goals++;
    let assist = null;
    if (!og && this.lastPasser && this.lastPasser.e.team === T && this.lastPasser.e !== scorer && this.realT - this.lastPasser.t < 12) { assist = this.lastPasser.e; assist.stats.assists++; }
    this.events.push({ type: 'goal', team: T.side, name: scorer ? scorer.p.name + (og ? ' (bd)' : '') : '?', pid: scorer && !og ? scorer.p.id : null, assist: assist ? assist.p.id : null, min: Math.max(1, Math.round(this.clock)) });
    this.phase = 'goal'; this.phaseT = 0; this.excite = 1; this.goalClip = null; this.goalLabel = `GOL ${scorer ? scorer.p.name : ''}`;
    this.stadium.netHit(Math.sign(b.pos.x), b.pos.z, b.pos.y, b.vel.length());
    this.celebrant = og ? null : scorer;
    if (scorer && !og) scorer.h.play('celebrate', 3.5, { slide: Math.random() < 0.5 });
    this.msg(`GOOOL! ${scorer ? scorer.p.name : ''}  ${this.teams[0].t.short} ${this.score[0]} - ${this.score[1]} ${this.teams[1].t.short}`, 3.5);
    this.kickoffNext = 1 - T.side;
    this.shot = null; this.passInfo = null;
    this.say('goal', true);
    // sebagian gol dicek VAR
    this.varGoal = this.settings.var !== false && Math.random() < 0.22 ? { T, scorer: og ? null : scorer, assist, spot: b.pos.clone() } : null;
  }

  updateGoal(dt) {
    const b = this.ball;
    b.inGoal = true;
    b.step(dt, this.wind);
    // pemain melambat, pencetak gol berlari selebrasi
    for (const e of this.all) {
      e.want = e.want || new V3();
      if (e === this.celebrant && this.phaseT < 2.8) {
        const tgt = new V3(e.pos.x * 0.95, 0, Math.sign(e.pos.z || 1) * (PITCH.HW - 2));
        this.goTo(e, tgt, this.phaseT < 1.5, 1);
      } else if (this.celebrant && e.team === this.celebrant.team && !e.isGK && this.phaseT > 0.8) this.goTo(e, this.celebrant.pos, false, 2);
      else e.want.set(0, 0, 0);
      this.moveEnt(e, dt);
    }
    this.separate();
    this.recordStep(dt);
    if (this.phaseT > 1.4 && !this.goalClip) this.goalClip = this.addHighlight(this.goalLabel, 8.5, 'ball');
    if (this.varGoal && this.phaseT > 3.4) {
      const V = this.varGoal; this.varGoal = null;
      const T = V.T;
      return this.startVar('goal', (ok) => {
        if (ok) { this.startReplay(this.goalClip, () => this.setupKickoff(this.kickoffNext), { camA: T.dir > 0 ? 0.9 : -0.9 }); return; }
        // gol dianulir: skor & statistik dikembalikan, tendangan bebas untuk tim bertahan
        this.score[T.side]--;
        const i = this.events.map((e) => e.type).lastIndexOf('goal'); if (i >= 0) this.events.splice(i, 1);
        if (V.scorer) V.scorer.stats.goals--;
        if (V.assist) V.assist.stats.assists--;
        if (this.highlights && this.goalClip) { const k = this.highlights.indexOf(this.goalClip); if (k >= 0) this.highlights.splice(k, 1); }
        this.msgIcon(I('var'), 'GOL DIANULIR — pelanggaran sebelum gol', 2.6);
        const def = this.teams[1 - T.side];
        this.startRestart('free', def, new V3(T.dir * (PITCH.HL - 20), 0, clamp(V.spot.z, -15, 15)));
      }, T.side);
    }
    if (this.phaseT > 4.2) {
      this.fade = Math.min(1, (this.phaseT - 4.2) * 3);
      if (this.phaseT > 4.6) {
        const T = this.teams.find((t) => t.side !== this.kickoffNext);
        this.startReplay(this.goalClip, () => this.setupKickoff(this.kickoffNext), { camA: T && T.dir > 0 ? 0.9 : -0.9 });
      }
    }
  }

  updateRestart(dt) {
    const R = this.restart;
    R.t += dt;
    // fade out lalu tempatkan
    if (!this.restartPlaced) {
      this.fade = Math.min(1, R.t * 3);
      // pemain tetap bergerak perlahan
      for (const e of this.all) { e.want = e.want || new V3(); e.want.multiplyScalar(0.9); this.moveEnt(e, dt); }
      this.ball.step(dt, this.wind);
      if (R.t > 0.4) { this.placeForRestart(); this.restartPlaced = true; R.t = 0; }
      return;
    }
    this.fade = Math.max(0, this.fade - dt * 3);
    const tk = R.taker, b = this.ball, I = this.input;
    // pemain lain bergerak ke posisi
    const tmp = new V3();
    for (const e of this.all) {
      e.want = e.want || new V3();
      if (e === tk) { e.want.set(0, 0, 0); e.vel.set(0, 0, 0); }
      else if (R.type === 'kickoff' || R.type === 'penalty') e.want.set(0, 0, 0);
      else {
        if (e.isGK) this.gkPos(e, tmp); else this.shapePos(e, tmp);
        if (R.type === 'throw' && e.team === R.team && !e.isGK && e.pos.distanceTo(R.spot) < 26) tmp.lerp(R.spot, 0.45);
        if (R.type === 'corner' && e.team === R.team && e.slot[0] > -0.6 && !e.isGK) { tmp.x = R.team.dir * (PITCH.HL - 6 - (e.idx % 4) * 2.5); tmp.z = ((e.idx % 5) - 2) * 3; }
        if (R.type === 'corner' && e.team !== R.team && !e.isGK) { tmp.x = R.team.dir * (PITCH.HL - 5 - (e.idx % 4) * 2.5); tmp.z = ((e.idx % 5) - 2) * 2.8 + 0.8; }
        if (e.team !== R.team && tmp.distanceTo(R.spot) < 9.2 && R.type !== 'throw') tmp.add(tmp.clone().sub(R.spot).setY(0).normalize().multiplyScalar(9.2 - tmp.distanceTo(R.spot)));
        this.goTo(e, tmp, false, 0.6);
      }
      this.moveEnt(e, dt);
      if (e !== tk && e.team !== R.team && R.type !== 'throw' && e.pos.distanceTo(R.spot) < 9) { const dv = e.pos.clone().sub(R.spot).setY(0); if (dv.lengthSq() < 0.01) dv.set(1, 0, 0); e.pos.copy(R.spot).addScaledVector(dv.normalize(), 9); }
    }
    tk.facing = tk.h.facing;
    if (R.type === 'throw') b.place(tk.pos.x, tk.pos.z - Math.sign(R.spot.z) * 0.3, 2.1); else b.place(R.spot.x, R.spot.z);
    if (R.team === this.userTeam) I.setLabels(true);
    if (R.t < 0.35 || tk.pending) { if (tk.pending) { tk.pending.t -= dt; if (tk.pending.t <= 0) { b.owner = tk; this.releaseKick(tk); this.phase = 'play'; } } return; }
    if (R.t > 14) { tk.aiKick = true; this.restartKick(tk, this.nearestMate(tk), R.type === 'throw' ? 'throw' : 'pass'); tk.aiKick = false; if (!tk.pending) { b.owner = null; this.phase = 'play'; } return; }
    const isUser = R.team === this.userTeam && (!this.balEnt || this.balEnt === tk);
    b.owner = tk;
    const kind = R.type === 'throw' ? 'throw' : R.type === 'corner' ? 'cross' : 'pass';
    const dv = I.dir();
    if (isUser) {
      if (dv.active) { tk.facing = Math.atan2(dv.x, dv.z); tk.h.facing = tk.facing; }
      const auto = R.t > 8;
      if (R.type === 'penalty' || (R.type === 'free' && Math.abs(tk.pos.x - R.team.dir * PITCH.HL) < 30 && I.released.shoot !== undefined)) {
        if (I.released.shoot !== undefined || auto) { this.doShoot(tk, Math.min(1, 0.3 + (I.released.shoot || 0.4)), dv); if (!tk.pending) this.phase = 'play'; }
        if (R.type === 'penalty') this.msg('Tahan & lepas TENDANG, arahkan joystick', 0.5);
        return;
      }
      let k = null;
      if (I.released.pass !== undefined) k = R.type === 'throw' ? 'throw' : R.type === 'corner' ? 'pass' : 'pass';
      else if (I.released.through !== undefined) k = R.type === 'throw' ? 'throw' : 'through';
      else if (I.released.shoot !== undefined) k = R.type === 'throw' ? 'throw' : (R.type === 'corner' ? 'cross' : 'lob');
      if (k === 'pass' && R.type !== 'throw' && (I.released.pass > 0.55 || R.type === 'corner')) k = R.type === 'corner' ? 'cross' : 'lob';
      else if (auto) k = kind;
      if (k) {
        const rec = R.type === 'corner' && k === 'cross' ? this.bestInBox(R.team) : this.pickReceiver(tk, dv.active ? new V3(dv.x, 0, dv.z) : null, k === 'through');
        this.restartKick(tk, rec, k);
      }
      return;
    }
    if (R.t > R.waitAI) {
      tk.aiKick = true;
      if (R.type === 'penalty') this.doShoot(tk, 0.55 + Math.random() * 0.35, { active: true, z: rnd(1) });
      else if (R.type === 'free' && Math.abs(tk.pos.x - R.team.dir * PITCH.HL) < 27 && Math.abs(tk.pos.z) < 15 && Math.random() < 0.6) this.doShoot(tk, 0.6 + Math.random() * 0.3, { active: Math.random() < 0.5, z: rnd(1) });
      else if (R.type === 'corner') this.restartKick(tk, this.bestInBox(R.team), 'cross');
      else if (R.type === 'kickoff') this.restartKick(tk, R.team.ents[6] || R.team.ents[5], 'pass');
      else {
        let best = null, bs = -1e9;
        for (const m of R.team.ents) { if (m === tk) continue; const dist = m.pos.distanceTo(tk.pos); if (dist > (R.type === 'throw' ? 20 : 45)) continue; const s = this.laneOpen(tk.pos, m.pos, R.team) * 0.6 + (m.pos.x * R.team.dir) * 0.02 - Math.abs(dist - (R.type === 'goalkick' ? 30 : 14)) * 0.05; if (s > bs) { bs = s; best = m; } }
        if (!best) best = this.nearestMate(tk);
        if (best) this.restartKick(tk, best, R.type === 'throw' ? 'throw' : (best.pos.distanceTo(tk.pos) > 28 ? 'lob' : 'pass'));
      }
      tk.aiKick = false;
    }
  }

  nearestMate(tk) {
    let best = null, bd = 1e9;
    for (const m of tk.team.ents) { if (m === tk || m.isGK) continue; const d = m.pos.distanceTo(tk.pos); if (d < bd) { bd = d; best = m; } }
    return best;
  }

  bestInBox(T) {
    const gx = T.dir * PITCH.HL;
    let best = null, bs = -1e9;
    for (const m of T.ents) { if (m.isGK || m === this.restart.taker) continue; const s = -Math.abs(m.pos.x - (gx - T.dir * 8)) - Math.abs(m.pos.z) * 0.5 + m.p.height * 0.05; if (s > bs) { bs = s; best = m; } }
    return best;
  }

  restartKick(tk, rec, kind) {
    if (!rec) rec = this.nearestMate(tk);
    if (!rec) return;
    this.ball.owner = tk;
    if (kind === 'throw') {
      const d = rec.pos.clone().sub(tk.pos); const dist = Math.min(18, d.length()); d.normalize();
      const T = 0.5 + dist * 0.04;
      const vel = new V3(d.x * dist / T, 2.5, d.z * dist / T);
      this.kick(tk, vel, null, 'throw', { receiver: rec });
    } else this.doPass(tk, rec, kind);
    // kickoff/restart selesai saat bola dilepas (ditangani di updateRestart)
  }

  // ===================== VISUAL =====================
  updateVisuals(dt) {
    const b = this.ball;
    const adt = this.phase === 'replay' && this.rp ? dt * this.rp.speed : dt;
    if (this.phase !== 'replay') this.updateOfficials(dt);
    this.drawOfficials(dt);
    for (const e of this.all) {
      e.h.root.position.copy(e.pos);
      const mode = e.isGK && (e.gkReady && !this.ball.owner) && e.vel.length() < 2 ? 'gkready' : (this.ball.owner === e ? 'ball' : 'play');
      e.h.update(adt, e.vel, e.facing, this.wind, mode);
      e.h.root.position.y = 0;
    }
    b.updateVisual(dt);
    this.stadium.update(dt, this.wind, this.excite);
    // indikator user
    const show = this.phase !== 'replay' && this.phase !== 'walkout' && this.phase !== 'fulltime' && this.phase !== 'sub';
    if (this.user && show) {
      this.ring.visible = true; this.tri.visible = true;
      this.ring.position.set(this.user.pos.x, 0.03, this.user.pos.z);
      this.ring.rotation.z += dt * 2;
      this.tri.position.set(this.user.pos.x, 2.45 * this.user.h.scale + Math.sin(performance.now() * 0.006) * 0.08, this.user.pos.z);
      const cur = this.user.receiving > 0 && !b.owner;
      this.passRing.visible = cur && this.passRing.position.lengthSq() > 0;
    } else { this.ring.visible = false; this.tri.visible = false; }
    // kamera siaran TV
    const zoom = [0.72, 1, 1.32][this.camMode ?? 1];
    let focus = b.owner ? b.owner.pos.clone().lerp(b.pos, 0.5) : b.pos.clone();
    if (this.phase === 'goal' && this.celebrant && this.phaseT > 0.8) focus = this.celebrant.pos.clone();
    focus.y = 0;
    const lookX = clamp(focus.x, -PITCH.HL + 8, PITCH.HL - 8), lookZ = clamp(focus.z, -PITCH.HW + 6, PITCH.HW - 6);
    const close = this.phase === 'goal' && this.phaseT > 0.8 ? 0.45 : 1;
    const tgtPos = new V3(lookX * 0.92, (12.5 + Math.abs(lookZ) * 0.04) * zoom * close + 2, 22 * zoom * close + lookZ * 0.6 + 5);
    const tgtLook = new V3(lookX, 0, lookZ * 0.85 - 1.5);
    const k = 1 - Math.exp(-dt * 3.2);
    if (this.phase !== 'replay' && this.phase !== 'walkout' && this.phase !== 'sub' && this.phase !== 'var') { this.camPos.lerp(tgtPos, k); this.camLook.lerp(tgtLook, k * 1.3); }
    if (!this.extraCam(dt)) { this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook); }
    this.sun.position.set(this.camLook.x - 30, 70, this.camLook.z + 40); this.sun.target.position.copy(this.camLook);
    this.updateHUD();
  }

  updateHUD() {
    this.$('.clk').textContent = this.clockText();
    this.$('.sc').textContent = `${this.score[0]} - ${this.score[1]}`;
    this.$('.fade').style.opacity = this.fade;
    if (this.user) {
      this.$('.nm').textContent = `${this.user.p.num}  ${this.user.p.name}  (${this.user.p.pos})`;
      this.$('.stam i').style.width = (this.user.stamina * 100).toFixed(0) + '%';
    }
    const pw = this.$('.power');
    pw.style.opacity = this.powerShow > 0.05 ? 1 : 0;
    pw.querySelector('i').style.width = ((this.powerShow || 0) * 100).toFixed(0) + '%';
    const ws = Math.hypot(this.wind.x, this.wind.z);
    this.$('.wind span').textContent = `${ws.toFixed(1)} m/s `;
    // radar
    const g = this.radar, W = 210, H = 136;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(10,40,20,0.55)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1; g.strokeRect(2, 2, W - 4, H - 4);
    g.beginPath(); g.moveTo(W / 2, 2); g.lineTo(W / 2, H - 2); g.stroke();
    const X = (x) => W / 2 + (x / PITCH.HL) * (W / 2 - 4), Z = (z) => H / 2 + (z / PITCH.HW) * (H / 2 - 4);
    for (const T of this.teams) {
      g.fillStyle = T.kit.c1;
      for (const e of T.ents) { g.beginPath(); g.arc(X(e.pos.x), Z(e.pos.z), e === this.user ? 4.5 : 3.2, 0, 7); g.fill(); g.strokeStyle = e === this.user ? '#ffe14d' : 'rgba(0,0,0,0.6)'; g.stroke(); }
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(X(this.ball.pos.x), Z(this.ball.pos.z), 2.5, 0, 7); g.fill();
  }

  finish(forfeit) {
    if (this.phase === 'end') return;
    if (!forfeit && !this._ftShown && this.highlights && this.highlights.length && !this.cfg.noHighlights) { this._ftShown = true; return this.showFulltime(); }
    this.phase = 'end';
    this.running = false;
    const res = {
      score: forfeit && this.userSide != null && this.userSide >= 0 ? (this.userSide === 0 ? [0, 3] : [3, 0]) : this.score.slice(),
      forfeit,
      events: this.events,
      shots: this.shots,
      poss: [this.possT[0] / (this.possT[0] + this.possT[1]), this.possT[1] / (this.possT[0] + this.possT[1])],
      players: [...this.all, ...(this.subbedOut || [])].map((e) => ({ id: e.p.id, side: e.team.side, ...e.stats, rating: this.rate(e) })),
    };
    this.destroy();
    this.cfg.onEnd && this.cfg.onEnd(res);
  }

  rate(e) {
    const s = e.stats;
    let r = 6.0 + s.goals * 1.1 + s.assists * 0.7 + Math.min(1.2, s.passOk * 0.06) + s.tackles * 0.15 + s.shots * 0.05;
    const my = this.score[e.team.side], ot = this.score[1 - e.team.side];
    r += my > ot ? 0.4 : my < ot ? -0.3 : 0;
    if (e.isGK) r -= ot * 0.3;
    return Math.round(clamp(r, 3, 10) * 10) / 10;
  }

  destroy() {
    this.running = false;
    window.removeEventListener('resize', this.onResize);
    this.input.destroy();
    this.renderer.dispose();
    try { this.renderer.forceContextLoss(); } catch (e) { /* */ }
    this.renderer.domElement.remove();
    this.hud.remove();
    this.scene.traverse((o) => { if (o.geometry && !o.geometry.__shared) o.geometry.dispose?.(); });
  }
}

installExtras(Match, Ent);
installDrama(Match);
