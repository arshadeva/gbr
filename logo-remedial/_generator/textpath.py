"""Ubah teks menjadi path SVG (outline) supaya file SVG tidak bergantung pada font
yang terpasang di komputer (aman dibuka di CorelDRAW / Illustrator / Inkscape)."""
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen


class Font:
    def __init__(self, path):
        self.tt = TTFont(path)
        self.gs = self.tt.getGlyphSet()
        self.order = self.tt.getGlyphOrder()
        face = hb.Face(hb.Blob.from_file_path(path))
        self.hb = hb.Font(face)
        self.upem = face.upem

    def _shape(self, text):
        buf = hb.Buffer()
        buf.add_str(text)
        buf.guess_segment_properties()
        hb.shape(self.hb, buf, {"kern": True, "liga": True})
        return buf.glyph_infos, buf.glyph_positions

    def width(self, text, size, tracking=0):
        infos, pos = self._shape(text)
        s = size / self.upem
        return sum(p.x_advance for p in pos) * s + tracking * (len(infos) - 1)

    def path(self, text, size, x, y, anchor="middle", tracking=0):
        """Kembalikan data 'd' path. x,y = titik jangkar pada baseline."""
        infos, pos = self._shape(text)
        s = size / self.upem
        w = self.width(text, size, tracking)
        cx = {"start": x, "middle": x - w / 2, "end": x - w}[anchor]
        pen = SVGPathPen(self.gs, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
        for info, p in zip(infos, pos):
            name = self.order[info.codepoint]
            tp = TransformPen(pen, (s, 0, 0, -s, cx + p.x_offset * s, y - p.y_offset * s))
            self.gs[name].draw(tp)
            cx += p.x_advance * s + tracking
        return pen.getCommands()


from fontTools.misc.transform import Transform


def arc_path(font, text, size, cx, cy, radius, center_deg, tracking=0, bottom=False):
    """Teks melengkung mengikuti lingkaran.
    bottom=False: teks di busur atas (huruf menghadap keluar).
    bottom=True : teks di busur bawah, tetap terbaca kiri->kanan (huruf menghadap ke pusat)."""
    infos, pos = font._shape(text)
    s = size / font.upem
    total = font.width(text, size, tracking)
    pen = SVGPathPen(font.gs, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
    run = 0.0
    for info, p in zip(infos, pos):
        adv = p.x_advance * s
        mid = run + adv / 2 - total / 2
        if bottom:
            th = math.radians(center_deg) - mid / radius
            rot = th - math.pi / 2
        else:
            th = math.radians(center_deg) + mid / radius
            rot = th + math.pi / 2
        x, y = cx + radius * math.cos(th), cy + radius * math.sin(th)
        t = Transform().translate(x, y).rotate(rot).translate(-adv / 2, 0).scale(s, -s)
        font.gs[font.order[info.codepoint]].draw(TransformPen(pen, t))
        run += adv + tracking
    return pen.getCommands()


import math
