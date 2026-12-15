// GBL27 Hair Studio — pembuat key lisensi (JANGAN bagikan file kunci rahasia!). by OSCAR
// Pakai: node tools/hairkey/keygen.mjs --secret /path/GBL27_HAIR_SECRET.key --name "Nama Pembeli" [--days 365]
import nacl from '../../web/node_modules/tweetnacl/nacl-fast.js';
import fs from 'fs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const secPath = arg('secret'); const name = arg('name', 'Pembeli'); const days = +arg('days', 0);
if (!secPath) { console.error('Butuh --secret <file kunci rahasia>'); process.exit(1); }
const sk = Buffer.from(fs.readFileSync(secPath, 'utf8').trim(), 'base64url');
const payload = { n: name.slice(0, 40), i: Math.random().toString(36).slice(2, 10), ...(days > 0 ? { e: Math.floor(Date.now() / 86400000) + days } : {}) };
const pl = Buffer.from(JSON.stringify(payload)).toString('base64url');
const msg = Buffer.from('GBLH1.' + pl);
const sig = Buffer.from(nacl.sign.detached(msg, sk)).toString('base64url');
console.log('GBLH1.' + pl + '.' + sig);
