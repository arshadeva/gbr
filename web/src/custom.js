// GBL27 — wajah / rambut / kulit buatan sendiri (upload gambar). by OSCAR
// Format (lihat template di folder tpl/):
//  - WAJAH : foto wajah lurus ke depan, persegi. Mata ±31.5% dari atas (kiri 31.5%, kanan 68%), mulut ±71.5% dari atas.
//  - RAMBUT: PNG transparan persegi. Kiri-atas = tampak ATAS, kanan-atas = tampak SAMPING (depan di kiri),
//            kiri-bawah = tampak DEPAN.
//  - KULIT : gambar 2:1. Kiri = badan, strip tengah (41.5%–59.5%) = lengan dari bahu (atas) ke pergelangan (bawah,
//            tempat tato), kanan = kepala.
import * as THREE from 'three';

export const TEMPLATES = {
  face: [['tpl:face1', 'tpl/face1.jpg', 'Wajah 1'], ['tpl:face2', 'tpl/face2.jpg', 'Wajah 2'], ['tpl:face3', 'tpl/face3.jpg', 'Wajah 3'], ['tpl:face4', 'tpl/face4.jpg', 'Wajah 4']],
  hair: [['tpl:hair1', 'tpl/hair1.webp', 'Rambut 1']],
  skin: [['tpl:skin1', 'tpl/skin1.jpg', 'Kulit Tato 1']],
};
const PREFIX = 'gbl27_img_';

export function srcOf(key) {
  if (!key) return null;
  for (const k in TEMPLATES) for (const [id, url] of TEMPLATES[k]) if (id === key) return url;
  if (key.startsWith('u:')) { try { return localStorage.getItem(PREFIX + key.slice(2)); } catch (e) { return null; } }
  return null;
}

export function listUploads(kind) {
  const out = [];
  try {
    const idx = JSON.parse(localStorage.getItem(PREFIX + 'index') || '[]');
    for (const e of idx) if (e.kind === kind && localStorage.getItem(PREFIX + e.id)) out.push(['u:' + e.id, localStorage.getItem(PREFIX + e.id), e.name]);
  } catch (e) { /* */ }
  return out;
}

export function deleteUpload(key) {
  if (!key.startsWith('u:')) return;
  const id = key.slice(2);
  try {
    localStorage.removeItem(PREFIX + id);
    const idx = JSON.parse(localStorage.getItem(PREFIX + 'index') || '[]').filter((e) => e.id !== id);
    localStorage.setItem(PREFIX + 'index', JSON.stringify(idx));
  } catch (e) { /* */ }
  texCache.delete(key);
}

// file → dataURL terkompresi sesuai jenis → simpan → kunci 'u:<id>'
export function importImage(file, kind) {
  return new Promise((res, rej) => {
    const rd = new FileReader();
    rd.onerror = () => rej(new Error('Gagal membaca file'));
    rd.onload = () => {
      const img = new Image();
      img.onerror = () => rej(new Error('Format gambar tidak didukung'));
      img.onload = () => {
        const cv = document.createElement('canvas');
        let w, h, sx = 0, sy = 0, sw = img.width, sh = img.height;
        if (kind === 'skin') { w = 1536; h = 768; } else {
          w = h = 768;
          const s = Math.min(img.width, img.height); sx = (img.width - s) / 2; sy = (img.height - s) / 2; sw = sh = s;
        }
        cv.width = w; cv.height = h;
        const g = cv.getContext('2d');
        g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
        let url;
        if (kind === 'hair') { url = cv.toDataURL('image/webp', 0.86); if (!url.startsWith('data:image/webp')) url = cv.toDataURL('image/png'); } else url = cv.toDataURL('image/jpeg', 0.86);
        const id = kind + '_' + Date.now().toString(36);
        try {
          localStorage.setItem(PREFIX + id, url);
          const idx = JSON.parse(localStorage.getItem(PREFIX + 'index') || '[]');
          idx.push({ id, kind, name: (file.name || kind).replace(/\.[a-z0-9]+$/i, '').slice(0, 18) });
          localStorage.setItem(PREFIX + 'index', JSON.stringify(idx));
        } catch (e) { rej(new Error('Memori penyimpanan penuh. Hapus beberapa upload lama.')); return; }
        res('u:' + id);
      };
      img.src = rd.result;
    };
    rd.readAsDataURL(file);
  });
}

// ===== tekstur three.js + warna kulit rata-rata =====
const texCache = new Map();
const loader = new THREE.ImageLoader();
export function customTex(key) {
  if (!key) return null;
  if (texCache.has(key)) return texCache.get(key);
  const src = srcOf(key);
  if (!src) return null;
  const t = new THREE.Texture();
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.userData.ready = false; t.userData.cbs = [];
  loader.load(src, (img) => {
    t.image = img; t.needsUpdate = true; t.userData.ready = true;
    try { t.userData.avg = sampleTone(img, key); } catch (e) { /* */ }
    for (const cb of t.userData.cbs) cb(t);
    t.userData.cbs = [];
  });
  texCache.set(key, t);
  return t;
}
export function onTexReady(t, cb) { if (!t) return; if (t.userData.ready) cb(t); else t.userData.cbs.push(cb); }

function sampleTone(img, key) {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
  const g = cv.getContext('2d'); g.drawImage(img, 0, 0, 64, 64);
  const d = g.getImageData(0, 0, 64, 64).data;
  const kind = key.replace(/^u:/, '').replace(/^tpl:/, '').replace(/[0-9_].*$/, '');
  // area sampel: pipi (wajah), strip lengan (kulit), seluruh piksel buram (rambut)
  const boxes = kind === 'face' ? [[0.16, 0.5, 0.28, 0.62], [0.72, 0.5, 0.84, 0.62], [0.4, 0.1, 0.6, 0.18]]
    : kind === 'skin' ? [[0.43, 0.3, 0.58, 0.7]] : [[0, 0, 1, 1]];
  let r = 0, gg = 0, b = 0, n = 0;
  for (const [x0, y0, x1, y1] of boxes) for (let y = Math.floor(y0 * 64); y < y1 * 64; y++) for (let x = Math.floor(x0 * 64); x < x1 * 64; x++) {
    const i = (y * 64 + x) * 4; if (d[i + 3] < 128) continue;
    r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++;
  }
  if (!n) return null;
  const c = new THREE.Color(); c.setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace);
  return c;
}
