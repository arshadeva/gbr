// Logika kompetisi: jadwal liga, klasemen, simulasi, turnamen piala
import { DB, teamStrength, getTeam, squadOf, LEAGUES } from './db.js';

export function roundRobin(ids, double = true) {
  const t = [...ids];
  if (t.length % 2) t.push(null);
  const n = t.length, rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const md = [];
    for (let i = 0; i < n / 2; i++) {
      const a = t[i], b = t[n - 1 - i];
      if (a && b) md.push(r % 2 ? [b, a] : [a, b]);
    }
    rounds.push(md);
    t.splice(1, 0, t.pop());
  }
  if (double) return rounds.concat(rounds.map((md) => md.map(([a, b]) => [b, a])));
  return rounds;
}

function poisson(l) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }

const strCache = new Map();
export function strength(id, ctx) {
  const key = id + (ctx && ctx.rev ? ctx.rev : '');
  if (!strCache.has(key)) strCache.set(key, teamStrength(id, ctx));
  return strCache.get(key);
}
export function clearStrCache() { strCache.clear(); }

export function simMatch(a, b, ctx, neutral) {
  const sa = strength(a, ctx), sb = strength(b, ctx);
  const adv = neutral ? 0 : 0.18;
  const la = Math.max(0.15, 1.3 * Math.exp((sa - sb) / 11) + adv), lb = Math.max(0.15, 1.15 * Math.exp((sb - sa) / 11));
  return [poisson(la), poisson(lb)];
}

export function newTable(ids) { return ids.map((id) => ({ id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 })); }
export function applyResult(table, a, b, ga, gb) {
  const A = table.find((r) => r.id === a), B = table.find((r) => r.id === b);
  if (!A || !B) return;
  A.p++; B.p++; A.gf += ga; A.ga += gb; B.gf += gb; B.ga += ga;
  if (ga > gb) { A.w++; B.l++; A.pts += 3; } else if (ga < gb) { B.w++; A.l++; B.pts += 3; } else { A.d++; B.d++; A.pts++; B.pts++; }
}
export function sortTable(t) { return [...t].sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf); }

// ===== Musim liga (dipakai Master League, Become a Legend, mode Liga) =====
export function leagueTeams(leagueId, leagueMap) {
  const base = DB.leagues[leagueId].teamIds;
  if (!leagueMap) return [...base];
  const all = Object.keys(DB.teams).filter((id) => (leagueMap[id] || DB.teams[id].league) === leagueId);
  return all;
}

export function newSeason(save) {
  const ids = leagueTeams(save.leagueId, save.leagueMap);
  save.fixtures = roundRobin(ids, true);
  save.week = 0;
  save.table = newTable(ids);
  save.results = [];
  save.scorers = {};
}

// mainkan semua pertandingan lain di pekan ini (kecuali pertandingan user)
export function simWeek(save, userTeam, userResult) {
  const md = save.fixtures[save.week];
  if (!md) return;
  const res = [];
  for (const [a, b] of md) {
    let g;
    if ((a === userTeam || b === userTeam) && userResult) g = a === userTeam ? userResult : [userResult[1], userResult[0]];
    else g = simMatch(a, b, save.ctx);
    applyResult(save.table, a, b, g[0], g[1]);
    res.push([a, b, g[0], g[1]]);
    if (!((a === userTeam || b === userTeam) && userResult)) simScorers(save, a, g[0]), simScorers(save, b, g[1]);
  }
  save.results.push(res);
  save.week++;
}

function simScorers(save, teamId, goals) {
  if (!goals) return;
  const sq = squadOf(teamId, save.ctx).filter((p) => p.pos !== 'GK');
  for (let i = 0; i < goals; i++) {
    const w = sq.map((p) => (p.pos === 'ST' ? 5 : ['LW', 'RW', 'AM'].includes(p.pos) ? 3 : p.pos === 'CM' ? 1.5 : 0.5) * (p.ovr / 70));
    let r = Math.random() * w.reduce((a, b) => a + b, 0), k = 0;
    while (r > w[k] && k < w.length - 1) { r -= w[k]; k++; }
    const p = sq[k];
    if (p) save.scorers[p.id] = (save.scorers[p.id] || 0) + 1;
  }
}

export function userFixture(save, teamId) {
  const md = save.fixtures[save.week];
  if (!md) return null;
  return md.find(([a, b]) => a === teamId || b === teamId) || null;
}

// promosi/degradasi di akhir musim (3 naik, 3 turun) dalam negara yang sama
export function promoteRelegate(save) {
  const cur = DB.leagues[save.leagueId];
  const country = cur.country;
  const leagues = LEAGUES.filter((l) => l.country === country).sort((a, b) => a.tier - b.tier);
  save.leagueMap = save.leagueMap || {};
  const notes = [];
  // hanya liga user yang punya klasemen nyata; liga lain disimulasi cepat
  const tables = {};
  for (const L of leagues) {
    if (L.id === save.leagueId) { tables[L.id] = sortTable(save.table); continue; }
    const ids = leagueTeams(L.id, save.leagueMap);
    const t = newTable(ids);
    for (const md of roundRobin(ids, true)) for (const [a, b] of md) { const g = simMatch(a, b, save.ctx); applyResult(t, a, b, g[0], g[1]); }
    tables[L.id] = sortTable(t);
  }
  for (let i = 0; i < leagues.length - 1; i++) {
    const up = leagues[i], down = leagues[i + 1];
    const rel = tables[up.id].slice(-3).map((r) => r.id), pro = tables[down.id].slice(0, 3).map((r) => r.id);
    for (const id of rel) save.leagueMap[id] = down.id;
    for (const id of pro) save.leagueMap[id] = up.id;
    notes.push(`Naik ke ${up.name}: ${pro.map((id) => getTeam(id).name).join(', ')}`);
    notes.push(`Turun ke ${down.name}: ${rel.map((id) => getTeam(id).name).join(', ')}`);
  }
  return { notes, champion: tables[save.leagueId][0].id };
}

// ===== Turnamen (piala kontinental & negara) =====
export function newCup(teamIds) {
  // jadikan kelipatan 4 dan pangkat 2 (8/16/32)
  const n = teamIds.length >= 32 ? 32 : teamIds.length >= 16 ? 16 : 8;
  const ids = teamIds.slice(0, n);
  // pot: acak berdasarkan kekuatan
  const sorted = [...ids].sort((a, b) => strength(b) - strength(a));
  const g = n / 4, groups = Array.from({ length: g }, () => []);
  for (let pot = 0; pot < 4; pot++) {
    const slice = sorted.slice(pot * g, pot * g + g).sort(() => Math.random() - 0.5);
    slice.forEach((id, i) => groups[i].push(id));
  }
  return {
    stage: 'group', matchday: 0,
    groups: groups.map((ids) => ({ ids, table: newTable(ids), fixtures: roundRobin(ids, false) })),
    ko: [], round: 0, winner: null, results: [],
  };
}

export const KO_NAMES = { 16: 'Babak 16 Besar', 8: 'Perempat Final', 4: 'Semi Final', 2: 'Final' };

export function cupUserMatch(cup, teamId) {
  if (cup.stage === 'group') {
    for (const g of cup.groups) if (g.ids.includes(teamId)) { const md = g.fixtures[cup.matchday]; return md && md.find(([a, b]) => a === teamId || b === teamId); }
    return null;
  }
  if (cup.stage === 'ko') return cup.ko.find(([a, b]) => a === teamId || b === teamId) || null;
  return null;
}

function penalties() { let a = 0, b = 0; for (let i = 0; i < 5; i++) { a += Math.random() < 0.76; b += Math.random() < 0.76; } while (a === b) { a += Math.random() < 0.75; b += Math.random() < 0.75; } return [a, b]; }

// lanjutkan satu langkah turnamen; userRes = [ga, gb] skor pertandingan user (dari sisi tuan rumah fixture)
export function cupStep(cup, teamId, userRes, ctx) {
  const lines = [];
  if (cup.stage === 'group') {
    for (const g of cup.groups) {
      const md = g.fixtures[cup.matchday] || [];
      for (const [a, b] of md) {
        const isU = (a === teamId || b === teamId) && userRes;
        const r = isU ? userRes : simMatch(a, b, ctx, true);
        applyResult(g.table, a, b, r[0], r[1]);
        lines.push([a, b, r[0], r[1]]);
      }
    }
    cup.matchday++;
    if (cup.matchday >= cup.groups[0].fixtures.length) {
      // dua teratas lolos; susun bagan silang
      const firsts = cup.groups.map((g) => sortTable(g.table)[0].id), seconds = cup.groups.map((g) => sortTable(g.table)[1].id);
      const ko = [];
      for (let i = 0; i < firsts.length; i++) ko.push([firsts[i], seconds[(i + 1) % seconds.length]]);
      cup.ko = ko; cup.stage = 'ko';
    }
  } else if (cup.stage === 'ko') {
    const winners = [];
    for (const [a, b] of cup.ko) {
      const isU = (a === teamId || b === teamId) && userRes;
      let r = isU ? userRes.slice(0, 2) : simMatch(a, b, ctx, true);
      let pens = isU ? userRes.pens : null;
      if (r[0] === r[1] && !pens) pens = penalties();
      const w = r[0] > r[1] ? a : r[1] > r[0] ? b : pens[0] > pens[1] ? a : b;
      winners.push(w);
      lines.push([a, b, r[0], r[1], pens]);
    }
    if (winners.length === 1) { cup.winner = winners[0]; cup.stage = 'done'; }
    else { cup.ko = []; for (let i = 0; i < winners.length; i += 2) cup.ko.push([winners[i], winners[i + 1]]); }
    cup.round++;
  }
  cup.results.push(lines);
  return lines;
}

export function isEliminated(cup, teamId) {
  if (cup.stage === 'done') return cup.winner !== teamId;
  if (cup.stage === 'ko') return !cup.ko.some(([a, b]) => a === teamId || b === teamId);
  return false;
}
export { penalties };
