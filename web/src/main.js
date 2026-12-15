// GBL27 — menu, mode permainan, simpan data
import * as THREE from 'three';
import { buildDB, DB, getTeam, squadOf, pickLineup, FORMATIONS, COUNTRIES, LEAGUES, CUPS, NATIONS, cupTeams, makeAttrs, nationalTeam, isLight, getPlayer, awayKit } from './db.js';
import { NAME_POOLS, SKIN_TONES, HAIR_COLORS } from './names.js';
import * as SV from './save.js';
import * as C from './comp.js';
import { Match } from './match/engine.js';
import { Human, mat } from './match/human.js';
import { I } from './icons.js';
import { Player3D, loadPlayerAsset, playerAssetReady } from './match/player3d.js';

const app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtM = (v) => (v >= 1 ? `€${v.toFixed(1)}jt` : `€${Math.round(v * 1000)}rb`);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ===== Pengaturan default =====
const DEF = { quality: 2, duration: 6, difficulty: 3, passAssist: 2, autoPress: true, autoSwitch: true, camera: 1 };
const S = () => ({ ...DEF, ...SV.settings() });

// ===== View helper =====
let handlers = {};
let cleanup = null;
function view(html, h = {}) {
  if (cleanup) { try { cleanup(); } catch (e) { /* */ } cleanup = null; }
  app.innerHTML = `<div class="screen">${html}</div><div class="credit">GBL27 · Credit by OSCAR</div>`;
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
const header = (title, back) => `<div class="hdr">${back ? `<button class="back" data-act="back">${I('back')} Kembali</button>` : ''}<h1>${esc(title)}</h1></div>`;
const chip = (t) => `<span class="chip" style="background:${t.c1};border-color:${t.c2}"></span>`;
const teamName = (id) => { const t = getTeam(id); return t ? t.name : '?'; };

// ===================== SPLASH & HOME =====================
function splash() {
  view(`<div class="splash"><div class="logo">GBL<span>27</span></div><div class="sub">Sepak Bola 3D · Edisi Musim 2026/27</div>
    <button class="big" data-act="go">KETUK UNTUK MULAI</button><div class="by">Credit by <b>OSCAR</b></div></div>`, { go: home });
}

function home() {
  const tiles = [
    ['kick', 'ball', 'Kick Off', 'Pertandingan cepat semua tim'],
    ['bal', 'star', 'Become a Legend', 'Buat pemain & jadi legenda'],
    ['ml', 'trophy', 'Master League', 'Kelola klub, transfer, juara'],
    ['league', 'list', 'Liga', 'Mainkan satu musim liga'],
    ['cups', 'globe', 'Piala Kontinental', 'UCL · UEL · ACLE · ACL2 · ACGL · Gulf'],
    ['nations', 'flag', 'Negara', 'Tim nasional, Piala Dunia, Piala Asia'],
    ['edit', 'edit', 'Edit Data', 'Ubah nama & transfer pemain'],
    ['data', 'save', 'Data & Backup', 'Simpan, backup, pulihkan'],
    ['settings', 'gear', 'Pengaturan', 'Grafis, durasi, kontrol'],
    ['credits', 'info', 'Kredit', 'Tentang GBL27'],
  ];
  view(`<div class="lobby"><div class="lobbytop"><div class="logo sm">GBL<span>27</span></div><div class="by">Credit by <b>OSCAR</b></div></div>
    <div class="tiles">${tiles.map(([a, i, t, d]) => `<div class="tile t-${a}" data-act="${a}"><div class="ti">${I(i)}</div><div class="tt">${t}</div><div class="td">${d}</div></div>`).join('')}</div></div>`, {
    kick: kickoffSetup,
    bal: () => modeMenu('bal'), ml: () => modeMenu('ml'), league: () => modeMenu('league'),
    cups: cupsMenu, nations: nationsMenu, edit: editMenu, data: dataMenu, settings: settingsMenu, credits,
  });
}

function credits() {
  view(`${header('Kredit', true)}<div class="panel"><div class="logo">GBL<span>27</span></div>
    <p><b>Credit by OSCAR</b></p>
    <p>Game sepak bola 3D ringan untuk Android. Semua nama tim & pemain adalah <b>plesetan/fiktif</b> (tidak berlisensi), seperti gaya game bola lama. Gunakan menu <b>Edit Data</b> untuk mengganti nama dan memindahkan pemain sesuai transfer terbaru.</p>
    <p>Mesin: Three.js (MIT). Model pemain 3D: mesh manusia ber-kerangka dari MakeHuman (CC0), animasi dari motion capture CMU Graphics Lab (mocap.cs.cmu.edu). Stadion, penonton, dan bola dibuat prosedural.</p></div>`, { back: home });
}

// ===================== PENGATURAN =====================
function settingsMenu() {
  const s = S();
  const opt = (k, vals, labels) => `<div class="row"><span>${labels[0]}</span><div class="seg">${vals.map((v, i) => `<button class="${s[k] === v ? 'on' : ''}" data-act="set" data-arg="${k}|${JSON.stringify(v)}">${labels[i + 1]}</button>`).join('')}</div></div>`;
  view(`${header('Pengaturan', true)}<div class="panel">
    ${opt('quality', [0, 1, 2], ['Grafis', 'Rendah', 'Sedang (720p)', 'Tinggi HD (1080p)'])}
    ${opt('duration', [3, 6, 10, 15], ['Durasi laga', '3 mnt', '6 mnt', '10 mnt', '15 mnt'])}
    ${opt('difficulty', [1, 2, 3, 4, 5], ['Kesulitan', 'Pemula', 'Amatir', 'Pro', 'Top', 'Legenda'])}
    ${opt('passAssist', [0, 1, 2], ['Bantuan oper', 'Manual', 'Sedang', 'Penuh (auto-aim)'])}
    ${opt('autoPress', [true, false], ['Auto pressing', 'ON', 'OFF'])}
    ${opt('autoSwitch', [true, false], ['Ganti pemain otomatis', 'ON', 'OFF'])}
    ${opt('camera', [0, 1, 2], ['Kamera', 'Dekat', 'Normal', 'Lebar'])}
    <p class="hint">Kontrol: joystick kiri untuk gerak. Tombol kanan: OPER, TEROBOSAN, LAMBUNG, TENDANG (tahan = power), LARI. Saat bertahan: GANTI, TEKAN, JAGA, SLIDING, PRES 2. Tombol AUTO PRES di atas layar.</p></div>`, {
    back: home,
    set: (arg) => { const [k, v] = arg.split('|'); SV.setSetting(k, JSON.parse(v)); settingsMenu(); },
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
      <p class="hint">${cfg.balPlayerId ? 'Kamu mengendalikan pemainmu (ditandai bintang).' : 'Ketuk pemain inti lalu pemain cadangan untuk menukar.'}</p>
      <div class="cols"><div><h3>Starting XI</h3>${L.xi.map((p, i) => row(p, i, false)).join('')}</div>
      <div><h3>Cadangan</h3>${L.bench.map((p, i) => row(p, i, true)).join('')}</div></div>
      <button class="big" data-act="start">MULAI PERTANDINGAN ▶</button>`, {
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
      start: () => {
        if (cfg.onFormation) cfg.onFormation(forms[u]);
        playMatch({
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
  app.innerHTML = ''; app.classList.add('hidden');
  const holder = document.getElementById('game');
  holder.classList.remove('hidden');
  if (!playerAssetReady() && !mcfg._waited) {
    holder.innerHTML = '<div class="loading3d"><div class="spin"></div><div>Memuat model pemain 3D HD...</div></div>';
    const go = () => { holder.innerHTML = ''; playMatch({ ...mcfg, _waited: true }); };
    loadPlayerAsset().then(go, go);
    return;
  }
  try { new Match(holder, { ...mcfg, onEnd: (r) => { holder.classList.add('hidden'); holder.innerHTML = ''; mcfg.onEnd(r); } }); }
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
  if (s.mode === 'bal') return seasonHub(s);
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
      preMatch({ home: fx[0], away: fx[1], userSide, ctx: d.ctx, balPlayerId: isBal ? d.playerId : null, formation: d.formation, title: `${L.name} — Pekan ${d.week + 1}`,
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
    buy: (pid) => {
      const p = getPlayer(pid, d.ctx), pr = price(p);
      if (squadOf(d.teamId, d.ctx).length >= 32) return toast('Skuad penuh (maks 32)');
      if (pr > d.budget) return toast('Dana tidak cukup');
      if (!confirm(`Beli ${p.name} (${Math.round(p.ovr)}) seharga ${fmtM(pr)}?`)) return;
      if (Math.random() < 0.15 + Math.max(0, p.ovr - getTeam(d.teamId).rating - 5) * 0.06) return toast(`${p.name} menolak bergabung`);
      d.ctx.transfers[pid] = d.teamId; d.budget = Math.round((d.budget - pr) * 10) / 10;
      d.ctx.rev++; C.clearStrCache(); SV.writeSave(save);
      toast(`${p.name} resmi bergabung!`); marketView(save, filter);
    },
  });
}

// ===================== BECOME A LEGEND =====================
let preview = null;
function startPreview(el, look, height, kit) {
  stopPreview();
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const w = el.clientWidth || 260, h = el.clientHeight || 320;
  r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.setSize(w, h); r.outputColorSpace = THREE.SRGBColorSpace;
  el.appendChild(r.domElement);
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xffffff, 0x445544, 1.3));
  const dl = new THREE.DirectionalLight(0xffffff, 2); dl.position.set(2, 3, 4); sc.add(dl);
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 50);
  mat.hq = true;
  const pp = { name: 'P. Legend', num: 10, pos: 'ST', height, look, pool: look.pool, id: 'preview' };
  const pk = { ...kit, numColor: '#ffffff', shorts: '#ffffff', socks: kit.c1 };
  let hm = playerAssetReady() ? new Player3D(pp, pk) : new Human(pp, pk);
  sc.add(hm.root);
  if (!playerAssetReady()) loadPlayerAsset().then(() => { if (!run) return; sc.remove(hm.root); hm = new Player3D(pp, pk); sc.add(hm.root); }, () => {});
  let t = 0, run = true, last = performance.now();
  const zero = new THREE.Vector3();
  const loop = (now) => {
    if (!run) return; requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    hm.update(dt, zero, Math.sin(t * 0.5) * 0.6, null);
    const top = 1.7 * (height / 180);
    cam.position.set(0, top - 0.06, 1.45); cam.lookAt(0, top - 0.17, 0);
    if (preview.full) { cam.position.set(0, 1.0, 4.6); cam.lookAt(0, 0.95, 0); }
    r.render(sc, cam);
  };
  preview = { stop: () => { run = false; r.dispose(); r.domElement.remove(); }, full: false };
  requestAnimationFrame(loop);
}
function stopPreview() { if (preview) { preview.stop(); preview = null; } }

function balNew() {
  const st = { name: 'Oscar Pratama', pool: 'IDN', pos: 'ST', height: 178, foot: 'R', look: { skin: 3, hair: 1, hairColor: 0, beard: 0, face: 0 }, full: false };
  const draw = () => {
    const sel = (k, vals, labels) => `<div class="seg wrap">${vals.map((v, i) => `<button class="${st.look[k] === v ? 'on' : ''}" data-act="look" data-arg="${k}|${v}">${labels ? labels[i] : v + 1}</button>`).join('')}</div>`;
    view(`${header('Buat Pemain', true)}<div class="creator"><div class="pv" id="pv"></div><div class="form">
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
      <button class="mini" data-act="view">${st.full ? 'Lihat Wajah' : 'Lihat Badan'}</button>
      <button class="big" data-act="next">PILIH KLUB AWAL ▶</button></div></div>`, {
      back: () => { stopPreview(); modeMenu('bal'); },
      look: (arg) => { read(); const [k, v] = arg.split('|'); st.look[k] = +v; draw(); },
      foot: (f) => { read(); st.foot = f; draw(); },
      view: () => { read(); st.full = !st.full; draw(); },
      next: () => { read(); stopPreview(); pickClub(); },
    });
    const pv = document.getElementById('pv');
    startPreview(pv, { ...st.look, pool: st.pool }, st.height, { c1: '#c8102e', c2: '#ffffff', pat: 'p' });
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
  const pickClub = () => {
    teamPicker('Pilih Klub Awal', (id) => {
      if (id.startsWith('NAT_')) return toast('Pilih klub');
      const t = getTeam(id);
      const ovr = 62;
      const r = Math.random;
      const P = { id: 'BAL_' + Date.now().toString(36), name: shortName(st.name), full: st.name, pool: st.pool, pos: st.pos, age: 18, ovr, potential: 94, height: st.height, foot: st.foot, num: 0, attrs: makeAttrs(r, st.pos, ovr), look: { ...st.look }, team: id, custom: true };
      const ctx = newCtx(); ctx.custom.push(P);
      const data = { teamId: id, leagueId: t.league, season: 1, ctx, leagueMap: {}, playerId: P.id, career: { goals: 0, assists: 0, apps: 0, ratingSum: 0 }, history: [], formation: '4-3-3' };
      C.newSeason(data);
      const s = SV.createSave('bal', `Legenda ${st.name}`, data);
      toast('Karier dimulai! Data tersimpan otomatis');
      seasonHub(s);
    }, () => balNew(), { nations: false });
  };
  draw();
}
function shortName(n) { const p = n.trim().split(/\s+/); return p.length > 1 ? `${p[0][0]}. ${p.slice(1).join(' ')}` : n; }

function trainView(save) {
  const d = save.data;
  const P = d.ctx.custom.find((p) => p.id === d.playerId);
  d.trainWeek = d.trainWeek ?? -1;
  const can = d.trainWeek !== d.week;
  const names = { spd: 'Kecepatan', sht: 'Tembakan', pas: 'Umpan', dri: 'Dribel', def: 'Bertahan', phy: 'Fisik', gk: 'Kiper' };
  view(`${header('Latihan', true)}<div class="panel"><p>${can ? 'Pilih satu atribut untuk dilatih minggu ini (+1).' : 'Sudah latihan minggu ini. Mainkan laga berikutnya.'}</p>
    ${Object.keys(P.attrs).filter((k) => k !== 'gk' || P.pos === 'GK').map((k) => `<div class="row"><span>${names[k]}</span><div class="bar"><i style="width:${P.attrs[k]}%"></i></div><b>${P.attrs[k]}</b>${can ? `<button class="mini" data-act="t" data-arg="${k}">Latih</button>` : ''}</div>`).join('')}</div>`, {
    back: () => seasonHub(save),
    t: (k) => { P.attrs[k] = Math.min(99, P.attrs[k] + 1); P.ovr = Math.min(P.potential, P.ovr + 0.15); d.trainWeek = d.week; SV.writeSave(save); toast('Latihan selesai'); trainView(save); },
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
    <p class="hint">Transfer pemain ke klub lain (untuk menyesuaikan bursa transfer terbaru):</p><button class="big alt" data-act="move">Pindahkan ke Klub Lain</button></div>`, {
    back: () => editTeam(teamId),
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
function boot() {
  const st = SV.loadStore();
  buildDB(st.edits);
  splash();
  setTimeout(() => loadPlayerAsset().catch(() => {}), 400);
  // tombol kembali Android
  window.gblBack = () => { const b = app.querySelector('[data-act=back]'); if (b && handlers.back) { handlers.back(); return true; } return false; };
}
boot();
