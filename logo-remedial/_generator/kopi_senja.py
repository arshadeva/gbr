"""Generator logo Kopi Senja (SVG, teks sudah diubah menjadi outline)."""
import math, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from textpath import Font

FONTS = sys.argv[1]
OUT = sys.argv[2]
serif = Font(f"{FONTS}/DMSerifDisplay-Regular.ttf")
sans = Font(f"{FONTS}/Poppins-SemiBold.ttf")

BROWN, DARK, ORANGE, GOLD = "#4A2C1D", "#2E1A10", "#E8743B", "#F6B95C"

# --- Matahari senja: setengah lingkaran dipotong garis horizontal ---
cx, cy, r = 500, 430, 135
bands = [(cy - r, 352), (366, 392), (404, 418)]  # (atas, bawah)
def w(y): return math.sqrt(max(r * r - (y - cy) ** 2, 0))
sun = []
for y1, y2 in bands:
    a, b = w(y1), w(y2)
    sun.append(f"M{cx-b:.2f},{y2} L{cx+b:.2f},{y2} A{r},{r} 0 0 0 {cx+a:.2f},{y1} "
               f"L{cx-a:.2f},{y1} A{r},{r} 0 0 0 {cx-b:.2f},{y2} Z")

name = serif.path("KOPI SENJA", 118, 500, 790, tracking=6)
tag = sans.path("KEDAI KOPI", 34, 500, 862, tracking=12)
tw = sans.width("KEDAI KOPI", 34, tracking=12)

svg = f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
  <title>Logo Kopi Senja</title>
  <defs>
    <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
      <stop offset="0" stop-color="{GOLD}"/>
      <stop offset="1" stop-color="{ORANGE}"/>
    </linearGradient>
  </defs>
  <g id="logogram">
    <g id="uap" fill="none" stroke="{BROWN}" stroke-width="14" stroke-linecap="round">
      <path d="M455,265 C435,240 475,222 455,195"/>
      <path d="M500,250 C480,222 520,202 500,170"/>
      <path d="M545,265 C525,240 565,222 545,195"/>
    </g>
    <path id="matahari" fill="url(#sun)" d="{' '.join(sun)}"/>
    <g id="cangkir" fill="{BROWN}">
      <path d="M318,432 L682,432 C676,540 646,612 562,624 L438,624 C354,612 324,540 318,432 Z"/>
      <path d="M668,462 C748,452 760,560 640,576" fill="none" stroke="{BROWN}" stroke-width="26" stroke-linecap="round"/>
      <rect x="280" y="642" width="440" height="26" rx="13"/>
    </g>
  </g>
  <g id="logotype">
    <path fill="{DARK}" d="{name}"/>
    <path fill="{ORANGE}" d="{tag}"/>
    <rect fill="{ORANGE}" x="{500 - tw/2 - 92:.2f}" y="848" width="64" height="4" rx="2"/>
    <rect fill="{ORANGE}" x="{500 + tw/2 + 28:.2f}" y="848" width="64" height="4" rx="2"/>
  </g>
</svg>
'''
open(OUT, "w").write(svg)
print("wrote", OUT)
