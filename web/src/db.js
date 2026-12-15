import { LEAGUES, COUNTRIES, NATIONS, CUPS } from './leagues.js';
import { NAME_POOLS, SKIN_BY_POOL } from './names.js';

export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rng(seed) {
  let a = typeof seed === 'string' ? hashStr(seed) : seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, a) => a[Math.floor(r() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const POS_LIST = ['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'];
const SQUAD_POS = ['GK', 'GK', 'GK', 'CB', 'CB', 'CB', 'CB', 'LB', 'LB', 'RB', 'RB', 'DM', 'DM', 'CM', 'CM', 'CM', 'AM', 'LW', 'LW', 'RW', 'RW', 'ST', 'ST', 'ST'];

function isLight(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 165;
}
export { isLight };

export function makeAttrs(r, pos, ovr) {
  const v = (base) => clamp(Math.round(base + (r() - 0.5) * 14), 30, 99);
  const o = ovr;
  const A = {
    GK: { spd: o - 22, sht: o - 40, pas: o - 18, dri: o - 30, def: o - 25, phy: o - 5, gk: o + 2 },
    CB: { spd: o - 8, sht: o - 25, pas: o - 8, dri: o - 14, def: o + 3, phy: o + 2, gk: 20 },
    LB: { spd: o + 2, sht: o - 18, pas: o - 3, dri: o - 4, def: o - 1, phy: o - 4, gk: 20 },
    RB: { spd: o + 2, sht: o - 18, pas: o - 3, dri: o - 4, def: o - 1, phy: o - 4, gk: 20 },
    DM: { spd: o - 6, sht: o - 10, pas: o + 1, dri: o - 5, def: o + 1, phy: o + 1, gk: 20 },
    CM: { spd: o - 4, sht: o - 5, pas: o + 3, dri: o, def: o - 8, phy: o - 4, gk: 20 },
    AM: { spd: o - 1, sht: o, pas: o + 3, dri: o + 3, def: o - 22, phy: o - 10, gk: 20 },
    LW: { spd: o + 5, sht: o - 3, pas: o - 2, dri: o + 4, def: o - 25, phy: o - 10, gk: 20 },
    RW: { spd: o + 5, sht: o - 3, pas: o - 2, dri: o + 4, def: o - 25, phy: o - 10, gk: 20 },
    ST: { spd: o + 2, sht: o + 4, pas: o - 8, dri: o, def: o - 30, phy: o, gk: 20 },
  }[pos];
  const out = {};
  for (const k in A) out[k] = k === 'gk' && pos !== 'GK' ? clamp(Math.round(15 + r() * 15), 10, 40) : v(A[k]);
  return out;
}

export function makeLook(r, pool) {
  const skins = SKIN_BY_POOL[pool] || [1, 2, 3];
  const skin = pick(r, skins);
  const darkHair = skin >= 3 || ['JPN', 'KOR', 'CHN', 'IDN', 'KSA', 'ARB', 'IRN', 'VIE', 'THA', 'MAS', 'IND', 'UZB'].includes(pool);
  return {
    skin,
    hair: Math.floor(r() * 9), // 0..8 gaya rambut
    hairColor: darkHair ? (r() < 0.85 ? 0 : 1) : Math.floor(r() * 7),
    beard: r() < 0.3 ? 1 + Math.floor(r() * 2) : 0,
    face: Math.floor(r() * 4),
  };
}

function makePlayer(team, idx, pos, r, country) {
  const c = COUNTRIES.find((x) => x.code === country);
  const foreignShare = team.tier === 1 ? (c.region === 'EU' ? 0.45 : 0.3) : 0.12;
  const pool = r() < foreignShare ? pick(r, c.foreign) : c.pool;
  const names = NAME_POOLS[pool] || NAME_POOLS.EUR;
  const f = pick(r, names.f), l = pick(r, names.l);
  // bintang tim: indeks awal lebih tinggi
  const starBoost = idx % 7 === 0 ? 4 : 0;
  const isSub = idx >= 11;
  let ovr = Math.round(team.rating + (r() - 0.55) * 10 + starBoost - (pos === 'GK' && idx % 3 ? 6 : 0));
  ovr = clamp(ovr, 42, 93);
  const age = clamp(Math.round(17 + r() * 17), 17, 37);
  const height = pos === 'GK' || pos === 'CB' ? 183 + Math.round(r() * 14) : 168 + Math.round(r() * 20);
  return {
    id: `${team.id}_${idx}`,
    name: `${f[0]}. ${l}`,
    full: `${f} ${l}`,
    pool, pos, age, ovr, height,
    foot: r() < 0.25 ? 'L' : 'R',
    num: 0,
    attrs: makeAttrs(r, pos, ovr),
    look: makeLook(r, pool),
    isSub,
  };
}

// ====== Build DB ======
export const DB = { teams: {}, players: {}, leagues: {}, edits: { teamNames: {}, playerNames: {}, transfers: {} } };

export function buildDB(edits) {
  DB.teams = {}; DB.players = {}; DB.leagues = {};
  if (edits) DB.edits = edits;
  for (const L of LEAGUES) {
    DB.leagues[L.id] = { ...L, teamIds: [] };
    L.teams.forEach((line, i) => {
      const [name, short, c1, c2, pat, rating] = line.split('|');
      const id = `${L.id}_${i}`;
      const t = { id, name, short, c1, c2, pat, rating: +rating, league: L.id, country: L.country, tier: L.tier, base: [] };
      t.away = awayKit(t);
      DB.teams[id] = t;
      DB.leagues[L.id].teamIds.push(id);
      const r = rng(id + name);
      SQUAD_POS.forEach((pos, k) => {
        const p = makePlayer(t, k, pos, r, L.country);
        p.team = id;
        DB.players[p.id] = p;
      });
    });
  }
  applyEdits();
  teamIndex = null;
}

export function awayKit(t) {
  if (isLight(t.c1)) return { c1: isLight(t.c2) ? '#1a1a2e' : t.c2, c2: '#ffffff', pat: 'p' };
  return { c1: '#f4f4f4', c2: t.c1, pat: t.pat === 's' ? 'c' : 'p' };
}

export function applyEdits() {
  const E = DB.edits;
  for (const id in E.teamNames) if (DB.teams[id]) DB.teams[id].name = E.teamNames[id];
  for (const id in E.playerNames) if (DB.players[id]) DB.players[id].name = E.playerNames[id];
  for (const id in E.transfers) if (DB.players[id] && DB.teams[E.transfers[id]]) DB.players[id].team = E.transfers[id];
  for (const id in E.looks || {}) if (DB.players[id]) DB.players[id].look = { ...DB.players[id].look, ...E.looks[id] };
  teamIndex = null;
}

// ctx: { transfers: {pid: teamId}, overrides: {pid: partialPlayer}, custom: [player] }
export function getPlayer(pid, ctx) {
  let p = DB.players[pid];
  if (ctx && ctx.custom) { const c = ctx.custom.find((x) => x.id === pid); if (c) p = c; }
  if (!p) return null;
  if (ctx && ctx.overrides && ctx.overrides[pid]) p = { ...p, ...ctx.overrides[pid] };
  return p;
}

let teamIndex = null;
function buildIndex() {
  teamIndex = {};
  for (const pid in DB.players) { const t = DB.players[pid].team; (teamIndex[t] || (teamIndex[t] = [])).push(pid); }
}
export function squadOf(teamId, ctx) {
  if (teamId.startsWith('NAT_')) return nationalSquad(teamId.slice(4));
  if (!teamIndex) buildIndex();
  const tr = (ctx && ctx.transfers) || {};
  const ids = new Set();
  for (const pid of teamIndex[teamId] || []) if (tr[pid] === undefined || tr[pid] === teamId) ids.add(pid);
  for (const pid in tr) if (tr[pid] === teamId) ids.add(pid);
  if (ctx && ctx.custom) for (const c of ctx.custom) if ((tr[c.id] !== undefined ? tr[c.id] : c.team) === teamId) ids.add(c.id);
  const out = [];
  for (const pid of ids) { const p = getPlayer(pid, ctx); if (p) out.push(p); }
  numberSquad(out);
  return out;
}

function numberSquad(list) {
  const used = new Set();
  const pref = { GK: [1, 12, 23], CB: [4, 5, 3, 15, 2], LB: [3, 13], RB: [2, 22], DM: [6, 16], CM: [8, 14, 18], AM: [10, 20], LW: [11, 7, 17], RW: [7, 19, 11], ST: [9, 21, 99] };
  for (const p of list) {
    if (p.num && !used.has(p.num)) { used.add(p.num); continue; }
    let n = (pref[p.pos] || []).find((x) => !used.has(x));
    if (!n) { n = 24; while (used.has(n)) n++; }
    p.num = n; used.add(n);
  }
}

// Pilih starting XI (formasi 4-3-3 / 4-4-2 / 4-2-3-1)
export const FORMATIONS = {
  '4-3-3': ['GK', 'LB', 'CB', 'CB', 'RB', 'CM', 'DM', 'CM', 'LW', 'ST', 'RW'],
  '4-4-2': ['GK', 'LB', 'CB', 'CB', 'RB', 'LW', 'CM', 'CM', 'RW', 'ST', 'ST'],
  '4-2-3-1': ['GK', 'LB', 'CB', 'CB', 'RB', 'DM', 'DM', 'LW', 'AM', 'RW', 'ST'],
  '3-5-2': ['GK', 'CB', 'CB', 'CB', 'LB', 'DM', 'CM', 'CM', 'RB', 'ST', 'ST'],
};
const ALT = { GK: ['GK'], CB: ['CB', 'DM', 'RB', 'LB'], LB: ['LB', 'RB', 'CB', 'LW'], RB: ['RB', 'LB', 'CB', 'RW'], DM: ['DM', 'CM', 'CB'], CM: ['CM', 'DM', 'AM'], AM: ['AM', 'CM', 'LW', 'RW'], LW: ['LW', 'RW', 'AM', 'ST'], RW: ['RW', 'LW', 'AM', 'ST'], ST: ['ST', 'AM', 'LW', 'RW'] };

export function pickLineup(squad, formation = '4-3-3', forced = []) {
  const slots = FORMATIONS[formation] || FORMATIONS['4-3-3'];
  const avail = [...squad].sort((a, b) => b.ovr - a.ovr);
  const xi = new Array(slots.length).fill(null);
  // pemain wajib (mis. pemain Become a Legend)
  for (const fid of forced) {
    const p = avail.find((x) => x.id === fid);
    if (!p) continue;
    let si = slots.findIndex((s, i) => !xi[i] && s === p.pos);
    if (si < 0) si = slots.findIndex((s, i) => !xi[i] && ALT[p.pos].includes(s));
    if (si < 0) si = slots.findIndex((s, i) => !xi[i] && s !== 'GK');
    xi[si] = p; avail.splice(avail.indexOf(p), 1);
  }
  for (let pass = 0; pass < 4; pass++) {
    slots.forEach((s, i) => {
      if (xi[i]) return;
      const want = ALT[s][pass];
      if (!want) return;
      const p = avail.find((x) => x.pos === want);
      if (p) { xi[i] = p; avail.splice(avail.indexOf(p), 1); }
    });
  }
  slots.forEach((s, i) => { if (!xi[i] && avail.length) xi[i] = avail.shift(); });
  return { xi, bench: avail.slice(0, 9), slots };
}

export function teamStrength(teamId, ctx) {
  const sq = squadOf(teamId, ctx);
  if (!sq.length) return 60;
  const { xi } = pickLineup(sq);
  return xi.filter(Boolean).reduce((a, p) => a + p.ovr, 0) / 11;
}

// ===== Tim nasional =====
const natCache = {};
export function nationalTeam(code) {
  const n = NATIONS.find((x) => x.code === code);
  return { id: 'NAT_' + code, name: n.name, short: code, c1: n.c1, c2: n.c2, pat: 'p', rating: n.rating, away: awayKit({ c1: n.c1, c2: n.c2, pat: 'p' }), country: code, nation: true };
}
export function nationalSquad(code) {
  if (natCache[code]) return natCache[code];
  const n = NATIONS.find((x) => x.code === code);
  // ambil pemain klub dengan kewarganegaraan sama
  const pool = Object.values(DB.players).filter((p) => p.pool === n.pool).sort((a, b) => b.ovr - a.ovr);
  const out = [];
  const need = { GK: 3, CB: 4, LB: 2, RB: 2, DM: 2, CM: 3, AM: 1, LW: 2, RW: 2, ST: 3 };
  for (const p of pool) { if (need[p.pos] > 0) { need[p.pos]--; out.push({ ...p, num: 0 }); } }
  const r = rng('nat' + code);
  let k = 0;
  for (const pos in need) while (need[pos]-- > 0) {
    const names = NAME_POOLS[n.pool] || NAME_POOLS.EUR;
    const ovr = clamp(Math.round(n.rating - 4 + (r() - 0.5) * 8), 45, 92);
    out.push({ id: `NAT_${code}_${k++}`, name: `${pick(r, names.f)[0]}. ${pick(r, names.l)}`, pool: n.pool, pos, age: 20 + Math.floor(r() * 12), ovr, height: 170 + Math.floor(r() * 20), foot: 'R', attrs: makeAttrs(r, pos, ovr), look: makeLook(r, n.pool), num: 0 });
  }
  // sesuaikan rating ke kekuatan negara
  const top = out.slice().sort((a, b) => b.ovr - a.ovr).slice(0, 11);
  const avg = top.reduce((a, p) => a + p.ovr, 0) / 11;
  const diff = n.rating - avg;
  if (diff > 0) for (const p of out) { p.ovr = clamp(Math.round(p.ovr + diff * 0.8), 40, 94); p.attrs = makeAttrs(rng(p.id), p.pos, p.ovr); }
  numberSquad(out);
  natCache[code] = out;
  return out;
}

export function getTeam(id) {
  if (id.startsWith('NAT_')) return nationalTeam(id.slice(4));
  return DB.teams[id];
}

export function leaguesOf(country) { return LEAGUES.filter((l) => l.country === country).map((l) => DB.leagues[l.id]); }
export function cupTeams(cupId) {
  const cup = CUPS.find((c) => c.id === cupId);
  const out = [];
  for (const [lid, n] of cup.from) {
    const ids = [...DB.leagues[lid].teamIds].sort((a, b) => DB.teams[b].rating - DB.teams[a].rating);
    for (const id of ids.slice(0, n)) if (!out.includes(id)) out.push(id);
  }
  return out.slice(0, 32);
}
export { LEAGUES, COUNTRIES, NATIONS, CUPS };
