"""Generator logo Kopi Senja v2 (emblem).
Menghasilkan 2 file SVG:
  - <out>/kopi-senja.svg           : teks sudah jadi kurva (outline) -> tampilan pasti sama di semua aplikasi
  - <out>/kopi-senja-editable.svg  : teks masih teks (bisa diketik ulang), butuh font di folder fonts/
"""
import math, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from textpath import Font, arc_path

FONTS, OUT = sys.argv[1], sys.argv[2]
serif = Font(f"{FONTS}/DMSerifDisplay-Regular.ttf")
sans = Font(f"{FONTS}/Poppins-SemiBold.ttf")

# Palet warna
DARK, CREAM, GOLD, COFFEE = "#2B1810", "#F6E7CF", "#E9B463", "#3B2216"
SKY = ["#4A1D2B", "#B83B2E", "#F08A3C"]
SUN = ["#FFE08A", "#FFB347"]

CX, CY = 500, 500
TOP_TXT, TOP_SIZE, TOP_R, TOP_TRK = "KOPI SENJA", 66, 246, 7
BOT_TXT, BOT_SIZE, BOT_R, BOT_TRK = "KEDAI KOPI", 32, 286, 11

# Matahari: setengah lingkaran yang dipotong garis-garis horizontal
sx, sy, sr = 500, 585, 130
bands = [(sy - sr, 512), (524, 546), (557, 571), (580, 585)]
def hw(y): return math.sqrt(max(sr * sr - (y - sy) ** 2, 0))
sun_d = " ".join(
    f"M{sx-hw(b):.2f},{b} L{sx+hw(b):.2f},{b} A{sr},{sr} 0 0 0 {sx+hw(a):.2f},{a} "
    f"L{sx-hw(a):.2f},{a} A{sr},{sr} 0 0 0 {sx-hw(b):.2f},{b} Z" for a, b in bands)

def star(x, y, r):  # bintang 4 sudut
    k = r * 0.28
    return (f"M{x},{y-r} Q{x+k},{y-k} {x+r},{y} Q{x+k},{y+k} {x},{y+r} "
            f"Q{x-k},{y+k} {x-r},{y} Q{x-k},{y-k} {x},{y-r} Z")

def build(editable):
    if editable:
        top = (f'<text font-family="DM Serif Display" font-size="{TOP_SIZE}" letter-spacing="{TOP_TRK}" '
               f'fill="{CREAM}" text-anchor="middle"><textPath href="#jalur-atas" xlink:href="#jalur-atas" '
               f'startOffset="50%">{TOP_TXT}</textPath></text>')
        bot = (f'<text font-family="Poppins" font-weight="600" font-size="{BOT_SIZE}" letter-spacing="{BOT_TRK}" '
               f'fill="{GOLD}" text-anchor="middle"><textPath href="#jalur-bawah" xlink:href="#jalur-bawah" '
               f'startOffset="50%">{BOT_TXT}</textPath></text>')
    else:
        top = f'<path fill="{CREAM}" d="{arc_path(serif, TOP_TXT, TOP_SIZE, CX, CY, TOP_R, -90, TOP_TRK)}"/>'
        bot = f'<path fill="{GOLD}" d="{arc_path(sans, BOT_TXT, BOT_SIZE, CX, CY, BOT_R, 90, BOT_TRK, bottom=True)}"/>'

    return f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
     xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"
     width="1000" height="1000" viewBox="0 0 1000 1000">
  <title>Logo Kopi Senja</title>
  <defs>
    <linearGradient id="langit" x1="500" y1="290" x2="500" y2="710" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="{SKY[0]}"/>
      <stop offset="0.55" stop-color="{SKY[1]}"/>
      <stop offset="1" stop-color="{SKY[2]}"/>
    </linearGradient>
    <linearGradient id="mentari" x1="500" y1="455" x2="500" y2="585" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="{SUN[0]}"/>
      <stop offset="1" stop-color="{SUN[1]}"/>
    </linearGradient>
    <path id="jalur-atas" fill="none" d="M{CX-TOP_R},{CY} A{TOP_R},{TOP_R} 0 0 1 {CX+TOP_R},{CY}"/>
    <path id="jalur-bawah" fill="none" d="M{CX-BOT_R},{CY} A{BOT_R},{BOT_R} 0 0 0 {CX+BOT_R},{CY}"/>
  </defs>

  <g id="badge" inkscape:groupmode="layer" inkscape:label="badge">
    <circle id="dasar-badge" cx="500" cy="500" r="330" fill="{DARK}"/>
    <circle id="cincin-luar" cx="500" cy="500" r="314" fill="none" stroke="{GOLD}" stroke-width="5"/>
    <circle id="cincin-dalam" cx="500" cy="500" r="222" fill="none" stroke="{GOLD}" stroke-width="4"/>
    <path id="bintang-kiri" fill="{GOLD}" d="{star(232, 500, 14)}"/>
    <path id="bintang-kanan" fill="{GOLD}" d="{star(768, 500, 14)}"/>
  </g>

  <g id="logogram" inkscape:groupmode="layer" inkscape:label="logogram">
    <circle id="langit-senja" cx="500" cy="500" r="210" fill="url(#langit)"/>
    <g id="pemandangan" transform="translate(0,-22)">
    <path id="matahari" fill="url(#mentari)" d="{sun_d}"/>
    <g id="burung" fill="none" stroke="{CREAM}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M612,382 Q624,370 636,382 Q648,370 660,382"/>
      <path d="M580,352 Q588,344 596,352 Q604,344 612,352"/>
    </g>
    <g id="uap" fill="none" stroke="{CREAM}" stroke-width="12" stroke-linecap="round">
      <path d="M462,440 C444,418 480,400 462,372"/>
      <path d="M500,428 C482,402 518,382 500,348"/>
      <path d="M538,440 C520,418 556,400 538,372"/>
    </g>
    <g id="cangkir">
      <path id="pegangan" d="M618,606 C676,598 680,672 604,680" fill="none" stroke="{CREAM}" stroke-width="20" stroke-linecap="round"/>
      <path id="badan-cangkir" fill="{CREAM}" d="M372,585 L628,585 C622,664 596,704 546,712 L454,712 C404,704 378,664 372,585 Z"/>
      <ellipse id="permukaan-kopi" cx="500" cy="590" rx="118" ry="11" fill="{COFFEE}"/>
      <rect id="lepek" x="335" y="722" width="330" height="18" rx="9" fill="{CREAM}"/>
    </g>
    </g>
  </g>

  <g id="logotype" inkscape:groupmode="layer" inkscape:label="logotype">
    {top}
    {bot}
  </g>
</svg>
'''

for editable, name in [(False, "kopi-senja.svg"), (True, "kopi-senja-editable.svg")]:
    open(os.path.join(OUT, name), "w").write(build(editable))
    print("wrote", name)
