# Logo Kopi Senja: panduan file

## Daftar file

| File | Kegunaan |
|---|---|
| `kopi-senja.svg` | **File kerja utama (mentahan).** Semua objek bisa diedit. Tulisan sudah jadi kurva, jadi tampilannya tidak akan berubah. |
| `kopi-senja-editable.svg` | Mentahan dengan **tulisan yang masih bisa diketik ulang**. Pasang dulu font di folder `fonts/`. |
| `kopi-senja.eps` | Vektor untuk CorelDRAW atau Illustrator versi lama. |
| `kopi-senja.pdf` | Vektor, bisa dibuka di CorelDRAW atau Illustrator. |
| `kopi-senja.png` | Logo dengan latar transparan, 2000×2000 px. |
| `kopi-senja.jpg` | Preview logo. |
| `fonts/` | Font DM Serif Display dan Poppins SemiBold (gratis, lisensi OFL). |

## Cara membuat file .CDR

1. Buka CorelDRAW, lalu klik **File → Open** (Ctrl+O).
2. Pilih `kopi-senja.svg`. Kalau ingin teksnya bisa diedit, pilih `kopi-senja-editable.svg`.
3. Klik **File → Save As**, pilih format **CDR - CorelDRAW**, lalu simpan sebagai `kopi-senja.cdr`.

Hasilnya sudah menjadi project CDR yang bisa diubah-ubah.

## Mengedit di CorelDRAW

- Objek dikelompokkan menjadi `badge`, `logogram`, dan `logotype`. Untuk memisahkannya, klik objek lalu **Ungroup** (Ctrl+U).
- **Ganti warna:** pilih objek, lalu klik warna di palet. Gradasi langit dan matahari bisa diubah dengan **Interactive Fill Tool** (G).
- **Ubah bentuk:** gunakan **Shape Tool** (F10) untuk menggeser node.
- **Ganti tulisan** (pakai `kopi-senja-editable.svg`):
  1. Pasang font dulu. Klik kanan file `.ttf` di folder `fonts/`, lalu pilih **Install**.
  2. Ketik teks baru dengan **Text Tool** (F8).
  3. Agar teks melengkung, pilih teks dan lingkaran, lalu klik **Text → Fit Text to Path**.
- Sebelum dikumpulkan, ubah teks menjadi kurva supaya aman dibuka di komputer lain: **Object → Convert to Curves** (Ctrl+Q).

## Palet warna

| Bagian | Warna |
|---|---|
| Dasar badge | `#2B1810` (cokelat kopi tua) |
| Cincin dan bintang | `#E9B463` (emas) |
| Cangkir, uap, tulisan | `#F6E7CF` (krem) |
| Langit senja | `#4A1D2B` → `#B83B2E` → `#F08A3C` |
| Matahari | `#FFE08A` → `#FFB347` |
| Permukaan kopi | `#3B2216` |

## Makna logo

Matahari terbenam di balik cangkir kopi menggambarkan suasana senja yang hangat saat menikmati kopi. Bentuk badge bulat memberi kesan klasik dan mudah diingat. Warna cokelat melambangkan kopi, sedangkan oranye dan emas melambangkan langit senja.
