// GBL27 — menu, mode permainan, simpan data
import * as THREE from 'three';
import { buildDB, DB, getTeam, squadOf, pickLineup, FORMATIONS, COUNTRIES, LEAGUES, CUPS, NATIONS, cupTeams, makeAttrs, nationalTeam, isLight, getPlayer, awayKit } from './db.js';
import { NAME_POOLS, SKIN_TONES, HAIR_COLORS } from './names.js';
import * as SV from './save.js';
import * as C from './comp.js';
import { Match } from './match/engine.js';
import { Human, mat } from './match/human.js';
import { I } from './icons.js';
import { Player3D, loadPlayerAsset, playerAssetReady, setPlayerLOD } from './match/player3d.js';
import { stageShow, stageHide, stageRelease, stageCurrent, setStageQuality } from './stage.js';
import { makeLobby } from './lobby3d.js';
import { csContract, csTraining, csArrival, csNego } from './cutscenes.js';
import * as AU from './audio.js';
import { TEMPLATES, listUploads, importImage, deleteUpload, srcOf, listHair3D, importHairFile, deleteHair3D } from './custom.js';

const app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtM = (v) => (v >= 1 ? `€${v.toFixed(1)}jt` : `€${Math.round(v * 1000)}rb`);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ===== Pengaturan default =====
const DEF = { quality: 2, duration: 6, difficulty: 3, passAssist: 2, autoPress: true, autoSwitch: true, camera: 1, cutscenes: true, commentary: true, balCam: 'back' };
const S = () => { const o = { ...DEF, quality: autoQuality(), ...SV.settings() }; if (o.balCam === 'pov') o.balCam = 'back'; return o; };
// deteksi HP kentang (GPU PowerVR/Mali lama/Adreno 3xx-5xx, RAM ≤ 3 GB) → grafis Rendah otomatis
let _autoQ = null;
function autoQuality() {
  if (_autoQ != null) return _autoQ;
  let q = 2, gpu = '';
  try {
    const c = document.createElement('canvas'); const gl = c.getContext('webgl');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    }
  } catch (e) { /* */ }
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
  if (/PowerVR|Mali-[4T]|Mali-G(31|51|52|57)\b|Adreno \(TM\) ([34]\d\d|50\d|51\d|60\d|61\d)|SwiftShader-low/i.test(gpu) || mem <= 3 || cores <= 4) q = 0;
  else if (/Mali-G(68|71|72|76)|Adreno \(TM\) (6[1-4]\d)/i.test(gpu) || mem <= 4) q = 1;
  _autoQ = q; window.__gpu = gpu;
  return q;
}

// ===== View helper =====
let handlers = {};
let cleanup = null;
function view(html, h = {}, o = {}) {
  if (cleanup) { try { cleanup(); } catch (e) { /* */ } cleanup = null; }
  if (!o.stage) stageHide();
  app.classList.toggle('onstage', !!o.stage);
  app.innerHTML = `<div class="screen ${o.cls || ''}">${html}</div><div class="credit">GBL27 · Credit by OSCAR</div>`;
  app.classList.remove('hidden');
  handlers = h;
  app.scrollTop = 0;
}
app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = handlers[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el.dataset.arg, el); }
});
function toast(t, ms = 2200) {
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d);
  setTimeout(() => d.classList.add('on'), 10); setTimeout(() => { d.classList.remove('on'); setTimeout(() => d.remove(), 400); }, ms);
}
// jalankan cutscene: sembunyikan menu, panggung 3D tampil
async function cut(fn) {
  if (cleanup) { try { cleanup(); } catch (e) { /* */ } cleanup = null; }
  releasePreview();
  app.classList.add('hidden');
  try { await fn(); } catch (e) { console.error(e); }
  stageHide();
  app.classList.remove('hidden');
}
const header = (title, back) => `<div class="hdr">${back ? `<button class="back" data-act="back">${I('back')} Kembali</button>` : ''}<h1>${esc(title)}</h1></div>`;
const chip = (t) => `<span class="chip" style="background:${t.c1};border-color:${t.c2}"></span>`;
const teamName = (id) => { const t = getTeam(id); return t ? t.name : '?'; };

// ===================== LOADING & LOBI =====================
const LOBBY_ITEMS = [
  ['kick', 'ball', 'Kick Off', 'Pertandingan cepat semua tim & negara'],
  ['bal', 'star', 'Become a Legend', 'Mulai umur 17 dari kasta ketiga, jadi legenda'],
  ['ml', 'trophy', 'Master League', 'Kelola klub, negosiasi transfer, juara'],
  ['league', 'list', 'Liga', 'Mainkan satu musim liga'],
  ['cups', 'globe', 'Piala Kontinental', 'UCL · UEL · ACLE · ACL2 · ACGL · Gulf'],
  ['nations', 'flag', 'Negara', 'Tim nasional, Piala Dunia, Piala Asia'],
  ['studio', 'face', 'Studio Wajah', 'Upload wajah, rambut & kulit sendiri'],
  ['edit', 'edit', 'Edit Data', 'Ubah nama, transfer & wajah pemain'],
  ['data', 'save', 'Data & Backup', 'Simpan, backup, pulihkan'],
  ['settings', 'gear', 'Pengaturan', 'Grafis, durasi, kontrol, suara'],
  ['credits', 'info', 'Kredit', 'Tentang GBL27'],
];
let lobby = null, lobbySel = 0;
function lobbyHero() {
  // pemain di lobi: karakter Become a Legend terakhir, kalau tidak ada bintang klub acak
  const bal = SV.listSaves('bal')[0];
  if (bal) {
    const d = bal.data; const P = getPlayer(d.playerId, d.ctx); const t = getTeam(d.teamId);
    if (P && t) return { p: { ...P, name: P.name }, kit: { c1: t.c1, c2: t.c2, pat: t.pat, numColor: isLight(t.c1) ? '#111111' : '#ffffff' } };
  }
  const tops = Object.values(DB.teams).filter((t) => t.tier === 1 && t.rating >= 80);
  const t = tops[Math.floor(Math.random() * tops.length)] || Object.values(DB.teams)[0];
  const sq = squadOf(t.id).filter((p) => p.pos !== 'GK').sort((a, b) => b.ovr - a.ovr);
  return { p: sq[0], kit: { c1: t.c1, c2: t.c2, pat: t.pat, numColor: isLight(t.c1) ? '#111111' : '#ffffff' } };
}
function home() {
  const s = S();
  setStageQuality(s.quality);
  setPlayerLOD(s.quality === 0 ? 1 : 2);
  if (!lobby || stageCurrent() !== lobby) {
    lobby = makeLobby({ hero: playerAssetReady() ? lobbyHero() : null });
  }
  stageShow(lobby);
  AU.playMusic();
  const draw = () => {
    const [, ic, title, desc] = LOBBY_ITEMS[lobbySel];
    lobby.setMode(title, ic, desc);
    view(`<div class="lb">
      <div class="lb-top"><div class="logo sm">GBL<span>27</span></div><div class="lb-ic"><button data-act="mute">${I(AU.getVolume('music') > 0 ? 'music' : 'mute')}</button><button data-act="settings">${I('gear')}</button></div></div>
      <div class="lb-menu">${LOBBY_ITEMS.map(([a, i, t], k) => `<div class="lb-it ${k === lobbySel ? 'on' : ''}" data-act="sel" data-arg="${k}">${I(i)}<span>${t}</span></div>`).join('')}</div>
      <div class="lb-info"><div class="lb-t">${title}</div><div class="lb-d">${desc}</div><button class="lb-go" data-act="enter">${I('play')} Masuk</button></div>
      <div class="lb-by">Credit by <b>OSCAR</b></div></div>`, {
      sel: (k) => { lobbySel = +k; const [, ic, t, d] = LOBBY_ITEMS[lobbySel]; lobby.setMode(t, ic, d); enter(); },
      enter: () => enter(),
      mute: () => { const v = AU.getVolume('music') > 0 ? 0 : 0.55; AU.setVolume('music', v); if (v > 0) AU.playMusic(); draw(); },
      settings: settingsMenu,
    }, { stage: true, cls: 'lbs' });
  };
  const enter = () => {
    const a = LOBBY_ITEMS[lobbySel][0];
    ({ kick: kickoffSetup, bal: () => modeMenu('bal'), ml: () => modeMenu('ml'), league: () => modeMenu('league'), cups: cupsMenu, nations: nationsMenu,
      studio: () => faceStudio(null, home), edit: editMenu, data: dataMenu, settings: settingsMenu, credits })[a]();
  };
  draw();
}

function credits() {
  view(`${header('Kredit', true)}<div class="panel"><div class="logo">GBL<span>27</span></div>
    <p><b>Credit by OSCAR</b></p>
    <p>Game sepak bola 3D ringan untuk Android. Semua nama tim & pemain adalah <b>plesetan/fiktif</b> (tidak berlisensi), seperti gaya game bola lama. Gunakan menu <b>Edit Data</b> untuk mengganti nama dan memindahkan pemain sesuai transfer terbaru.</p>
    <p>Mesin: Three.js (MIT). Model pemain 3D: mesh manusia ber-kerangka dari MakeHuman (CC0), animasi dari motion capture CMU Graphics Lab (mocap.cs.cmu.edu). Stadion, penonton, kantor, lapangan latihan, dan kendaraan dibuat prosedural. Musik lobi orisinal (disintesis). Suara komentator dari aset OSCAR.</p></div>`, { back: home });
}

// ===================== PENGATURAN =====================
function settingsMenu() {
  const s = S();
  const opt = (k, vals, labels) => `<div class="row"><span>${labels[0]}</span><div class="seg">${vals.map((v, i) => `<button class="${s[k] === v ? 'on' : ''}" data-act="set" data-arg="${k}|${JSON.stringify(v)}">${labels[i + 1]}</button>`).join('')}</div></div>`;
  const vol = (k, label) => { const v = AU.getVolume(k); return `<div class="row"><span>${label}</span><div class="seg">${[0, 0.3, 0.6, 1].map((x) => `<button class="${Math.abs(v - x) < 0.06 ? 'on' : ''}" data-act="vol" data-arg="${k}|${x}">${x === 0 ? 'Mati' : Math.round(x * 100) + '%'}</button>`).join('')}</div></div>`; };
  view(`${header('Pengaturan', true)}<div class="panel">
    ${opt('quality', [0, 1, 2], ['Grafis', 'Ringan (HP kentang)', 'Sedang (720p)', 'Tinggi HD (1080p)'])}
    ${opt('duration', [3, 6, 10, 15], ['Durasi laga', '3 mnt', '6 mnt', '10 mnt', '15 mnt'])}
    ${opt('difficulty', [1, 2, 3, 4, 5], ['Kesulitan', 'Pemula', 'Amatir', 'Pro', 'Top', 'Legenda'])}
    ${opt('passAssist', [0, 1, 2], ['Bantuan oper', 'Manual', 'Sedang', 'Penuh (auto-aim)'])}
    ${opt('autoPress', [true, false], ['Auto pressing', 'ON', 'OFF'])}
    ${opt('autoSwitch', [true, false], ['Ganti pemain otomatis', 'ON', 'OFF'])}
    ${opt('camera', [0, 1, 2], ['Kamera', 'Dekat', 'Normal', 'Lebar'])}
    ${opt('balCam', ['back', 'far', 'normal'], ['Kamera Become a Legend', 'Belakang pemain (dekat)', 'Belakang pemain (jauh)', 'Normal (TV)'])}
    ${opt('cutscenes', [true, false], ['Cutscene (kontrak, latihan, kedatangan)', 'ON', 'OFF'])}
    ${opt('commentary', [true, false], ['Komentator', 'ON', 'OFF'])}
    ${vol('music', 'Volume musik lobi')}${vol('voice', 'Volume komentator')}
    <p class="hint">Kontrol: analog kiri (tetap di tempat) untuk gerak. Tombol kanan: LARI, PRESS, PASS (tahan = umpan lambung), TEROBOSAN, SHOT (tahan = power).</p></div>`, {
    back: home,
    set: (arg) => { const [k, v] = arg.split('|'); SV.setSetting(k, JSON.parse(v)); settingsMenu(); },
    vol: (arg) => { const [k, v] = arg.split('|'); AU.setVolume(k, +v); if (k === 'voice' && +v > 0) AU.say('goal', true); settingsMenu(); },
  });
}

// ===================== PEMILIH TIM =====================
function teamPicker(title, cb, back, opts = {}) {
  const step1 = () => {
    const nats = opts.nations !== false;
    view(`${header(title, true)}<div class="grid">
      ${COUNTRIES.map((c) => `<div class="card" data-act="c" data-arg="${c.code}"><span class="chip" style="background:${c.kit[0]};border-color:${c.kit[1]}"></span>${esc(c.name)}</div>`).join('')}
      ${nats ? `<div class="card nat" data-act="nat">${I('flag')} Tim Nasional</div>` : ''}</div>`, { back, c: step2, nat: stepNat });
  };
  const step2 = (code) => {
    const ls = LEAGUES.filter((l) => l.country === code && (!opts.tiers || opts.tiers.includes(l.tier)));
    if (ls.length === 1) return step3(ls[0].id, () => step1());
    view(`${header(COUNTRIES.find((c) => c.code === code).name, true)}<div class="list">
      ${ls.map((l) => `<div class="li" data-act="l" data-arg="${l.id}"><b>${esc(l.name)}</b><span>Kasta ${l.tier} · ${l.teams.length} tim</span></div>`).join('')}</div>`, { back: step1, l: (id) => step3(id, () => step2(code)) });
  };
  const step3 = (lid, bk) => {
    const L = DB.leagues[lid];
    const ids = opts.leagueMap ? C.leagueTeams(lid, opts.leagueMap) : L.teamIds;
    view(`${header(L.name, true)}<div class="list">
      ${ids.map((id) => { const t = getTeam(id); return `<div class="li" data-act="t" data-arg="${id}">${chip(t)}<b>${esc(t.name)}</b><span class="rt">${Math.round(C.strength(id))}</span></div>`; }).join('')}</div>`, { back: bk, t: (id) => cb(id) });
  };
  const stepNat = () => {
    view(`${header('Tim Nasional', true)}<div class="list">
      ${NATIONS.map((n) => `<div class="li" data-act="t" data-arg="NAT_${n.code}"><span class="chip" style="background:${n.c1};border-color:${n.c2}"></span><b>${esc(n.name)}</b><span class="rt">${n.rating}</span></div>`).join('')}</div>`, { back: step1, t: (id) => cb(id) });
  };
  if (opts.list) {
    view(`${header(title, true)}<div class="list">${opts.list.map((id) => { const t = getTeam(id); return `<div class="li" data-act="t" data-arg="${id}">${chip(t)}<b>${esc(t.name)}</b><span class="rt">${Math.round(C.strength(id))}</span></div>`; }).join('')}</div>`, { back, t: (id) => cb(id) });
    return;
  }
  step1();
}

// ===================== PRA-LAGA =====================
function kitDist(a, b) {
  const p = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const x = p(a), y = p(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}
function chooseKits(h, a) {
  const hk = { c1: h.c1, c2: h.c2, pat: h.pat };
  let ak = { c1: a.c1, c2: a.c2, pat: a.pat };
  if (kitDist(hk.c1, ak.c1) < 120) ak = { ...(a.away || awayKit(a)) };
  if (kitDist(hk.c1, ak.c1) < 120) ak = { c1: isLight(hk.c1) ? '#1a1a2e' : '#f2f2f2', c2: isLight(hk.c1) ? '#ffd200' : '#c8102e', pat: 'p' };
  return [hk, ak];
}

// cfg: { home, away, userSide, ctx, balPlayerId, formation, onEnd(res), title, knockout }
function preMatch(cfg, back) {
  const s = S();
  const hT = getTeam(cfg.home), aT = getTeam(cfg.away);
  const sides = [cfg.home, cfg.away];
  const forms = [cfg.formation || '4-3-3', '4-3-3'];
  const lineups = sides.map((id, i) => {
    const sq = squadOf(id, cfg.ctx);
    if (cfg.extraPlayer && i === cfg.userSide && !sq.find((p) => p.id === cfg.extraPlayer.id)) sq.push({ ...cfg.extraPlayer, num: 0 });
    const forced = cfg.balPlayerId && i === cfg.userSide ? [cfg.balPlayerId] : [];
    return pickLineup(sq, forms[i], forced);
  });
  // CPU pakai formasi acak sesuai kekuatan
  const cpu = cfg.userSide === 0 ? 1 : 0;
  if (cfg.userSide >= 0) { const f = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2'][Math.floor(Math.random() * 4)]; forms[cpu] = f; lineups[cpu] = pickLineup(squadOf(sides[cpu], cfg.ctx), f); }
  const [hk, ak] = chooseKits(hT, aT);
  let sel = null;
  const draw = () => {
    const u = cfg.userSide >= 0 ? cfg.userSide : 0;
    const L = lineups[u];
    const row = (p, i, bench) => `<div class="pl ${sel && sel.bench === bench && sel.i === i ? 'sel' : ''} ${cfg.balPlayerId === p.id ? 'me' : ''}" data-act="pick" data-arg="${bench ? 'b' : 'x'}${i}"><span class="ps">${bench ? p.pos : L.slots[i]}</span><span class="pn">${p.num}</span><b>${esc(p.name)}</b><span class="po">${p.pos}</span><span class="ov">${p.ovr}</span></div>`;
    view(`${header(cfg.title || 'Pra-Laga', true)}
      <div class="vs"><div>${chip(hk)}<b>${esc(hT.name)}</b></div><div class="vsx">VS</div><div><b>${esc(aT.name)}</b>${chip(ak)}</div></div>
      <div class="seg center">${Object.keys(FORMATIONS).map((f) => `<button class="${forms[u] === f ? 'on' : ''}" data-act="form" data-arg="${f}">${f}</button>`).join('')}</div>
      <p class="hint">${cfg.balPlayerId ? (cfg.startMin ? `Kamu mulai dari bangku cadangan dan masuk di menit ${cfg.startMin}' (skor saat itu ${cfg.startScore[0]}-${cfg.startScore[1]}).` : 'Kamu mengendalikan pemainmu (ditandai bintang).') : 'Ketuk pemain inti lalu pemain cadangan untuk menukar.'}</p>
      <div class="cols"><div><h3>Starting XI</h3>${L.xi.map((p, i) => row(p, i, false)).join('')}</div>
      <div><h3>Cadangan</h3>${L.bench.map((p, i) => row(p, i, true)).join('')}</div></div>
      <button class="big" data-act="start">${I('play')} MULAI PERTANDINGAN</button>`, {
      back,
      form: (f) => { forms[u] = f; lineups[u] = pickLineup(squadOf(sides[u], cfg.ctx), f, cfg.balPlayerId ? [cfg.balPlayerId] : []); draw(); },
      pick: (arg) => {
        if (cfg.balPlayerId) return;
        const bench = arg[0] === 'b', i = +arg.slice(1);
        if (!sel) { sel = { bench, i }; return draw(); }
        if (sel.bench !== bench) {
          const xi = bench ? sel.i : i, bi = bench ? i : sel.i;
          const tmp = L.xi[xi]; L.xi[xi] = L.bench[bi]; L.bench[bi] = tmp;
        } else if (!bench) { const t = L.xi[sel.i]; L.xi[sel.i] = L.xi[i]; L.xi[i] = t; }
        sel = null; draw();
      },
      start: async () => {
        if (cfg.onFormation) cfg.onFormation(forms[u]);
        if (cfg.before) await cut(cfg.before);
        if (cfg.arrival && s.cutscenes && cfg.userSide === 0) await cut(() => csArrival({ home: hT, away: aT }));
        playMatch({
          startMin: cfg.startMin || 0, startScore: cfg.startScore || null, balCam: s.balCam, commentary: s.commentary, label: cfg.label,
          home: { team: hT, xi: lineups[0].xi, bench: lineups[0].bench, kit: hk, formation: forms[0] },
          away: { team: aT, xi: lineups[1].xi, bench: lineups[1].bench, kit: ak, formation: forms[1] },
          userSide: cfg.userSide, balPlayerId: cfg.balPlayerId,
          duration: s.duration, difficulty: s.difficulty, settings: s,
          onEnd: (res) => {
            if (cfg.knockout && res.score[0] === res.score[1]) res.pens = C.penalties();
            postMatch(cfg, res, hT, aT);
          },
        });
      },
    });
  };
  draw();
}

function playMatch(mcfg) {
  if (cleanup) { try { cleanup(); } catch (e) { /* */ } cleanup = null; }
  AU.stopMusic(); stageRelease(); releasePreview(); lobby = null;
  app.innerHTML = ''; app.classList.add('hidden');
  const holder = document.getElementById('game');
  holder.classList.remove('hidden');
  if (!playerAssetReady() && !mcfg._waited) {
    holder.innerHTML = '<div class="loading3d"><div class="spin"></div><div>Memuat model pemain 3D HD...</div></div>';
    const go = () => { holder.innerHTML = ''; playMatch({ ...mcfg, _waited: true }); };
    loadPlayerAsset().then(go, go);
    return;
  }
  try { new Match(holder, { ...mcfg, onEnd: (r) => { holder.classList.add('hidden'); holder.innerHTML = ''; AU.hush(); mcfg.onEnd(r); } }); }
  catch (e) { holder.classList.add('hidden'); holder.innerHTML = ''; console.error(e); alert('Gagal memulai pertandingan: ' + e.message); home(); }
}

function postMatch(cfg, res, hT, aT) {
  const ev = res.events.filter((e) => e.type === 'goal');
  const pl = (id) => res.players.find((p) => p.id === id);
  const me = cfg.balPlayerId ? pl(cfg.balPlayerId) : null;
  const best = [...res.players].sort((a, b) => b.rating - a.rating)[0];
  const bestP = best && (getPlayer(best.id, cfg.ctx) || { name: '?' });
  view(`${header('Hasil Pertandingan')}
    <div class="vs big"><div>${esc(hT.name)}</div><div class="score">${res.score[0]} - ${res.score[1]}</div><div>${esc(aT.name)}</div></div>
    ${res.pens ? `<p class="center">Adu penalti: ${res.pens[0]} - ${res.pens[1]}</p>` : ''}
    <div class="cols"><div>${ev.filter((e) => e.team === 0).map((e) => `<p>${I('ball')} ${esc(e.name)} ${e.min}'</p>`).join('')}</div><div class="right">${ev.filter((e) => e.team === 1).map((e) => `<p>${e.min}' ${esc(e.name)} ${I('ball')}</p>`).join('')}</div></div>
    <div class="panel stats"><div class="row"><span>${Math.round(res.poss[0] * 100)}%</span><b>Penguasaan</b><span>${Math.round(res.poss[1] * 100)}%</span></div>
    <div class="row"><span>${res.shots[0]}</span><b>Tembakan</b><span>${res.shots[1]}</span></div>
    <div class="row"><span></span><b>Pemain terbaik: ${esc(bestP.name)} (${best.rating})</b><span></span></div>
    ${me ? `<div class="row"><span></span><b>Rating kamu: ${me.rating} · Gol ${me.goals} · Assist ${me.assists}</b><span></span></div>` : ''}</div>
    <button class="big" data-act="ok">LANJUT ▶</button>`, { ok: () => cfg.onEnd(res) });
}

// ===================== KICK OFF =====================
function kickoffSetup() {
  teamPicker('Pilih Tim Kandang (Kamu)', (h) => {
    teamPicker('Pilih Tim Tandang (Lawan)', (a) => {
      if (a === h) return toast('Pilih tim yang berbeda');
      sideChoose(h, a);
    }, kickoffSetup);
  }, home);
}
function sideChoose(h, a) {
  view(`${header('Kendalikan Tim', true)}<div class="list">
    <div class="li" data-act="s" data-arg="0"><b>${esc(teamName(h))}</b><span>Kandang</span></div>
    <div class="li" data-act="s" data-arg="1"><b>${esc(teamName(a))}</b><span>Tandang</span></div>
    <div class="li" data-act="s" data-arg="-1"><b>Tonton CPU vs CPU</b></div></div>`, {
    back: kickoffSetup,
    s: (v) => preMatch({ home: h, away: a, userSide: +v, title: 'Kick Off', onEnd: home }, () => sideChoose(h, a)),
  });
}

// ===================== MENU MODE (Load / New) =====================
const MODE_NAMES = { ml: 'Master League', bal: 'Become a Legend', league: 'Liga', cup: 'Piala', nation: 'Turnamen Negara' };
function modeMenu(mode, back = home) {
  const saves = SV.listSaves(mode);
  view(`${header(MODE_NAMES[mode], true)}<div class="two">
    <button class="big" data-act="new">${I('plus')} GAME BARU</button>
    <button class="big alt" data-act="load">${I('folder')} MUAT DATA (${saves.length})</button></div>`, {
    back,
    new: () => ({ ml: mlNew, bal: balNew, league: leagueNew })[mode](),
    load: () => loadList(mode, back),
  });
}
function loadList(mode, back) {
  const saves = SV.listSaves(mode);
  view(`${header('Muat Data — ' + MODE_NAMES[mode], true)}<div class="list">
    ${saves.length ? saves.map((s) => `<div class="li"><div data-act="open" data-arg="${s.id}" class="grow"><b>${esc(s.name)}</b><span>${saveDesc(s)} · ${new Date(s.updated).toLocaleString('id-ID')}</span></div><button class="del" data-act="del" data-arg="${s.id}">Hapus</button></div>`).join('') : '<p class="hint">Belum ada data tersimpan.</p>'}</div>`, {
    back: () => (mode === 'cup' ? cupsMenu() : mode === 'nation' ? nationsMenu() : modeMenu(mode, back)),
    open: (id) => openSave(SV.getSave(id)),
    del: (id) => { if (confirm('Hapus data ini?')) { SV.deleteSave(id); loadList(mode, back); } },
  });
}
function saveDesc(s) {
  const d = s.data;
  if (s.mode === 'cup' || s.mode === 'nation') return `${teamName(d.teamId)} · ${d.cupName}`;
  return `${teamName(d.teamId)} · Musim ${d.season} · Pekan ${d.week + 1}`;
}
function openSave(s) {
  if (!s) return home();
  C.clearStrCache();
  if (s.mode === 'ml' || s.mode === 'league') return seasonHub(s);
  if (s.mode === 'bal') return balHub(s);
  if (s.mode === 'cup' || s.mode === 'nation') return cupHub(s);
}

// ===================== MUSIM (ML / LIGA / BAL) =====================
function newCtx() { return { transfers: {}, overrides: {}, custom: [], rev: 1 }; }
function startingBudget(teamId) { return Math.round(0.4 * Math.pow(1.17, getTeam(teamId).rating - 50) * 10) / 10; }

function mlNew() {
  teamPicker('Master League — Pilih Klub', (id) => {
    if (id.startsWith('NAT_')) return toast('Pilih klub, bukan tim nasional');
    const t = getTeam(id);
    const data = { teamId: id, leagueId: t.league, season: 1, budget: startingBudget(id), ctx: newCtx(), leagueMap: {}, formation: '4-3-3', history: [] };
    C.newSeason(data);
    const s = SV.createSave('ml', `ML ${t.name}`, data);
    toast('Data baru dibuat & tersimpan otomatis');
    seasonHub(s);
  }, () => modeMenu('ml'), { nations: false });
}
function leagueNew() {
  teamPicker('Liga — Pilih Tim', (id) => {
    if (id.startsWith('NAT_')) return toast('Pilih klub');
    const t = getTeam(id);
    const data = { teamId: id, leagueId: t.league, season: 1, ctx: newCtx(), leagueMap: {}, formation: '4-3-3', history: [] };
    C.newSeason(data);
    const s = SV.createSave('league', `Liga ${DB.leagues[t.league].name} — ${t.name}`, data);
    seasonHub(s);
  }, () => modeMenu('league'), { nations: false });
}

function seasonHub(save) {
  const d = save.data;
  const me = d.teamId;
  const fx = C.userFixture(d, me);
  const L = DB.leagues[d.leagueId];
  const table = C.sortTable(d.table);
  const pos = table.findIndex((r) => r.id === me) + 1;
  const isBal = save.mode === 'bal';
  const bp = isBal ? getPlayer(d.playerId, d.ctx) : null;
  const done = !fx;
  view(`${header(MODE_NAMES[save.mode], true)}
    <div class="hub"><div class="hubinfo">${chip(getTeam(me))}<b>${esc(teamName(me))}</b><span>${esc(L.name)} · Musim ${d.season} (20${26 + d.season - 1}/${27 + d.season - 1})</span>
    <span>Pekan ${Math.min(d.week + 1, d.fixtures.length)}/${d.fixtures.length} · Posisi ${pos}${d.budget != null ? ` · Dana ${fmtM(d.budget)}` : ''}</span></div>
    ${bp ? `<div class="pcard"><b>${esc(bp.full || bp.name)}</b><span>${bp.pos} · OVR <b>${Math.round(bp.ovr)}</b> · Usia ${bp.age}</span><span>Gol ${d.career.goals} · Assist ${d.career.assists} · Laga ${d.career.apps} · Rating ${(d.career.ratingSum / Math.max(1, d.career.apps)).toFixed(1)}</span></div>` : ''}
    ${done ? `<button class="big" data-act="endseason">${I('finish')} AKHIRI MUSIM</button>` : `<div class="next">Berikutnya: <b>${esc(teamName(fx[0]))}</b> vs <b>${esc(teamName(fx[1]))}</b></div>
    <div class="two"><button class="big" data-act="play">▶ MAINKAN</button><button class="big alt" data-act="sim">⏩ SIMULASI</button></div>`}
    <div class="grid sm">
      <div class="card" data-act="table">${I('list')} Klasemen</div><div class="card" data-act="results">${I('calendar')} Hasil</div>
      <div class="card" data-act="squad">${I('users')} Skuad</div><div class="card" data-act="scorers">${I('ball')} Top Skor</div>
      ${save.mode === 'ml' ? `<div class="card" data-act="market">${I('money')} Transfer</div>` : ''}
      ${isBal ? `<div class="card" data-act="train">${I('dumbbell')} Latihan</div>` : ''}
      <div class="card" data-act="savequit">${I('save')} Simpan & Keluar</div></div></div>`, {
    back: () => { SV.writeSave(save); modeMenu(save.mode); },
    play: () => {
      const userSide = fx[0] === me ? 0 : 1;
      preMatch({ home: fx[0], away: fx[1], userSide, ctx: d.ctx, balPlayerId: isBal ? d.playerId : null, formation: d.formation, title: `${L.name} — Pekan ${d.week + 1}`, arrival: true,
        onFormation: (f) => { d.formation = f; },
        onEnd: (res) => afterLeagueMatch(save, fx, res) }, () => seasonHub(save));
    },
    sim: () => {
      const r = C.simMatch(fx[0], fx[1], d.ctx);
      const fake = { score: r, events: [], players: [] };
      if (isBal) { const rating = 5.5 + Math.random() * 2; fake.players.push({ id: d.playerId, goals: Math.random() < 0.15 + (bp.pos === 'ST' ? 0.2 : 0) ? 1 : 0, assists: Math.random() < 0.15 ? 1 : 0, rating }); }
      afterLeagueMatch(save, fx, fake, true);
      toast(`${teamName(fx[0])} ${r[0]} - ${r[1]} ${teamName(fx[1])}`);
    },
    endseason: () => endSeason(save),
    table: () => tableView(d, () => seasonHub(save)),
    results: () => resultsView(d, () => seasonHub(save)),
    squad: () => squadView(d, me, () => seasonHub(save), save),
    scorers: () => scorersView(d, () => seasonHub(save)),
    market: () => marketView(save),
    train: () => trainView(save),
    savequit: () => { SV.writeSave(save); toast('Tersimpan'); home(); },
  });
}

function afterLeagueMatch(save, fx, res, simmed) {
  const d = save.data;
  // catat pencetak gol user match
  for (const e of res.events || []) if (e.type === 'goal' && e.pid) d.scorers[e.pid] = (d.scorers[e.pid] || 0) + 1;
  if (simmed) {
    // pencetak gol acak untuk laga yang disimulasi
    for (const [side, tid] of [[0, fx[0]], [1, fx[1]]]) {
      const sq = squadOf(tid, d.ctx).filter((p) => p.pos !== 'GK');
      for (let i = 0; i < res.score[side]; i++) { const p = sq[Math.floor(Math.random() * Math.min(sq.length, 14))]; if (p) d.scorers[p.id] = (d.scorers[p.id] || 0) + 1; }
    }
  }
  C.simWeek(d, d.teamId, res.score.slice(0, 2));
  // perkembangan pemain
  if (save.mode === 'bal') {
    const me = res.players.find((p) => p.id === d.playerId);
    const P = d.ctx.custom.find((p) => p.id === d.playerId);
    d.career.apps++;
    if (me) {
      d.career.goals += me.goals || 0; d.career.assists += me.assists || 0; d.career.ratingSum += me.rating || 6;
      if (simmed && me.goals) d.scorers[d.playerId] = (d.scorers[d.playerId] || 0) + me.goals;
      const grow = clamp(((me.rating || 6) - 5.8) * 0.22, -0.2, 0.9) * (P.age < 24 ? 1.2 : P.age > 30 ? 0.5 : 1);
      growPlayer(P, grow);
    }
  } else if (save.mode === 'ml') {
    for (const p of squadOf(d.teamId, d.ctx)) if (p.age <= 23 && Math.random() < 0.2) { const o = d.ctx.overrides[p.id] || {}; o.ovr = Math.min(94, (o.ovr || p.ovr) + 0.3); d.ctx.overrides[p.id] = o; }
    const win = res.score[fx[0] === d.teamId ? 0 : 1] > res.score[fx[0] === d.teamId ? 1 : 0];
    d.budget = Math.round((d.budget + (win ? 0.6 : 0.25) * Math.max(0.2, getTeam(d.teamId).rating / 80)) * 10) / 10;
  }
  SV.writeSave(save); // auto-save
  seasonHub(save);
}

function growPlayer(P, g) {
  const before = Math.round(P.ovr);
  P.ovr = clamp(P.ovr + g, 40, P.potential || 95);
  const diff = Math.round(P.ovr) - before;
  if (diff) for (const k in P.attrs) if (k !== 'gk' || P.pos === 'GK') P.attrs[k] = clamp(P.attrs[k] + diff, 20, 99);
  if (diff > 0) toast(`OVR naik ke ${Math.round(P.ovr)}!`);
}

function endSeason(save) {
  const d = save.data;
  const champ = C.sortTable(d.table)[0].id;
  const pos = C.sortTable(d.table).findIndex((r) => r.id === d.teamId) + 1;
  const { notes } = C.promoteRelegate(d);
  d.history.push({ season: d.season, league: d.leagueId, pos, champ });
  const newLeague = d.leagueMap[d.teamId] || getTeam(d.teamId).league;
  const extra = [];
  // usia & perkembangan
  if (save.mode === 'ml') {
    for (const p of squadOf(d.teamId, d.ctx)) {
      const o = d.ctx.overrides[p.id] || {};
      o.age = (o.age || p.age) + 1;
      if (o.age > 31) o.ovr = Math.max(45, (o.ovr || p.ovr) - 1.5);
      d.ctx.overrides[p.id] = o;
    }
    d.budget = Math.round((d.budget + startingBudget(d.teamId) * (pos <= 3 ? 0.8 : 0.4)) * 10) / 10;
    extra.push(`Dana musim baru ditambahkan. Total: ${fmtM(d.budget)}`);
  }
  let offers = [];
  if (save.mode === 'bal') {
    const P = d.ctx.custom.find((p) => p.id === d.playerId);
    P.age++;
    // tawaran klub
    const cand = Object.values(DB.teams).filter((t) => t.id !== d.teamId && Math.abs(t.rating - P.ovr) < 6 && t.rating >= getTeam(d.teamId).rating - 2);
    cand.sort(() => Math.random() - 0.5);
    offers = cand.slice(0, 3).map((t) => t.id);
    if (P.ovr >= 78) extra.push(`${I('flag')} Kamu dipanggil ke tim nasional!`);
  }
  d.leagueId = newLeague;
  d.season++;
  C.clearStrCache(); d.ctx.rev++;
  C.newSeason(d);
  SV.writeSave(save);
  view(`${header('Akhir Musim ' + (d.season - 1))}<div class="panel">
    <p>${I('trophy')} Juara: <b>${esc(teamName(champ))}</b></p><p>Posisi timmu: <b>${pos}</b></p>
    ${notes.map((n) => `<p class="hint">${esc(n)}</p>`).join('')}${extra.map((n) => `<p>${n}</p>`).join('')}</div>
    ${offers.length ? `<h3>Tawaran Transfer</h3><div class="list">${offers.map((id) => `<div class="li" data-act="accept" data-arg="${id}">${chip(getTeam(id))}<b>${esc(teamName(id))}</b><span>${esc(DB.leagues[getTeam(id).league].name)} · Terima</span></div>`).join('')}</div>` : ''}
    <button class="big" data-act="ok">LANJUT KE MUSIM BARU ▶</button>`, {
    ok: () => seasonHub(save),
    accept: (id) => {
      d.ctx.transfers[d.playerId] = id; d.teamId = id; d.leagueId = d.leagueMap[id] || getTeam(id).league;
      C.newSeason(d); C.clearStrCache(); d.ctx.rev++; SV.writeSave(save);
      toast(`Pindah ke ${teamName(id)}!`); seasonHub(save);
    },
  });
}

function tableView(d, back) {
  const t = C.sortTable(d.table);
  view(`${header('Klasemen — ' + DB.leagues[d.leagueId].name, true)}<table class="tbl"><tr><th>#</th><th>Tim</th><th>M</th><th>M</th><th>S</th><th>K</th><th>SG</th><th>Poin</th></tr>
    ${t.map((r, i) => `<tr class="${r.id === d.teamId ? 'me' : ''} ${i < 3 ? 'up' : ''} ${i >= t.length - 3 ? 'dn' : ''}"><td>${i + 1}</td><td>${esc(teamName(r.id))}</td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf - r.ga}</td><td><b>${r.pts}</b></td></tr>`).join('')}</table>`, { back });
}
function resultsView(d, back) {
  const wk = d.results.length - 1;
  view(`${header('Hasil Pekan Terakhir', true)}<div class="list">${wk < 0 ? '<p class="hint">Belum ada pertandingan.</p>' : d.results[wk].map(([a, b, x, y]) => `<div class="li"><b class="grow right">${esc(teamName(a))}</b><span class="score">${x} - ${y}</span><b class="grow">${esc(teamName(b))}</b></div>`).join('')}</div>`, { back });
}
function scorersView(d, back) {
  const list = Object.entries(d.scorers).sort((a, b) => b[1] - a[1]).slice(0, 25);
  view(`${header('Top Skor', true)}<table class="tbl"><tr><th>#</th><th>Pemain</th><th>Tim</th><th>Gol</th></tr>${list.map(([id, g], i) => { const p = getPlayer(id, d.ctx); const team = p ? (d.ctx.transfers[id] || p.team) : ''; return `<tr class="${id === d.playerId ? 'me' : ''}"><td>${i + 1}</td><td>${esc(p ? p.name : id)}</td><td>${esc(team ? teamName(team) : '')}</td><td><b>${g}</b></td></tr>`; }).join('')}</table>`, { back });
}
function squadView(d, teamId, back, save) {
  const sq = squadOf(teamId, d.ctx).sort((a, b) => ['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'].indexOf(a.pos) - ['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'].indexOf(b.pos));
  const canSell = save && save.mode === 'ml';
  view(`${header('Skuad — ' + teamName(teamId), true)}<table class="tbl"><tr><th>No</th><th>Pemain</th><th>Pos</th><th>Usia</th><th>OVR</th>${canSell ? '<th></th>' : ''}</tr>
    ${sq.map((p) => `<tr class="${p.id === d.playerId ? 'me' : ''}"><td>${p.num}</td><td>${esc(p.name)}</td><td>${p.pos}</td><td>${p.age}</td><td><b>${Math.round(p.ovr)}</b></td>${canSell ? `<td><button class="mini" data-act="sell" data-arg="${p.id}">Jual ${fmtM(price(p) * 0.9)}</button></td>` : ''}</tr>`).join('')}</table>`, {
    back,
    sell: (pid) => {
      if (sq.length <= 16) return toast('Skuad minimal 16 pemain');
      const p = getPlayer(pid, d.ctx);
      if (!confirm(`Jual ${p.name} seharga ${fmtM(price(p) * 0.9)}?`)) return;
      const others = C.leagueTeams(d.leagueId, d.leagueMap).filter((x) => x !== d.teamId);
      d.ctx.transfers[pid] = others[Math.floor(Math.random() * others.length)];
      d.budget = Math.round((d.budget + price(p) * 0.9) * 10) / 10;
      d.ctx.rev++; C.clearStrCache(); SV.writeSave(save);
      toast(`${p.name} terjual`); squadView(d, teamId, back, save);
    },
  });
}

function price(p) { let v = 0.2 * Math.pow(1.17, p.ovr - 50); if (p.age < 23) v *= 1.4; if (p.age > 30) v *= 0.6; return Math.round(v * 10) / 10; }

function marketView(save, filter = { pos: 'ALL', q: '', page: 0 }) {
  const d = save.data;
  let list = Object.values(DB.players).map((p) => getPlayer(p.id, d.ctx)).filter((p) => (d.ctx.transfers[p.id] || p.team) !== d.teamId);
  if (filter.pos !== 'ALL') list = list.filter((p) => p.pos === filter.pos);
  if (filter.q) list = list.filter((p) => p.name.toLowerCase().includes(filter.q.toLowerCase()));
  list.sort((a, b) => b.ovr - a.ovr);
  const page = list.slice(filter.page * 30, filter.page * 30 + 30);
  view(`${header('Pasar Transfer · Dana ' + fmtM(d.budget), true)}
    <div class="seg wrap">${['ALL', 'GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'].map((p) => `<button class="${filter.pos === p ? 'on' : ''}" data-act="pos" data-arg="${p}">${p === 'ALL' ? 'Semua' : p}</button>`).join('')}</div>
    <div class="row"><input id="q" placeholder="Cari nama pemain..." value="${esc(filter.q)}"><button data-act="find">Cari</button></div>
    <table class="tbl"><tr><th>Pemain</th><th>Klub</th><th>Pos</th><th>Usia</th><th>OVR</th><th>Harga</th></tr>
    ${page.map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(teamName(d.ctx.transfers[p.id] || p.team))}</td><td>${p.pos}</td><td>${p.age}</td><td><b>${Math.round(p.ovr)}</b></td><td><button class="mini" data-act="buy" data-arg="${p.id}">${fmtM(price(p))}</button></td></tr>`).join('')}</table>
    <div class="two"><button data-act="prev">‹ Sebelumnya</button><button data-act="next">Berikutnya ›</button></div>`, {
    back: () => seasonHub(save),
    pos: (p) => marketView(save, { ...filter, pos: p, page: 0 }),
    find: () => marketView(save, { ...filter, q: document.getElementById('q').value, page: 0 }),
    prev: () => marketView(save, { ...filter, page: Math.max(0, filter.page - 1) }),
    next: () => marketView(save, { ...filter, page: filter.page + 1 }),
    buy: async (pid) => {
      const p = getPlayer(pid, d.ctx), pr = price(p);
      if (squadOf(d.teamId, d.ctx).length >= 32) return toast('Skuad penuh (maks 32)');
      if (pr * 0.6 > d.budget) return toast('Dana tidak cukup');
      const seller = getTeam(d.ctx.transfers[pid] || p.team), buyer = getTeam(d.teamId);
      let r = null;
      await cut(async () => { r = await csNego({ buyer, seller, player: p, value: pr, budget: d.budget, mode: 'ml', fmt: fmtM }); });
      if (!r || !r.ok) { toast('Negosiasi gagal'); return marketView(save, filter); }
      if (Math.random() < 0.08 + Math.max(0, p.ovr - getTeam(d.teamId).rating - 5) * 0.05) { toast(`Klub setuju, tapi ${p.name} menolak bergabung`); return marketView(save, filter); }
      d.ctx.transfers[pid] = d.teamId; d.budget = Math.round((d.budget - r.fee) * 10) / 10;
      d.ctx.rev++; C.clearStrCache(); SV.writeSave(save);
      toast(`${p.name} resmi bergabung! (${fmtM(r.fee)})`); marketView(save, filter);
    },
  });
}

// ===================== BECOME A LEGEND =====================
let preview = null, pvR = null;
function releasePreview() { stopPreview(); if (pvR) { pvR.dispose(); pvR.forceContextLoss(); pvR = null; } }
function startPreview(el, look, height, kit) {
  stopPreview();
  // SATU renderer pratinjau dipakai ulang (dulu dibuat baru tiap gambar ulang → konteks WebGL habis → cutscene putih)
  if (!pvR || pvR.getContext().isContextLost()) {
    pvR = new THREE.WebGLRenderer({ antialias: S().quality >= 1, alpha: true });
    pvR.outputColorSpace = THREE.SRGBColorSpace;
  }
  const r = pvR;
  const w = el.clientWidth || 260, h = el.clientHeight || 320;
  r.setPixelRatio(Math.min(S().quality >= 2 ? 2 : 1, window.devicePixelRatio || 1)); r.setSize(w, h);
  el.appendChild(r.domElement);
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xffffff, 0x445544, 1.3));
  const dl = new THREE.DirectionalLight(0xffffff, 2); dl.position.set(2, 3, 4); sc.add(dl);
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.05, 50);
  mat.hq = true;
  const pp = { name: 'P. Legend', num: 10, pos: 'ST', height, look, pool: look.pool, id: 'preview' };
  const pk = { ...kit, numColor: '#ffffff', shorts: '#ffffff', socks: kit.c1 };
  let hm = playerAssetReady() ? new Player3D(pp, pk, { talk: true }) : new Human(pp, pk);
  sc.add(hm.root);
  if (!playerAssetReady()) loadPlayerAsset().then(() => { if (!run) return; sc.remove(hm.root); hm = new Player3D(pp, pk, { talk: true }); sc.add(hm.root); }, () => {});
  let t = 0, run = true, last = performance.now();
  const zero = new THREE.Vector3();
  const loop = (now) => {
    if (!run) return; requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    if (hm.talk && preview.talk && Math.random() < dt * 0.4) hm.talk(1.5);
    hm.update(dt, zero, Math.sin(t * 0.5) * (preview.spin ? 3.1 : 0.6), null);
    const top = 1.7 * (height / 180);
    cam.position.set(0, top - 0.06, 1.45); cam.lookAt(0, top - 0.17, 0);
    if (preview.full) { cam.position.set(0, 1.0, 4.6); cam.lookAt(0, 0.95, 0); }
    r.render(sc, cam);
  };
  preview = { stop: () => { run = false; sc.traverse((o) => { if (o.geometry && !o.geometry.__shared) o.geometry.dispose(); }); r.domElement.remove(); }, full: false, talk: false, spin: false };
  requestAnimationFrame(loop);
}
function stopPreview() { if (preview) { preview.stop(); preview = null; } }

// ----- Studio Wajah: pilih/unggah wajah, rambut, kulit (format seperti template) -----
const KIND_INFO = {
  face: ['Wajah', 'Foto wajah lurus ke depan (persegi). Mata ±31% dari atas, mulut ±71% dari atas — seperti template.'],
  hair: ['Rambut 3D', 'Rambut 3D bergerak saat lari. Pilih preset atau upload file .gblhair buatan aplikasi GBL27 Hair Studio.'],
  skin: ['Kulit / Tato', 'Gambar 2:1. Strip tengah (bahu di atas → pergelangan di bawah) dipakai untuk lengan & tato.'],
};
const LOOK_KEY = { face: 'faceImg', hair: 'hair3d', skin: 'skinImg' };
function faceStudio(target, back) {
  // target: { look, height, kit, onSave(look) } — null = hanya kelola koleksi
  const look = target ? { ...target.look } : { skin: 2, hair: 1, hairColor: 0, beard: 0, face: 0 };
  let tab = 'face';
  const draw = () => {
    const opts = tab === 'hair' ? [['', null, 'Bawaan'], ...listHair3D().map(([k, n, au]) => [k, null, n + (au ? ' · ' + au : '')])] : [['', null, 'Bawaan'], ...TEMPLATES[tab].map(([k, u, n]) => [k, u, n]), ...listUploads(tab)];
    const cur = look[LOOK_KEY[tab]] || '';
    view(`${header(target ? 'Penampilan Pemain' : 'Studio Wajah', true)}<div class="creator"><div class="pv" id="pv"></div><div class="form">
      <div class="seg">${Object.keys(KIND_INFO).map((k) => `<button class="${tab === k ? 'on' : ''}" data-act="tab" data-arg="${k}">${KIND_INFO[k][0]}</button>`).join('')}</div>
      <p class="hint">${KIND_INFO[tab][1]}</p>
      <div class="thumbs">${opts.map(([k, u, n]) => `<div class="th ${cur === k ? 'on' : ''}" data-act="pick" data-arg="${k}">${u ? `<img src="${u}" alt="">` : `<div class="th0">${I(tab === 'hair' ? 'scout' : 'face')}</div>`}<span>${esc(n)}</span>${k.startsWith('u:') || k.startsWith('h3:') ? `<button class="thx" data-act="delup" data-arg="${k}">${I('trash')}</button>` : ''}</div>`).join('')}
        <label class="th up">${I('upload')}<span>${tab === 'hair' ? 'Upload .gblhair' : 'Upload'}</span><input type="file" id="upf" accept="${tab === 'hair' ? '*/*' : 'image/*'}"></label></div>
      ${tab === 'hair' ? `<label>Warna rambut (untuk preset)</label><div class="seg wrap">${HAIR_COLORS.map((c, i) => `<button class="sw ${(look.hairColor ?? 0) === i ? 'on' : ''}" style="background:${c}" data-act="hcol" data-arg="${i}"></button>`).join('')}</div>` : ''}
      <div class="two"><button data-act="talk">${I('play')} Tes Bicara</button><button data-act="view">${I('camera')} Wajah/Badan</button></div>
      ${target ? `<button class="big" data-act="save">${I('save')} SIMPAN PENAMPILAN</button>` : ''}</div></div>`, {
      back: () => { stopPreview(); back(); },
      tab: (k) => { tab = k; draw(); },
      pick: (k) => { look[LOOK_KEY[tab]] = k || undefined; draw(); },
      hcol: (i) => { look.hairColor = +i; draw(); },
      delup: (k) => { if (!confirm('Hapus item ini?')) return; if (k.startsWith('h3:')) deleteHair3D(k); else deleteUpload(k); if (look[LOOK_KEY[tab]] === k) look[LOOK_KEY[tab]] = undefined; draw(); },
      talk: () => { if (preview) { preview.talk = !preview.talk; } },
      view: () => { if (preview) preview.full = !preview.full; },
      save: () => { stopPreview(); target.onSave(look); },
    });
    startPreview(document.getElementById('pv'), { ...look, pool: target && target.pool }, target ? target.height : 180, target ? target.kit : { c1: '#f2f2f2', c2: '#111111', pat: 'p' });
    cleanup = stopPreview;
    document.getElementById('upf').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { const k = tab === 'hair' ? await importHairFile(f) : await importImage(f, tab); look[LOOK_KEY[tab]] = k; toast(tab === 'hair' ? 'Rambut 3D terpasang' : 'Gambar terpasang'); } catch (er) { alert(er.message); }
      draw();
    };
  };
  draw();
}

// ----- pembuatan pemain -----
const POS_SLOTS = { GK: 1, CB: 2, LB: 1, RB: 1, DM: 1, CM: 2, AM: 1, LW: 1, RW: 1, ST: 1 };
const POS_NEAR = { GK: ['GK'], CB: ['CB'], LB: ['LB'], RB: ['RB'], DM: ['DM', 'CM'], CM: ['CM', 'DM'], AM: ['AM', 'CM'], LW: ['LW', 'RW'], RW: ['RW', 'LW'], ST: ['ST'] };
function natOf(pool) { const n = NATIONS.find((x) => x.code === pool) || NATIONS.find((x) => x.pool === pool); return n ? n.code : null; }
function balNew() {
  const st = { name: 'Oscar Pratama', pool: 'IDN', pos: 'ST', height: 178, foot: 'R', look: { skin: 3, hair: 1, hairColor: 0, beard: 0, face: 0 }, full: false };
  const draw = () => {
    const sel = (k, vals, labels) => `<div class="seg wrap">${vals.map((v, i) => `<button class="${st.look[k] === v ? 'on' : ''}" data-act="look" data-arg="${k}|${v}">${labels ? labels[i] : v + 1}</button>`).join('')}</div>`;
    view(`${header('Buat Pemain — Umur 17', true)}<div class="creator"><div class="pv" id="pv"></div><div class="form">
      <label>Nama</label><input id="nm" value="${esc(st.name)}" maxlength="22">
      <label>Asal Negara</label><select id="pool">${Object.keys(NAME_POOLS).map((k) => `<option value="${k}" ${st.pool === k ? 'selected' : ''}>${k}</option>`).join('')}</select>
      <label>Posisi</label><select id="pos">${['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'].map((p) => `<option ${st.pos === p ? 'selected' : ''}>${p}</option>`).join('')}</select>
      <label>Tinggi: <b id="hv">${st.height}</b> cm</label><input type="range" id="ht" min="160" max="200" value="${st.height}">
      <label>Kaki</label><div class="seg"><button class="${st.foot === 'R' ? 'on' : ''}" data-act="foot" data-arg="R">Kanan</button><button class="${st.foot === 'L' ? 'on' : ''}" data-act="foot" data-arg="L">Kiri</button></div>
      <label>Warna Kulit</label><div class="seg wrap">${SKIN_TONES.map((c, i) => `<button class="sw ${st.look.skin === i ? 'on' : ''}" style="background:${c}" data-act="look" data-arg="skin|${i}"></button>`).join('')}</div>
      <label>Gaya Rambut</label>${sel('hair', [0, 1, 2, 3, 4, 5, 6, 7, 8], ['Cepak', 'Pendek', 'Spike', 'Afro', 'Gondrong', 'Botak', 'Mohawk', 'Kuncir', 'Keriting'])}
      <label>Warna Rambut</label><div class="seg wrap">${HAIR_COLORS.map((c, i) => `<button class="sw ${st.look.hairColor === i ? 'on' : ''}" style="background:${c}" data-act="look" data-arg="hairColor|${i}"></button>`).join('')}</div>
      <label>Jenggot</label>${sel('beard', [0, 1, 2], ['Tidak', 'Tipis', 'Tebal'])}
      <label>Bentuk Wajah</label>${sel('face', [0, 1, 2, 3])}
      <button class="big alt" data-act="studio">${I('face')} WAJAH / RAMBUT / KULIT KUSTOM ${st.look.faceImg || st.look.hairImg || st.look.skinImg ? '✓' : ''}</button>
      <button class="mini" data-act="view">${st.full ? 'Lihat Wajah' : 'Lihat Badan'}</button>
      <button class="big" data-act="next">${I('flag')} PILIH KLUB KASTA 3</button></div></div>`, {
      back: () => { stopPreview(); modeMenu('bal'); },
      look: (arg) => { read(); const [k, v] = arg.split('|'); st.look[k] = +v; draw(); },
      foot: (f) => { read(); st.foot = f; draw(); },
      view: () => { read(); st.full = !st.full; draw(); },
      studio: () => { read(); stopPreview(); faceStudio({ look: st.look, height: st.height, pool: st.pool, kit: { c1: '#f2f2f2', c2: '#111111', pat: 'p' }, onSave: (lk) => { st.look = lk; draw(); } }, draw); },
      next: () => { read(); stopPreview(); pickLeague(); },
    });
    const pv = document.getElementById('pv');
    startPreview(pv, { ...st.look, pool: st.pool }, st.height, { c1: '#f2f2f2', c2: '#111111', pat: 'p' });
    preview.full = st.full;
    document.getElementById('ht').oninput = (e) => { document.getElementById('hv').textContent = e.target.value; };
    document.getElementById('ht').onchange = () => { read(); draw(); };
    cleanup = stopPreview;
  };
  const read = () => {
    const g = (id) => document.getElementById(id);
    if (!g('nm')) return;
    st.name = g('nm').value.trim() || 'Pemain Baru'; st.pool = g('pool').value; st.pos = g('pos').value; st.height = +g('ht').value;
  };
  // hanya klub KASTA KETIGA dari beberapa liga — tidak bisa langsung ke klub besar
  const pickLeague = () => {
    const ls = LEAGUES.filter((l) => l.tier === 3);
    view(`${header('Pilih Liga Kasta 3', true)}<p class="hint">Karier dimulai dari bawah. Pilih liga kasta ketiga, lalu klub yang mau mengontrakmu.</p><div class="list">
      ${ls.map((l) => `<div class="li" data-act="l" data-arg="${l.id}"><b>${esc(l.name)}</b><span>${esc((COUNTRIES.find((c) => c.code === l.country) || {}).name || l.country)} · ${l.teams.length} tim</span></div>`).join('')}</div>`, {
      back: draw,
      l: (lid) => {
        const ids = [...DB.leagues[lid].teamIds].sort(() => Math.random() - 0.5).slice(0, 6); // hanya beberapa klub yang tertarik
        view(`${header('Klub yang Menawarimu Kontrak', true)}<div class="list">${ids.map((id) => { const t = getTeam(id); return `<div class="li" data-act="t" data-arg="${id}">${chip(t)}<b>${esc(t.name)}</b><span class="rt">${Math.round(C.strength(id))}</span></div>`; }).join('')}</div>`, { back: pickLeague, t: start });
      },
    });
  };
  const start = async (id) => {
    const t = getTeam(id);
    const r = Math.random;
    const ovr = 52 + Math.floor(r() * 5);
    const P = { id: 'BAL_' + Date.now().toString(36), name: shortName(st.name), full: st.name, pool: st.pool, pos: st.pos, age: 17, ovr, potential: 82 + Math.floor(r() * 13), height: st.height, foot: st.foot, num: 0, attrs: makeAttrs(r, st.pos, ovr), look: { ...st.look }, team: id, custom: true };
    const ctx = newCtx(); ctx.custom.push(P);
    const data = { teamId: id, leagueId: t.league, season: 1, ctx, leagueMap: {}, playerId: P.id, formation: '4-3-3', history: [],
      career: { goals: 0, assists: 0, apps: 0, ratingSum: 0, caps: 0, intlGoals: 0, trust: 35, form: [], clubs: [{ team: id, name: t.name, season: 1 }], trophies: [], natCalled: false, natPending: 0, starts: 0, subs: 0, benched: 0 } };
    C.newSeason(data);
    const sv = SV.createSave('bal', `Legenda ${st.name}`, data);
    if (S().cutscenes) await cut(() => csContract({ team: t, kit: { c1: t.c1, c2: t.c2, pat: t.pat }, player: { ...P, num: squadOf(id, ctx).find((x) => x.id === P.id).num }, years: 2, wage: '€' + (1 + Math.floor(r() * 3)) + ' rb', role: 'Pemain Muda / Cadangan' }));
    toast('Karier dimulai! Data tersimpan otomatis');
    balHub(sv);
  };
  draw();
}
function shortName(n) { const p = n.trim().split(/\s+/); return p.length > 1 ? `${p[0][0]}. ${p.slice(1).join(' ')}` : n; }

function balDefaults(d) {
  const c = d.career;
  for (const [k, v] of Object.entries({ caps: 0, intlGoals: 0, trust: 45, form: [], clubs: [{ team: d.teamId, name: teamName(d.teamId), season: 1 }], trophies: [], natCalled: false, natPending: 0, starts: 0, subs: 0, benched: 0 })) if (c[k] === undefined) c[k] = JSON.parse(JSON.stringify(v));
  return c;
}
const avgForm = (c) => (c.form.length ? c.form.reduce((a, b) => a + b, 0) / c.form.length : 6.3);
// peran minggu ini: starter / cadangan / tidak dimainkan — berdasarkan OVR, kepercayaan pelatih & performa
function balRole(d, P) {
  const c = d.career;
  if (d.roleWeek === `${d.season}|${d.week}`) return d.role;
  const sq = squadOf(d.teamId, d.ctx).filter((p) => p.id !== P.id && POS_NEAR[P.pos].includes(p.pos));
  const score = P.ovr + (c.trust - 50) * 0.2 + (avgForm(c) - 6.5) * 2.5 + (Math.random() - 0.5) * 2;
  const rank = sq.filter((o) => o.ovr > score).length;
  const slots = POS_SLOTS[P.pos] || 1;
  d.role = rank < slots ? 'start' : (rank < slots + 3 && c.trust >= 22) || c.trust >= 50 ? 'sub' : 'out';
  d.roleWeek = `${d.season}|${d.week}`;
  return d.role;
}
const ROLE_TXT = { start: ['Starter', 'Pelatih memasangmu sebagai starter!'], sub: ['Cadangan', 'Kamu di bangku cadangan, siap masuk di babak kedua.'], out: ['Tidak dimainkan', 'Pelatih tidak memasukkanmu ke skuad. Tingkatkan latihan & performa.'] };

function balHub(save) {
  const d = save.data;
  const c = balDefaults(d);
  const P = d.ctx.custom.find((p) => p.id === d.playerId);
  if (d.retired) return balRetired(save);
  const me = d.teamId;
  const fx = C.userFixture(d, me);
  const L = DB.leagues[d.leagueId];
  const table = C.sortTable(d.table);
  const pos = table.findIndex((r) => r.id === me) + 1;
  const half = Math.floor(d.fixtures.length / 2);
  // jendela transfer tengah musim
  if (fx && d.week >= half && d.midWindow !== d.season) { d.midWindow = d.season; SV.writeSave(save); return balWindow(save, 'mid'); }
  const role = fx ? balRole(d, P) : null;
  const nat = natOf(P.pool);
  const sq = squadOf(me, d.ctx); const num = (sq.find((x) => x.id === P.id) || {}).num;
  view(`${header('Become a Legend', true)}
    <div class="hub"><div class="pcard big2"><div><b>${esc(P.full || P.name)}</b> <span class="numb">#${num}</span></div>
      <span>${P.pos} · OVR <b>${Math.round(P.ovr)}</b> · Usia ${P.age} · ${chip(getTeam(me))} ${esc(teamName(me))}</span>
      <span>${esc(L.name)} · Musim ${d.season} · Pekan ${Math.min(d.week + 1, d.fixtures.length)}/${d.fixtures.length} · Posisi klub ${pos}</span>
      <div class="trust"><span>Kepercayaan pelatih</span><div class="bar"><i style="width:${Math.round(c.trust)}%"></i></div><b>${Math.round(c.trust)}</b></div>
      <span>Form 5 laga: ${c.form.length ? c.form.map((x) => x.toFixed(1)).join(' · ') : '-'} · Laga ${c.apps} (starter ${c.starts}) · Gol ${c.goals} · Assist ${c.assists}${c.caps ? ` · Timnas ${c.caps} caps` : ''}</span></div>
    ${fx ? `<div class="next">Berikutnya: <b>${esc(teamName(fx[0]))}</b> vs <b>${esc(teamName(fx[1]))}</b></div>
      <div class="role r-${role}"><b>${ROLE_TXT[role][0]}</b> — ${ROLE_TXT[role][1]}</div>
      <div class="two">${role === 'out' ? `<button class="big" data-act="sim">${I('skip')} LANJUT (TIDAK BERMAIN)</button>` : `<button class="big" data-act="play">${I('play')} MAINKAN</button><button class="big alt" data-act="sim">${I('skip')} SIMULASI</button>`}</div>`
      : `<button class="big" data-act="endseason">${I('finish')} AKHIRI MUSIM</button>`}
    ${c.natPending > 0 && nat ? `<button class="big alt" data-act="nat">${I('flag')} PANGGILAN TIMNAS — MAIN UNTUK ${esc(getTeam('NAT_' + nat).name)}</button>` : ''}
    <div class="grid sm">
      <div class="card" data-act="train">${I('dumbbell')} Latihan</div><div class="card" data-act="career">${I('chart')} Karier</div>
      <div class="card" data-act="look">${I('face')} Penampilan</div><div class="card" data-act="table">${I('list')} Klasemen</div>
      <div class="card" data-act="scorers">${I('ball')} Top Skor</div><div class="card" data-act="squad">${I('users')} Skuad</div>
      <div class="card" data-act="savequit">${I('save')} Simpan & Keluar</div></div></div>`, {
    back: () => { SV.writeSave(save); modeMenu('bal'); },
    play: () => balPlay(save, fx, role),
    sim: () => {
      const r = C.simMatch(fx[0], fx[1], d.ctx);
      const fake = { score: r, events: [], players: [] };
      if (role !== 'out') { const rating = 5.6 + Math.random() * 1.9 * (role === 'sub' ? 0.8 : 1); fake.players.push({ id: d.playerId, goals: Math.random() < (role === 'sub' ? 0.08 : 0.15) + (P.pos === 'ST' ? 0.15 : 0) ? 1 : 0, assists: Math.random() < 0.12 ? 1 : 0, rating }); }
      balAfter(save, fx, fake, true, role);
      toast(`${teamName(fx[0])} ${r[0]} - ${r[1]} ${teamName(fx[1])}`);
    },
    nat: () => balNational(save),
    endseason: () => balEndSeason(save),
    train: () => trainView(save),
    career: () => balCareer(save),
    look: () => faceStudio({ look: P.look, height: P.height, pool: P.pool, kit: { c1: getTeam(me).c1, c2: getTeam(me).c2, pat: getTeam(me).pat }, onSave: (lk) => { P.look = lk; SV.writeSave(save); toast('Penampilan disimpan'); balHub(save); } }, () => balHub(save)),
    table: () => tableView(d, () => balHub(save)),
    scorers: () => scorersView(d, () => balHub(save)),
    squad: () => squadView(d, me, () => balHub(save), save),
    savequit: () => { SV.writeSave(save); toast('Tersimpan'); home(); },
  });
}

async function balPlay(save, fx, role) {
  const d = save.data, c = d.career;
  const P = d.ctx.custom.find((p) => p.id === d.playerId);
  const me = d.teamId, userSide = fx[0] === me ? 0 : 1;
  let startMin = 0, startScore = null;
  if (role === 'sub') {
    // simulasi sampai kamu masuk (menit 55–80)
    startMin = 55 + Math.floor(Math.random() * 26);
    const full = C.simMatch(fx[0], fx[1], d.ctx);
    startScore = full.map((g) => { let k = 0; for (let i = 0; i < g; i++) if (Math.random() < startMin / 90) k++; return k; });
  }
  const s = S();
  preMatch({ home: fx[0], away: fx[1], userSide, ctx: d.ctx, balPlayerId: d.playerId, formation: d.formation, title: `${DB.leagues[d.leagueId].name} — Pekan ${d.week + 1}`,
    startMin, startScore, arrival: true,
    before: s.cutscenes ? () => csTraining({ team: getTeam(me), player: P, coachLine: role === 'start' ? 'Kamu starter hari ini. Buktikan kepercayaan saya!' : 'Tetap siap dari bangku. Kesempatanmu akan datang.' }) : null,
    onEnd: (res) => balAfter(save, fx, res, false, role) }, () => balHub(save));
}

function balAfter(save, fx, res, simmed, role) {
  const d = save.data, c = balDefaults(d);
  const P = d.ctx.custom.find((p) => p.id === d.playerId);
  for (const e of res.events || []) if (e.type === 'goal' && e.pid) d.scorers[e.pid] = (d.scorers[e.pid] || 0) + 1;
  if (simmed) for (const [side, tid] of [[0, fx[0]], [1, fx[1]]]) {
    const sq = squadOf(tid, d.ctx).filter((p) => p.pos !== 'GK' && p.id !== d.playerId);
    for (let i = 0; i < res.score[side]; i++) { const p = sq[Math.floor(Math.random() * Math.min(sq.length, 14))]; if (p) d.scorers[p.id] = (d.scorers[p.id] || 0) + 1; }
  }
  C.simWeek(d, d.teamId, res.score.slice(0, 2));
  const me = res.players.find((p) => p.id === d.playerId);
  const trained = d.trainWeek === d.week - 1;
  if (role === 'out' || !me) {
    c.benched++; c.trust = clamp(c.trust + (trained ? 2.5 : 0.5), 0, 100);
  } else {
    const rt = me.rating || 6;
    c.apps++; if (role === 'start') c.starts++; else c.subs++;
    c.goals += me.goals || 0; c.assists += me.assists || 0; c.ratingSum += rt;
    if (simmed && me.goals) d.scorers[d.playerId] = (d.scorers[d.playerId] || 0) + me.goals;
    c.form.push(Math.round(rt * 10) / 10); if (c.form.length > 5) c.form.shift();
    const dT = (rt - (role === 'start' ? 6.5 : 6.2)) * (role === 'start' ? 7 : 5) + (me.goals || 0) * 3 + (trained ? 1.5 : 0);
    c.trust = clamp(c.trust + dT, 0, 100);
    growPlayer(P, clamp((rt - 5.8) * 0.22, -0.2, 0.9) * (P.age < 21 ? 1.4 : P.age < 25 ? 1.1 : P.age > 31 ? 0.4 : 0.9));
    if (rt >= 7.5) toast(`Penampilan hebat! Kepercayaan pelatih naik (${Math.round(c.trust)})`);
    else if (rt < 5.8) toast(`Performa menurun. Kepercayaan pelatih turun (${Math.round(c.trust)})`);
  }
  SV.writeSave(save);
  balHub(save);
}

// panggilan timnas (diputuskan di jendela transfer)
function balCallup(d, P) {
  const c = d.career, nat = natOf(P.pool);
  if (!nat) return false;
  const n = NATIONS.find((x) => x.code === nat);
  const ok = P.ovr >= n.rating - 7 && avgForm(c) >= 6.4 && P.age >= 18;
  c.natCalled = ok; if (ok) c.natPending = (c.natPending || 0) + 1;
  return ok;
}
function balNational(save) {
  const d = save.data, c = d.career;
  const P = d.ctx.custom.find((p) => p.id === d.playerId);
  const nat = natOf(P.pool);
  const opp = NATIONS.filter((n) => n.code !== nat && Math.abs(n.rating - NATIONS.find((x) => x.code === nat).rating) < 9);
  const o = opp[Math.floor(Math.random() * opp.length)] || NATIONS.find((n) => n.code !== nat);
  preMatch({ home: 'NAT_' + nat, away: 'NAT_' + o.code, userSide: 0, balPlayerId: P.id, extraPlayer: P, title: `Laga Internasional — ${getTeam('NAT_' + nat).name}`, arrival: true,
    onEnd: (res) => {
      const me = res.players.find((p) => p.id === P.id);
      c.natPending = Math.max(0, c.natPending - 1); c.caps++;
      if (me) { c.intlGoals += me.goals || 0; growPlayer(P, clamp(((me.rating || 6) - 6) * 0.2, -0.1, 0.6)); }
      SV.writeSave(save); toast(`Caps timnas: ${c.caps}`); balHub(save);
    } }, () => balHub(save));
}

// jendela transfer: tawaran klub, dijual klub, negosiasi antar manajemen
function balOffers(d, P) {
  const cur = getTeam(d.teamId), c = d.career, f = avgForm(c);
  const lift = f >= 7 ? 5 : f >= 6.6 ? 3 : 1;
  return Object.values(DB.teams).filter((t) => t.id !== d.teamId && t.tier <= cur.tier && t.tier >= cur.tier - 1 && t.rating <= P.ovr + lift + 3 && t.rating >= Math.min(cur.rating - 2, P.ovr - 6))
    .sort(() => Math.random() - 0.5).slice(0, f >= 6.4 || c.trust < 30 ? 3 : 1).map((t) => t.id);
}
function balWindow(save, when) {
  const d = save.data, c = d.career;
  const P = d.ctx.custom.find((p) => p.id === d.playerId);
  const called = balCallup(d, P);
  const offers = balOffers(d, P);
  const sold = c.trust < 22 && offers.length > 0 && (c.benched >= 4 || Math.random() < 0.6);
  const value = Math.max(0.05, price(P));
  const go = async (id, auto) => {
    const buyer = getTeam(id), seller = getTeam(d.teamId);
    let fee = value;
    if (S().cutscenes) { let r; await cut(async () => { r = await csNego({ buyer, seller, player: P, value, mode: 'auto', fmt: fmtM }); }); fee = r.fee || value; }
    d.ctx.transfers[d.playerId] = id; d.teamId = id; d.leagueId = d.leagueMap[id] || buyer.league;
    c.trust = auto ? 40 : 45; c.benched = 0; c.clubs.push({ team: id, name: buyer.name, season: d.season, fee });
    if (when === 'mid') { /* lanjut musim di liga baru: jadwal baru */ }
    C.newSeason(d); C.clearStrCache(); d.ctx.rev++; d.roleWeek = null;
    if (when === 'mid') d.midWindow = d.season;
    SV.writeSave(save);
    const num = (squadOf(id, d.ctx).find((x) => x.id === P.id) || {}).num || 0;
    if (S().cutscenes) await cut(() => csContract({ team: buyer, kit: { c1: buyer.c1, c2: buyer.c2, pat: buyer.pat }, player: { ...P, num }, years: 2 + Math.floor(Math.random() * 3), wage: fmtM(value * 0.05), role: P.ovr >= buyer.rating ? 'Pemain Inti' : 'Pemain Rotasi' }));
    toast(`Resmi pindah ke ${buyer.name}!`, 3000);
    balHub(save);
  };
  if (sold) {
    const id = offers[0];
    view(`${header('Jendela Transfer')}<div class="panel"><p>${I('handshake')} Kepercayaan pelatih padamu sangat rendah (${Math.round(c.trust)}). Manajemen <b>${esc(teamName(d.teamId))}</b> memutuskan <b>menjualmu</b> ke <b>${esc(teamName(id))}</b>.</p>
      ${called ? `<p>${I('flag')} Kamu tetap dipanggil timnas!</p>` : ''}</div><button class="big" data-act="ok">${I('play')} LIHAT NEGOSIASI</button>`, { ok: () => go(id, true) });
    return;
  }
  view(`${header(when === 'mid' ? 'Jendela Transfer Tengah Musim' : 'Jendela Transfer')}<div class="panel">
    <p>Nilai pasarmu: <b>${fmtM(value)}</b> · Kepercayaan pelatih: <b>${Math.round(c.trust)}</b> · Form: <b>${avgForm(c).toFixed(1)}</b></p>
    ${called ? `<p>${I('flag')} <b>Kamu dipanggil tim nasional!</b> Main dari menu utama karier.</p>` : ''}</div>
    ${offers.length ? `<h3>Klub yang Tertarik</h3><div class="list">${offers.map((id) => `<div class="li" data-act="acc" data-arg="${id}">${chip(getTeam(id))}<b>${esc(teamName(id))}</b><span>${esc(DB.leagues[getTeam(id).league].name)} · Kasta ${getTeam(id).tier} · Terima</span></div>`).join('')}</div>` : '<p class="hint">Belum ada klub yang menawar. Tingkatkan performa!</p>'}
    <button class="big alt" data-act="stay">${I('shield')} BERTAHAN DI ${esc(teamName(d.teamId).toUpperCase())}</button>`, {
    acc: (id) => go(id, false),
    stay: () => { SV.writeSave(save); when === 'end' ? balHub(save) : balHub(save); },
  });
}

function balEndSeason(save) {
  const d = save.data, c = d.career;
  const P = d.ctx.custom.find((p) => p.id === d.playerId);
  const champ = C.sortTable(d.table)[0].id;
  const pos = C.sortTable(d.table).findIndex((r) => r.id === d.teamId) + 1;
  const { notes } = C.promoteRelegate(d);
  d.history.push({ season: d.season, league: d.leagueId, pos, champ, team: d.teamId, apps: c.apps, goals: c.goals });
  if (champ === d.teamId) c.trophies.push(`${DB.leagues[d.leagueId].name} ${d.season}`);
  d.leagueId = d.leagueMap[d.teamId] || getTeam(d.teamId).league;
  P.age++;
  if (P.age > 31) { P.ovr = Math.max(45, P.ovr - (0.8 + Math.random() * 1.4) * (P.age > 34 ? 1.6 : 1)); growPlayer(P, 0); }
  d.season++; C.clearStrCache(); d.ctx.rev++; C.newSeason(d); d.roleWeek = null; c.trust = clamp(c.trust * 0.8 + 10, 0, 100);
  SV.writeSave(save);
  const canRetire = P.age >= 35, mustRetire = P.age >= 45;
  view(`${header('Akhir Musim ' + (d.season - 1))}<div class="panel">
    <p>${I('trophy')} Juara: <b>${esc(teamName(champ))}</b> · Posisi timmu: <b>${pos}</b></p>
    ${notes.map((n) => `<p class="hint">${esc(n)}</p>`).join('')}
    <p>Usia kamu sekarang <b>${P.age}</b> · OVR <b>${Math.round(P.ovr)}</b></p>
    ${mustRetire ? '<p><b>Usia 45: saatnya gantung sepatu.</b></p>' : canRetire ? '<p class="hint">Kamu sudah boleh pensiun (35–45 tahun).</p>' : ''}</div>
    ${mustRetire ? `<button class="big" data-act="retire">${I('trophy')} PENSIUN SEBAGAI LEGENDA</button>` : `<button class="big" data-act="win">${I('handshake')} JENDELA TRANSFER</button>${canRetire ? `<button class="big alt" data-act="retire">${I('trophy')} PENSIUN SEKARANG</button>` : ''}`}`, {
    win: () => balWindow(save, 'end'),
    retire: () => { d.retired = true; SV.writeSave(save); balRetired(save); },
  });
}

function balCareer(save) {
  const d = save.data, c = balDefaults(d);
  view(`${header('Perjalanan Karier', true)}<div class="panel stats">
    <div class="row"><b>Total</b><span>Laga ${c.apps} · Gol ${c.goals} · Assist ${c.assists} · Rata-rata ${(c.ratingSum / Math.max(1, c.apps)).toFixed(2)}</span></div>
    <div class="row"><b>Timnas</b><span>${c.caps} caps · ${c.intlGoals} gol</span></div>
    <div class="row"><b>Trofi</b><span>${c.trophies.length ? c.trophies.map(esc).join(', ') : '-'}</span></div></div>
    <h3>Klub</h3><div class="list">${c.clubs.map((k) => `<div class="li">${chip(getTeam(k.team) || { c1: '#888', c2: '#444' })}<b>${esc(k.name)}</b><span>sejak musim ${k.season}${k.fee ? ' · ' + fmtM(k.fee) : ''}</span></div>`).join('')}</div>
    <h3>Musim</h3><table class="tbl"><tr><th>Musim</th><th>Klub</th><th>Pos</th><th>Laga</th><th>Gol</th></tr>${d.history.map((h, i) => `<tr><td>${h.season}</td><td>${esc(teamName(h.team || d.teamId))}</td><td>${h.pos}</td><td>${h.apps != null ? h.apps - (i ? d.history[i - 1].apps || 0 : 0) : '-'}</td><td>${h.goals != null ? h.goals - (i ? d.history[i - 1].goals || 0 : 0) : '-'}</td></tr>`).join('')}</table>`, { back: () => balHub(save) });
}
function balRetired(save) {
  const d = save.data, c = balDefaults(d);
  const P = d.ctx.custom.find((p) => p.id === d.playerId);
  view(`${header('Legenda Telah Pensiun', true)}<div class="panel center"><h2>${I('trophy')} ${esc(P.full || P.name)}</h2>
    <p>Pensiun di usia ${P.age} · ${c.clubs.length} klub · ${c.apps} laga · ${c.goals} gol · ${c.assists} assist · ${c.caps} caps timnas</p>
    <p>${c.trophies.length ? 'Trofi: ' + c.trophies.map(esc).join(', ') : 'Belum ada trofi — tapi perjalananmu dari kasta ketiga tetap luar biasa!'}</p></div>
    <button class="big alt" data-act="career">${I('chart')} LIHAT PERJALANAN KARIER</button>`, { back: () => modeMenu('bal'), career: () => balCareer(save) });
}

function trainView(save) {
  const d = save.data;
  const P = d.ctx.custom.find((p) => p.id === d.playerId);
  d.trainWeek = d.trainWeek ?? -1;
  const can = d.trainWeek !== d.week;
  const names = { spd: 'Kecepatan', sht: 'Tembakan', pas: 'Umpan', dri: 'Dribel', def: 'Bertahan', phy: 'Fisik', gk: 'Kiper' };
  view(`${header('Latihan', true)}<div class="panel"><p>${can ? 'Pilih satu atribut untuk dilatih minggu ini (+1). Latihan serius juga menaikkan kepercayaan pelatih.' : 'Sudah latihan minggu ini. Mainkan laga berikutnya.'}</p>
    ${Object.keys(P.attrs).filter((k) => k !== 'gk' || P.pos === 'GK').map((k) => `<div class="row"><span>${names[k]}</span><div class="bar"><i style="width:${P.attrs[k]}%"></i></div><b>${P.attrs[k]}</b>${can ? `<button class="mini" data-act="t" data-arg="${k}">Latih</button>` : ''}</div>`).join('')}</div>`, {
    back: () => (save.mode === 'bal' ? balHub(save) : seasonHub(save)),
    t: (k) => { P.attrs[k] = Math.min(99, P.attrs[k] + 1); P.ovr = Math.min(P.potential, P.ovr + 0.15); d.trainWeek = d.week; if (d.career && d.career.trust != null) d.career.trust = clamp(d.career.trust + 2, 0, 100); SV.writeSave(save); toast('Latihan selesai'); trainView(save); },
  });
}

// ===================== PIALA =====================
function cupsMenu() {
  const saves = SV.listSaves('cup');
  view(`${header('Piala Kontinental', true)}<div class="list">
    ${CUPS.map((c) => `<div class="li cup" style="background:linear-gradient(90deg,${c.color},transparent)" data-act="new" data-arg="${c.id}"><b>${esc(c.name)}</b><span>${c.short} · Game Baru</span></div>`).join('')}
    <div class="li" data-act="load"><b>${I('folder')} Muat Data Piala (${saves.length})</b></div></div>`, {
    back: home,
    new: (id) => {
      const cup = CUPS.find((c) => c.id === id);
      const teams = cupTeams(id);
      // isi hingga 32 dari liga sumber
      if (teams.length < 32) for (const [lid] of cup.from) for (const tid of DB.leagues[lid].teamIds) if (teams.length < 32 && !teams.includes(tid)) teams.push(tid);
      teamPicker(`${cup.short} — Pilih Tim`, (tid) => startCup('cup', cup.name, teams, tid), cupsMenu, { list: teams });
    },
    load: () => loadList('cup', cupsMenu),
  });
}
function nationsMenu() {
  const asia = ['IDN', 'JPN', 'KOR', 'KSA', 'IRN', 'AUS', 'QAT', 'UZB', 'THA', 'VIE', 'MAS', 'CHN', 'IND', 'IRQ', 'JOR', 'BHR'];
  view(`${header('Negara', true)}<div class="list">
    <div class="li" data-act="friendly"><b>${I('handshake')} Laga Persahabatan</b><span>Pilih dua tim nasional</span></div>
    <div class="li" data-act="wc"><b>${I('globe')} Piala Dunia GBL</b><span>32 negara</span></div>
    <div class="li" data-act="ac"><b>${I('globe')} Piala Asia GBL</b><span>16 negara Asia</span></div>
    <div class="li" data-act="aff"><b>${I('island')} Piala Asia Tenggara</b><span>8 negara (dengan undangan)</span></div>
    <div class="li" data-act="load"><b>${I('folder')} Muat Data Turnamen (${SV.listSaves('nation').length})</b></div></div>`, {
    back: home,
    friendly: () => {
      const list = NATIONS.map((n) => 'NAT_' + n.code);
      teamPicker('Tim Kamu', (h) => teamPicker('Lawan', (a) => { if (a === h) return toast('Pilih negara berbeda'); preMatch({ home: h, away: a, userSide: 0, title: 'Persahabatan', onEnd: nationsMenu }, nationsMenu); }, nationsMenu, { list }), nationsMenu, { list });
    },
    wc: () => { const list = NATIONS.map((n) => 'NAT_' + n.code).slice(0, 32); teamPicker('Piala Dunia — Pilih Negara', (t) => startCup('nation', 'Piala Dunia GBL', list, t), nationsMenu, { list }); },
    ac: () => { const list = asia.map((c) => 'NAT_' + c); teamPicker('Piala Asia — Pilih Negara', (t) => startCup('nation', 'Piala Asia GBL', list, t), nationsMenu, { list }); },
    aff: () => { const list = ['IDN', 'THA', 'VIE', 'MAS', 'AUS', 'CHN', 'IND', 'UZB'].map((c) => 'NAT_' + c); teamPicker('Piala Asia Tenggara — Pilih Negara', (t) => startCup('nation', 'Piala Asia Tenggara GBL', list, t), nationsMenu, { list }); },
    load: () => loadList('nation', nationsMenu),
  });
}
function startCup(mode, name, teams, teamId) {
  let ids = [...teams];
  const n = ids.length >= 32 ? 32 : ids.length >= 16 ? 16 : 8;
  if (!ids.slice(0, n).includes(teamId)) ids = [teamId, ...ids.filter((x) => x !== teamId)];
  ids = ids.slice(0, n);
  const data = { teamId, cupName: name, cup: C.newCup(ids), ctx: newCtx(), formation: '4-3-3' };
  const s = SV.createSave(mode, `${name} — ${teamName(teamId)}`, data);
  cupHub(s);
}
function cupHub(save) {
  const d = save.data, cup = d.cup, me = d.teamId;
  const out = C.isEliminated(cup, me);
  const fx = !out && cup.stage !== 'done' ? C.cupUserMatch(cup, me) : null;
  const stageName = cup.stage === 'group' ? `Fase Grup · Matchday ${cup.matchday + 1}` : cup.stage === 'ko' ? C.KO_NAMES[cup.ko.length * 2] || 'Gugur' : 'Selesai';
  const myGroup = cup.groups.find((g) => g.ids.includes(me));
  view(`${header(d.cupName, true)}<div class="hub"><div class="hubinfo">${chip(getTeam(me))}<b>${esc(teamName(me))}</b><span>${stageName}</span></div>
    ${cup.stage === 'done' ? `<div class="panel center"><h2>${I('trophy')} Juara: ${esc(teamName(cup.winner))}</h2>${cup.winner === me ? '<p>SELAMAT! Kamu juara!</p>' : ''}</div>` : ''}
    ${out && cup.stage !== 'done' ? `<p class="center">Timmu tersingkir.</p><button class="big alt" data-act="simall">⏩ Simulasikan sampai selesai</button>` : ''}
    ${fx ? `<div class="next">Berikutnya: <b>${esc(teamName(fx[0]))}</b> vs <b>${esc(teamName(fx[1]))}</b></div><div class="two"><button class="big" data-act="play">▶ MAINKAN</button><button class="big alt" data-act="sim">⏩ SIMULASI</button></div>` : ''}
    ${myGroup ? `<h3>Grup Kamu</h3><table class="tbl"><tr><th>Tim</th><th>M</th><th>SG</th><th>Poin</th></tr>${C.sortTable(myGroup.table).map((r) => `<tr class="${r.id === me ? 'me' : ''}"><td>${esc(teamName(r.id))}</td><td>${r.p}</td><td>${r.gf - r.ga}</td><td><b>${r.pts}</b></td></tr>`).join('')}</table>` : ''}
    <div class="grid sm"><div class="card" data-act="groups">${I('list')} Semua Grup</div><div class="card" data-act="last">${I('calendar')} Hasil Terakhir</div><div class="card" data-act="savequit">${I('save')} Simpan & Keluar</div></div></div>`, {
    back: () => { SV.writeSave(save); save.mode === 'cup' ? cupsMenu() : nationsMenu(); },
    play: () => preMatch({ home: fx[0], away: fx[1], userSide: fx[0] === me ? 0 : 1, ctx: d.ctx, formation: d.formation, knockout: cup.stage === 'ko', title: `${d.cupName} — ${stageName}`, onFormation: (f) => { d.formation = f; },
      onEnd: (res) => { const r = res.score.slice(0, 2); if (res.pens) r.pens = res.pens; C.cupStep(cup, me, r, d.ctx); SV.writeSave(save); cupHub(save); } }, () => cupHub(save)),
    sim: () => { C.cupStep(cup, me, null, d.ctx); SV.writeSave(save); cupHub(save); },
    simall: () => { let k = 0; while (cup.stage !== 'done' && k++ < 20) C.cupStep(cup, me, null, d.ctx); SV.writeSave(save); cupHub(save); },
    groups: () => view(`${header('Semua Grup', true)}${cup.groups.map((g, i) => `<h3>Grup ${String.fromCharCode(65 + i)}</h3><table class="tbl">${C.sortTable(g.table).map((r) => `<tr class="${r.id === me ? 'me' : ''}"><td>${esc(teamName(r.id))}</td><td>${r.p}</td><td>${r.gf - r.ga}</td><td><b>${r.pts}</b></td></tr>`).join('')}</table>`).join('')}`, { back: () => cupHub(save) }),
    last: () => { const L = cup.results[cup.results.length - 1] || []; view(`${header('Hasil Terakhir', true)}<div class="list">${L.map(([a, b, x, y, p]) => `<div class="li"><b class="grow right">${esc(teamName(a))}</b><span class="score">${x} - ${y}${p ? ` (pen ${p[0]}-${p[1]})` : ''}</span><b class="grow">${esc(teamName(b))}</b></div>`).join('') || '<p class="hint">Belum ada.</p>'}</div>`, { back: () => cupHub(save) }); },
    savequit: () => { SV.writeSave(save); toast('Tersimpan'); home(); },
  });
}

// ===================== EDIT DATA =====================
function editMenu() {
  teamPicker('Edit — Pilih Tim', (id) => editTeam(id), home, { nations: false });
}
function editTeam(id) {
  const t = getTeam(id), E = SV.loadStore().edits;
  const sq = squadOf(id);
  view(`${header('Edit — ' + t.name, true)}<div class="panel"><div class="row"><input id="tn" value="${esc(t.name)}"><button data-act="rename">Ubah Nama Tim</button></div></div>
    <table class="tbl"><tr><th>Pemain</th><th>Pos</th><th>OVR</th><th></th></tr>${sq.map((p) => `<tr><td>${esc(p.name)}</td><td>${p.pos}</td><td>${p.ovr}</td><td><button class="mini" data-act="ed" data-arg="${p.id}">Edit</button></td></tr>`).join('')}</table>`, {
    back: editMenu,
    rename: () => { const v = document.getElementById('tn').value.trim(); if (!v) return; E.teamNames[id] = v; SV.persist(); buildDB(E); toast('Nama tim diubah'); editTeam(id); },
    ed: (pid) => editPlayer(pid, id),
  });
}
function editPlayer(pid, teamId) {
  const p = DB.players[pid], E = SV.loadStore().edits;
  view(`${header('Edit Pemain', true)}<div class="panel"><label>Nama</label><input id="pn" value="${esc(p.name)}"><button class="big" data-act="save">Simpan Nama</button>
    <p class="hint">Transfer pemain ke klub lain (untuk menyesuaikan bursa transfer terbaru):</p><button class="big alt" data-act="move">Pindahkan ke Klub Lain</button>
    <button class="big alt" data-act="face">${I('face')} Wajah / Rambut / Kulit</button></div>`, {
    back: () => editTeam(teamId),
    face: () => { const t = getTeam(p.team); faceStudio({ look: p.look || {}, height: p.height || 180, pool: p.pool, kit: { c1: t.c1, c2: t.c2, pat: t.pat }, onSave: (lk) => { E.looks = E.looks || {}; E.looks[pid] = { faceImg: lk.faceImg, hair3d: lk.hair3d, hairColor: lk.hairColor, skinImg: lk.skinImg }; SV.persist(); buildDB(E); toast('Wajah pemain disimpan'); editPlayer(pid, teamId); } }, () => editPlayer(pid, teamId)); },
    save: () => { const v = document.getElementById('pn').value.trim(); if (!v) return; E.playerNames[pid] = v; SV.persist(); buildDB(E); toast('Tersimpan'); editTeam(teamId); },
    move: () => teamPicker('Pindah ke...', (nt) => { if (nt.startsWith('NAT_')) return toast('Pilih klub'); E.transfers[pid] = nt; SV.persist(); buildDB(E); C.clearStrCache(); toast(`${p.name} pindah ke ${teamName(nt)}`); editTeam(teamId); }, () => editPlayer(pid, teamId), { nations: false }),
  });
}

// ===================== DATA & BACKUP =====================
function dataMenu() {
  const st = SV.loadStore();
  view(`${header('Data & Backup', true)}<div class="panel">
    <p>Semua progres disimpan otomatis setelah setiap laga & aksi. Jumlah data tersimpan: <b>${st.saves.length}</b> (tanpa batas slot).</p>
    <p class="hint">Data tetap aman saat update aplikasi (APK ditandatangani kunci yang sama). Untuk ekstra aman, buat file backup.</p>
    <button class="big" data-act="exp">${I('upload')} Buat File Backup</button>
    <label class="big alt filebtn">${I('download')} Pulihkan dari File Backup<input type="file" id="imp" accept=".json,application/json"></label>
    <button class="big alt" data-act="paste">${I('list')} Pulihkan dari Teks</button></div>
    <h3>Semua Data</h3><div class="list">${st.saves.map((s) => `<div class="li"><div class="grow" data-act="open" data-arg="${s.id}"><b>${esc(s.name)}</b><span>${MODE_NAMES[s.mode]} · ${new Date(s.updated).toLocaleString('id-ID')}</span></div><button class="del" data-act="del" data-arg="${s.id}">Hapus</button></div>`).join('')}</div>`, {
    back: home,
    exp: () => { const r = SV.exportBackup(); toast('Backup tersimpan: ' + r.where, 4000); },
    paste: () => { const t = prompt('Tempel isi file backup (JSON):'); if (t) doImport(t); },
    open: (id) => openSave(SV.getSave(id)),
    del: (id) => { if (confirm('Hapus data ini?')) { SV.deleteSave(id); dataMenu(); } },
  });
  document.getElementById('imp').onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    const rd = new FileReader(); rd.onload = () => doImport(rd.result); rd.readAsText(f);
  };
}
function doImport(text) {
  try { const n = SV.importBackup(text); buildDB(SV.loadStore().edits); toast(`Backup dipulihkan (${n} data)`); dataMenu(); }
  catch (e) { alert('Gagal memulihkan: ' + e.message); }
}

// ===================== BOOT =====================
// layar loading dulu, lalu "ketuk untuk mulai" (membuka audio), lalu lobi
function loadingScreen() {
  const tips = ['Tekan PASS dekat rekan: bola otomatis diarahkan.', 'Become a Legend dimulai dari umur 17 di kasta ketiga.', 'Upload wajahmu sendiri di Studio Wajah.', 'Wasit bisa cek VAR beberapa detik sebelum keputusan.', 'Performa buruk? Kepercayaan pelatih turun, kamu bisa dijual.', 'Babak kedua biasanya punya tambahan waktu lebih banyak.'];
  app.classList.remove('onstage');
  setTimeout(() => AU.say('opening', true), 300);
  app.innerHTML = `<div class="loading"><div class="ld-pitch"></div><div class="logo">GBL<span>27</span></div>
    <div class="ld-ball">${I('ball')}</div><div class="ld-bar"><i id="ldb"></i></div><div class="ld-txt" id="ldt">Memuat model pemain 3D… 0%</div>
    <div class="ld-tip" id="ldtip">${tips[0]}</div><div class="credit">Credit by OSCAR</div></div>`;
  let ti = 0;
  const tipT = setInterval(() => { ti = (ti + 1) % tips.length; const e = document.getElementById('ldtip'); if (e) e.textContent = tips[ti]; }, 2600);
  let shown = 0, target = 0.05;
  const bar = () => {
    shown += (target - shown) * 0.15;
    const b = document.getElementById('ldb'), t = document.getElementById('ldt');
    if (!b) return;
    b.style.width = (shown * 100).toFixed(1) + '%';
    if (target < 1) t.textContent = `${target < 0.9 ? 'Memuat model pemain 3D' : 'Menyiapkan stadion & animasi'}… ${Math.round(shown * 100)}%`;
    if (target < 1 || shown < 0.995) requestAnimationFrame(bar);
  };
  requestAnimationFrame(bar);
  // ketukan diterima kapan saja (juga sebelum selesai memuat) — langsung masuk begitu siap
  let ready = false, tapped = false, gone = false;
  const go = () => {
    if (gone) return; gone = true;
    document.removeEventListener('pointerdown', onTap, true); document.removeEventListener('touchstart', onTap, true); document.removeEventListener('keydown', onTap, true);
    clearInterval(tipT);
    home();
  };
  const onTap = () => {
    AU.unlock(); AU.preloadVoices();
    tapped = true;
    const t = document.getElementById('ldt');
    if (ready) go(); else if (t) t.textContent = 'Sebentar, menyiapkan game…';
  };
  document.addEventListener('pointerdown', onTap, true); document.addEventListener('touchstart', onTap, { capture: true, passive: true }); document.addEventListener('keydown', onTap, true);
  const done = () => {
    target = 1;
    setTimeout(() => {
      ready = true;
      const t = document.getElementById('ldt');
      if (tapped) return go();
      if (t) { t.textContent = 'KETUK DI MANA SAJA UNTUK MULAI'; t.classList.add('tap'); }
    }, 350);
  };
  loadPlayerAsset((f) => { target = Math.max(target, 0.05 + f * 0.85); })
    .then(() => { target = 0.94; return new Promise((r) => setTimeout(r, 250)); })
    .then(done, done);
}
function boot() {
  const st = SV.loadStore();
  buildDB(st.edits);
  loadingScreen();
  // tombol kembali Android
  window.gblBack = () => { const b = app.querySelector('[data-act=back]'); if (b && handlers.back) { handlers.back(); return true; } return false; };
}
boot();
