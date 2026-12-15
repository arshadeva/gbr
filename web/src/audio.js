// GBL27 — musik lobi & suara komentator. by OSCAR
const VOICE = {
  opening: 'voice/opening_game.mp3', goal: 'voice/gol.mp3', yellow: 'voice/kartu_kuning.mp3', red: 'voice/kartu_merah.mp3',
  offside: 'voice/offside.mp3', penalty: 'voice/penalti.mp3', miss: 'voice/peluang_gagal.mp3', badpass: 'voice/salah_umpan.mp3',
  save: 'voice/save_crusial.mp3', out: 'voice/bola_keluar_lapangan.mp3',
};
// prioritas: yang lebih penting boleh memotong yang sedang bicara
const PRIO = { goal: 5, red: 5, penalty: 5, opening: 4, yellow: 4, save: 3, offside: 3, miss: 2, badpass: 1, out: 1 };
// jeda minimal antar komentar sejenis (detik) agar tidak cerewet
const GAP = { out: 25, badpass: 20, miss: 10, save: 8, offside: 6 };

let music = null, musicWanted = false;
const pool = {};
let speaking = null, speakPrio = 0, speakEnd = 0, pending = null;
const lastSaid = {};

function vol(k, d) { try { const v = JSON.parse(localStorage.getItem('gbl27_vol_' + k)); return v == null ? d : v; } catch (e) { return d; } }
export function setVolume(k, v) { localStorage.setItem('gbl27_vol_' + k, JSON.stringify(v)); if (k === 'music' && music) music.volume = v; }
export function getVolume(k) { return vol(k, k === 'music' ? 0.55 : 1); }

export function playMusic() {
  musicWanted = true;
  if (!music) { music = new Audio('lobby.mp3'); music.loop = true; music.preload = 'auto'; }
  music.volume = getVolume('music');
  if (music.paused) { const p = music.play(); if (p && p.catch) p.catch(() => {}); }
}
export function stopMusic(fade = true) {
  musicWanted = false;
  if (!music || music.paused) return;
  if (!fade) { music.pause(); return; }
  const m = music, v0 = m.volume; let k = 0;
  const iv = setInterval(() => { k++; m.volume = Math.max(0, v0 * (1 - k / 10)); if (k >= 10) { clearInterval(iv); if (!musicWanted) m.pause(); m.volume = getVolume('music'); } }, 50);
}
// dipanggil saat interaksi pertama user (kebijakan autoplay)
export function unlock() {
  if (musicWanted && music && music.paused) playMusic();
  for (const k in VOICE) preload(k);
  if (pending) { const k = pending; pending = null; speaking = null; say(k, true); }
}

function preload(k) {
  if (pool[k]) return pool[k];
  const a = new Audio(VOICE[k]); a.preload = 'auto'; pool[k] = a; return a;
}
export function preloadVoices() { for (const k in VOICE) preload(k); }

// komentator: say('goal') dst. Mengembalikan true bila diputar.
export function say(k, force) {
  if (!VOICE[k]) return false;
  const now = performance.now() / 1000;
  const v = getVolume('voice');
  if (v <= 0) return false;
  if (!force && GAP[k] && lastSaid[k] && now - lastSaid[k] < GAP[k]) return false;
  const pr = PRIO[k] || 1;
  if (speaking && now < speakEnd && pr <= speakPrio) return false;
  if (speaking) { try { speaking.pause(); } catch (e) { /* */ } }
  const a = preload(k);
  try { a.currentTime = 0; } catch (e) { /* */ }
  a.volume = v;
  const p = a.play(); if (p && p.catch) p.catch(() => { if (k === 'opening') pending = k; });
  speaking = a; speakPrio = pr; speakEnd = now + (a.duration && isFinite(a.duration) ? a.duration : 2.5);
  lastSaid[k] = now;
  return true;
}
export function hush() { if (speaking) { try { speaking.pause(); } catch (e) { /* */ } speaking = null; } }
