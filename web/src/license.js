// GBL27 Hair Studio — lisensi. Key = "GBLH1." + payload(base64url JSON) + "." + tanda tangan Ed25519(base64url).
// Hanya KUNCI PUBLIK ada di sini; kunci rahasia (untuk membuat key) dipegang pemilik saja. by OSCAR
import nacl from 'tweetnacl';

export const PUBLIC_KEY = 'w8btZcK8bWoYFF1CU49ZV7KpViAQHM8TFbd3FxW0t3I';

function b64d(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
  const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u;
}
// mengembalikan { ok, name, id, exp, err }
export function checkKey(key) {
  try {
    const k = String(key || '').trim().replace(/\s+/g, '');
    const [tag, pl, sig] = k.split('.');
    if (tag !== 'GBLH1' || !pl || !sig) return { ok: false, err: 'Format key salah' };
    const msg = new TextEncoder().encode(tag + '.' + pl);
    if (!nacl.sign.detached.verify(msg, b64d(sig), b64d(PUBLIC_KEY))) return { ok: false, err: 'Key tidak valid' };
    const d = JSON.parse(new TextDecoder().decode(b64d(pl)));
    if (d.e && Date.now() / 86400000 > d.e) return { ok: false, err: 'Key sudah kedaluwarsa' };
    return { ok: true, name: d.n || '', id: d.i || '', exp: d.e || 0 };
  } catch (e) { return { ok: false, err: 'Key tidak valid' }; }
}
