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
