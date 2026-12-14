# GBL27 ⚽

Game sepak bola 3D ringan untuk Android. **Credit by OSCAR.**

## Fitur
- Pertandingan 3D (Three.js): model pemain prosedural dengan wajah, rambut, kit bernomor, animasi lari/tendang/sliding/diving/selebrasi yang di-blend halus
- Fisika bola: gravitasi, hambatan udara, efek melengkung (spin), pantulan, menggelinding natural, angin
- Stadion dengan ribuan penonton animasi, papan iklan berjalan, bendera sudut berkibar mengikuti angin, jaring gawang melendut
- Kontrol sentuh: joystick + OPER / TEROBOSAN / LAMBUNG / TENDANG (tahan = power) / LARI / PRES, tombol **AUTO PRES**
- Bantuan oper: auto-aim ke penerima + penerima otomatis lari menjemput bola
- Mode: Kick Off, Become a Legend (buat pemain: nama, wajah, rambut, asal, tinggi, posisi), Master League (transfer, dana, promosi/degradasi), Liga, Piala Kontinental (UCL, UEL, ACLE, ACL2, ACGL, Gulf), Negara (persahabatan, Piala Dunia, Piala Asia, Asia Tenggara), Edit Data
- Liga: Indonesia (3 kasta), Inggris, Jerman, Italia, Spanyol, Prancis, Belgia, Arab Saudi (3 kasta), + Jepang, Korea, China, Qatar, UEA, Iran, Uzbekistan, Thailand, Vietnam, Malaysia, Australia, India
- Simpan data tanpa batas slot, auto-save, backup/restore file JSON; APK ditandatangani kunci tetap agar update tidak menghapus data

Semua nama tim & pemain adalah plesetan/fiktif.

## Build
GitHub Actions (`.github/workflows/build-apk.yml`) membangun `GBL27.apk` dan menerbitkannya di halaman Releases.

Lokal: `cd web && npm ci && npm run build`, lalu `cd android && gradle assembleRelease`.
